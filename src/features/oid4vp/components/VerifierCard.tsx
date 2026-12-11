'use client'

import { Pencil, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { IVerifier } from '@/features/oid4vp/types'
import { JSX } from 'react'

interface VerifierCardProps {
  verifier: IVerifier
  onEdit: () => void
  onDelete: () => void
}

export default function VerifierCard({
  verifier,
  onEdit,
  onDelete,
}: VerifierCardProps): JSX.Element {
  const { metadata } = verifier
  return (
    <Card className="flex flex-row flex-wrap items-center justify-between gap-4 p-5">
      <div className="flex min-w-0 items-center gap-4">
        {metadata?.logo_uri && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={metadata.logo_uri}
            alt=""
            className="h-12 w-12 rounded-md border object-contain"
          />
        )}
        <div className="min-w-0">
          <p className="text-lg font-semibold">
            {metadata?.client_name ?? verifier.publicVerifierId}
          </p>
          <p className="text-muted-foreground font-mono text-xs break-all">
            Verifier ID: {verifier.publicVerifierId}
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={onEdit}
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="text-destructive gap-1.5"
          onClick={onDelete}
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </Button>
      </div>
    </Card>
  )
}
