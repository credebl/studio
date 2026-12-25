'use client'

import {
  type BrandDesign,
  type WebsiteBranding,
  createBrandDesigns,
  isLogoHidden,
} from '@/features/oid4vc/utils/brandDesigns'
import {
  CUSTOM_DESIGN,
  type CardAppearanceForm,
} from '@/features/oid4vc/utils/cardDesigns'
import { type JSX, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { toCssImage } from '@/features/oid4vc/utils/cardPattern'

interface BrandDesignsProps {
  value: CardAppearanceForm
  logo: string
  onChange: (value: CardAppearanceForm) => void
  onLogoChange: (uri: string) => void
}

const FAILED = 'Studio could not read this website'

const loadBranding = async (url: string): Promise<WebsiteBranding> => {
  const response = await fetch('/api/branding', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })
  const body = await response.json().catch(() => undefined)
  if (!response.ok || !body) {
    throw new Error(body?.message ?? FAILED)
  }
  return body
}

/** Suggests card designs with the logo and colors of the issuer's website */
export default function BrandDesigns({
  value,
  logo,
  onChange,
  onLogoChange,
}: BrandDesignsProps): JSX.Element {
  const [website, setWebsite] = useState('')
  const [branding, setBranding] = useState<WebsiteBranding>()
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const designs = useMemo(
    () =>
      createBrandDesigns(branding?.colors ?? []).map((design) => ({
        design,
        image: toCssImage(design),
      })),
    [branding],
  )

  const handleLoad = async (): Promise<void> => {
    if (!website.trim() || isLoading) {
      return
    }
    setIsLoading(true)
    setError('')
    setBranding(undefined)
    try {
      const found = await loadBranding(website.trim())
      setBranding(found)
      const [first] = found.logos
      if (first && !first.isSvg && !logo) {
        onLogoChange(first.uri)
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : FAILED)
    } finally {
      setIsLoading(false)
    }
  }

  const isSelected = (design: BrandDesign): boolean =>
    value.cardDesign === CUSTOM_DESIGN &&
    value.cardBackground === design.background &&
    value.cardText === design.text &&
    JSON.stringify(value.cardPattern) === JSON.stringify(design.pattern)

  const selectedLogo = branding?.logos.find(({ uri }) => uri === logo)
  const getLogoHint = (): string => {
    if (selectedLogo?.isSvg) {
      return 'This logo is an SVG, which many wallets cannot show. A link to a PNG is safer.'
    }
    const isHidden =
      value.cardDesign === CUSTOM_DESIGN &&
      designs.some(({ design }) => isSelected(design)) &&
      selectedLogo &&
      isLogoHidden(selectedLogo, value.cardBackground)
    return isHidden ? 'The logo is hard to see on this card.' : ''
  }
  const logoHint = getLogoHint()

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="space-y-2">
        <Label htmlFor="template-website">Start from your website</Label>
        <div className="flex gap-2">
          <Input
            id="template-website"
            value={website}
            placeholder="example.com"
            onChange={(event) => setWebsite(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                // Enter would save the template
                event.preventDefault()
                handleLoad()
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            disabled={!website.trim() || isLoading}
            onClick={handleLoad}
          >
            {isLoading ? 'Reading…' : 'Suggest designs'}
          </Button>
        </div>
        <p className="text-muted-foreground text-xs" aria-live="polite">
          {branding
            ? `Found on ${branding.name || 'the website'}: ${designs.length ? 'choose a design, then change it below if you like.' : 'no colors. Choose a design below.'}`
            : 'Studio looks for your logo and colors and suggests designs.'}
        </p>
        {error && (
          <p className="text-destructive text-xs" role="alert">
            {error}
          </p>
        )}
      </div>

      {branding && branding.logos.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">Logo</span>
          {branding.logos.map(({ uri }, index) => (
            <button
              key={uri}
              type="button"
              aria-label={`Use logo ${index + 1}`}
              aria-pressed={uri === logo}
              className={cn(
                'focus-visible:ring-ring h-12 w-20 rounded-md border bg-neutral-400 p-1 outline-none focus-visible:ring-2',
                uri === logo && 'ring-primary ring-2 ring-offset-2',
              )}
              onClick={() => onLogoChange(uri)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={uri}
                alt=""
                referrerPolicy="no-referrer"
                className="size-full object-contain"
              />
            </button>
          ))}
        </div>
      )}
      {logoHint && (
        <p className="text-destructive text-xs" role="status">
          {logoHint}
        </p>
      )}

      {designs.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {designs.map(({ design, image }) => (
            <button
              key={design.label}
              type="button"
              aria-label={design.label}
              aria-pressed={isSelected(design)}
              title={design.label}
              className={cn(
                'focus-visible:ring-ring aspect-[19/11] rounded-md border bg-cover bg-center p-2 text-left text-xs font-semibold outline-none focus-visible:ring-2',
                isSelected(design) && 'ring-primary ring-2 ring-offset-2',
              )}
              style={{ backgroundImage: image, color: design.text }}
              onClick={() =>
                onChange({
                  cardDesign: CUSTOM_DESIGN,
                  cardBackground: design.background,
                  cardText: design.text,
                  cardPattern: design.pattern,
                  cardImage: '',
                })
              }
            >
              Aa
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
