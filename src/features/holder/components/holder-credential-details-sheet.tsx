'use client'

import {
  IDENTIFIER_DETAILS,
  summarizeCredential,
} from '@/features/holder/credential-details'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CopyValue } from '@/features/wallet/DetailParts'
import type { HolderCredential } from '../types'
import { JsonPanel } from './json-panel'

interface HolderCredentialDetailsSheetProps {
  credential: HolderCredential | null
  decoded?: unknown
  decoding: boolean
  onDecode: (credential: HolderCredential) => void
  onOpenChange: (open: boolean) => void
}

const DetailItem = ({
  label,
  value,
}: {
  label: string
  value: string
}): React.JSX.Element => (
  <div className="min-w-0 space-y-1">
    <dt className="text-muted-foreground text-xs">{label}</dt>
    <dd className="text-sm font-medium break-words">{value}</dd>
  </div>
)

/** Everything the wallet stores about one credential, opened from the credential table. */
export function HolderCredentialDetailsSheet({
  credential,
  decoded,
  decoding,
  onDecode,
  onOpenChange,
}: HolderCredentialDetailsSheetProps): React.JSX.Element {
  const summary = credential ? summarizeCredential(credential) : null
  const identifiers =
    summary?.metadata.filter((detail) =>
      IDENTIFIER_DETAILS.has(detail.label),
    ) ?? []
  const facts =
    summary?.metadata.filter(
      (detail) => !IDENTIFIER_DETAILS.has(detail.label),
    ) ?? []
  const canDecode =
    Boolean(credential?.encoded) && credential?.format !== 'w3c-vc'

  return (
    <Sheet open={credential !== null} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-hidden sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle className="text-xl font-semibold">
            {credential?.title ?? 'Credential'}
          </SheetTitle>
          <SheetDescription>
            Read-only information stored in your holder wallet.
          </SheetDescription>
        </SheetHeader>

        {credential && summary ? (
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pt-2 pb-6">
            <Badge variant="outline">{credential.format}</Badge>

            {facts.length > 0 && (
              <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                {facts.map((detail) => (
                  <DetailItem
                    key={detail.label}
                    label={detail.label}
                    value={detail.value}
                  />
                ))}
              </dl>
            )}

            {identifiers.map((detail) => (
              <div key={detail.label} className="space-y-1">
                <p className="text-muted-foreground text-xs">{detail.label}</p>
                <CopyValue value={detail.value} />
              </div>
            ))}

            {summary.claims.length > 0 && (
              <div className="space-y-2 border-t pt-4">
                <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                  Credential claims
                </p>
                <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
                  {summary.claims.map((claim) => (
                    <DetailItem
                      key={claim.label}
                      label={claim.label}
                      value={claim.value}
                    />
                  ))}
                </dl>
              </div>
            )}

            <div className="space-y-3 border-t pt-4">
              {canDecode && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={decoding}
                  onClick={() => onDecode(credential)}
                >
                  {decoding ? 'Decoding…' : 'Decode credential'}
                </Button>
              )}
              {decoded ? (
                <JsonPanel value={decoded} label="Decoded credential" />
              ) : null}
              <JsonPanel value={credential.raw} label="Stored credential" />
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
