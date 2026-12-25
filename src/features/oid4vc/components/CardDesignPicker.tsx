'use client'

import * as RadioGroupPrimitive from '@radix-ui/react-radio-group'

import {
  CARD_DESIGNS,
  CUSTOM_DESIGN,
  CardAppearanceForm,
  MINIMUM_CONTRAST,
  WALLET_DEFAULT,
  cardContrast,
  getArtwork,
  getCardDesign,
} from '@/features/oid4vc/utils/cardDesigns'
import BrandDesigns from '@/features/oid4vc/components/BrandDesigns'
import CardPatternEditor from '@/features/oid4vc/components/CardPatternEditor'
import type { JSX } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { toCssImage } from '@/features/oid4vc/utils/cardPattern'

interface CardDesignPickerProps {
  value: CardAppearanceForm
  name: string
  logo: string
  /** Whether wallets can load images from this Studio */
  hasImages: boolean
  getError: (key: string) => string | undefined
  onBlur: (key: string) => void
  onChange: (value: CardAppearanceForm) => void
  onLogoChange: (uri: string) => void
}

const designImages = new Map(
  CARD_DESIGNS.map((item) => [item.id, toCssImage(item)]),
)

export default function CardDesignPicker({
  value,
  name,
  logo,
  hasImages,
  getError,
  onBlur,
  onChange,
  onLogoChange,
}: CardDesignPickerProps): JSX.Element {
  const isDefault = value.cardDesign === WALLET_DEFAULT
  const isCustom = value.cardDesign === CUSTOM_DESIGN
  const artwork = getArtwork(value)

  const getPreviewStyle = (): React.CSSProperties | undefined => {
    if (isDefault) {
      return undefined
    }
    if (artwork) {
      return {
        backgroundColor: artwork.background,
        backgroundImage: toCssImage(artwork),
        color: artwork.text,
      }
    }
    return {
      backgroundColor: value.cardBackground,
      backgroundImage: value.cardImage
        ? `url(${JSON.stringify(value.cardImage)})`
        : undefined,
      color: value.cardText,
    }
  }

  const getHint = (): string => {
    if (isDefault) {
      return 'Each wallet shows its own design.'
    }
    if (!hasImages) {
      return 'Wallets only load images over HTTPS. This Studio does not use it, so they get the colors without the pattern.'
    }
    const label = getCardDesign(value.cardDesign)?.label ?? 'Your own design'
    return `${label}. Wallets may place the text differently.`
  }

  const handleDesignChange = (cardDesign: string): void => {
    const current = getCardDesign(value.cardDesign)
    // Custom starts with the design that was selected
    onChange({
      ...value,
      cardDesign,
      ...(cardDesign === CUSTOM_DESIGN && current
        ? {
            cardBackground: current.background,
            cardText: current.text,
            cardPattern: current.pattern,
            cardImage: '',
          }
        : {}),
    })
  }

  const optionClass =
    'focus-visible:ring-ring data-[state=checked]:ring-primary h-14 w-full overflow-hidden rounded-md border bg-cover bg-center text-xs outline-none focus-visible:ring-2 data-[state=checked]:ring-2 data-[state=checked]:ring-offset-2'

  return (
    <div className="space-y-4">
      <Label id="card-design-label">Card design</Label>
      <BrandDesigns
        value={value}
        logo={logo}
        onChange={onChange}
        onLogoChange={onLogoChange}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <RadioGroupPrimitive.Root
          aria-labelledby="card-design-label"
          className="grid grid-cols-3 content-start gap-3"
          value={value.cardDesign}
          onValueChange={handleDesignChange}
        >
          <RadioGroupPrimitive.Item
            value={WALLET_DEFAULT}
            className={cn(optionClass, 'bg-muted text-foreground')}
          >
            Wallet default
          </RadioGroupPrimitive.Item>
          {CARD_DESIGNS.map((item) => (
            <RadioGroupPrimitive.Item
              key={item.id}
              value={item.id}
              aria-label={item.label}
              title={item.label}
              className={optionClass}
              style={{ backgroundImage: designImages.get(item.id) }}
            />
          ))}
          <RadioGroupPrimitive.Item
            value={CUSTOM_DESIGN}
            className={cn(optionClass, 'text-foreground border-dashed')}
          >
            Custom
          </RadioGroupPrimitive.Item>
        </RadioGroupPrimitive.Root>

        <div className="space-y-2">
          <div
            data-testid="card-design-preview"
            className={cn(
              'relative aspect-[19/11] w-full overflow-hidden rounded-lg border bg-cover bg-center p-4',
              isDefault && 'bg-muted text-foreground',
            )}
            style={getPreviewStyle()}
          >
            <div className="flex items-start justify-between gap-4">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logo}
                  alt=""
                  className="h-8 max-w-20 object-contain"
                />
              ) : (
                <span className="text-xs">Issuer</span>
              )}
              <span className="line-clamp-3 text-right text-sm font-semibold">
                {name || 'Credential name'}
              </span>
            </div>
          </div>
          <p className="text-muted-foreground text-xs">{getHint()}</p>
          {isCustom && artwork && cardContrast(artwork) < MINIMUM_CONTRAST && (
            <p className="text-destructive text-xs" role="status">
              This text is hard to read on this card. Choose colors that differ
              more.
            </p>
          )}
        </div>
      </div>

      {isCustom && (
        <CardPatternEditor
          value={value}
          getError={getError}
          onBlur={onBlur}
          onChange={onChange}
        />
      )}
    </div>
  )
}
