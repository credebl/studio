'use client'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FormEvent, JSX, useEffect, useState } from 'react'
import { IVerifier, IVerifierPayload } from '@/features/oid4vp/types'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import Loader from '@/components/Loader'

/* eslint-disable camelcase */

interface VerifierFormDialogProps {
  open: boolean
  verifier?: IVerifier
  defaultName?: string
  busy: boolean
  error?: string
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: IVerifierPayload) => void
}

const VERIFIER_ID = /^[A-Za-z0-9._-]+$/

const isHttpUrl = (value: string): boolean => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

const slugOf = (name: string): string =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export default function VerifierFormDialog({
  open,
  verifier,
  defaultName = '',
  busy,
  error,
  onOpenChange,
  onSubmit,
}: VerifierFormDialogProps): JSX.Element {
  const [verifierId, setVerifierId] = useState('')
  const [clientName, setClientName] = useState('')
  const [logoUri, setLogoUri] = useState('')

  useEffect(() => {
    if (!open) {
      return
    }
    const metadata = verifier?.metadata
    setVerifierId(
      verifier?.publicVerifierId ?? slugOf(`${defaultName} verifier`),
    )
    setClientName(metadata?.client_name ?? defaultName)
    setLogoUri(metadata?.logo_uri ?? '')
  }, [open, verifier, defaultName])

  const idProblem =
    verifierId && !VERIFIER_ID.test(verifierId)
      ? 'Use letters, digits, ".", "_" and "-" only'
      : ''
  const logoProblem =
    logoUri && !isHttpUrl(logoUri) ? 'Enter an http(s) URL' : ''
  const invalid =
    !verifierId ||
    !clientName.trim() ||
    !logoUri.trim() ||
    Boolean(idProblem || logoProblem)

  const submit = (event: FormEvent): void => {
    event.preventDefault()
    if (invalid) {
      return
    }
    const clientMetadata = {
      client_name: clientName.trim(),
      logo_uri: logoUri.trim(),
    }
    onSubmit(verifier ? { clientMetadata } : { verifierId, clientMetadata })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {verifier ? 'Edit verifier' : 'Set up verifier'}
          </DialogTitle>
          <DialogDescription>
            Wallets show the name and logo when they are asked to present
            credentials.
          </DialogDescription>
        </DialogHeader>
        <form className="min-w-0 space-y-4" onSubmit={submit}>
          <div className="space-y-2">
            <Label htmlFor="verifier-id">Verifier ID</Label>
            <Input
              id="verifier-id"
              value={verifierId}
              disabled={Boolean(verifier)}
              onChange={(event) => setVerifierId(event.target.value.trim())}
            />
            <p
              className={`text-xs ${idProblem ? 'text-destructive' : 'text-muted-foreground'}`}
            >
              {idProblem ||
                'Unique across the platform. It is part of the verifier URLs and cannot be changed.'}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="verifier-name">Name shown to holders</Label>
            <Input
              id="verifier-name"
              value={clientName}
              onChange={(event) => setClientName(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="verifier-logo">Logo URL</Label>
            <Input
              id="verifier-logo"
              value={logoUri}
              placeholder="https://example.com/logo.png"
              onChange={(event) => setLogoUri(event.target.value)}
            />
            {logoProblem && (
              <p className="text-destructive text-xs">{logoProblem}</p>
            )}
          </div>
          {error && <p className="text-destructive text-sm">{error}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy || invalid}>
              {busy && <Loader size={14} />}
              {verifier ? 'Save' : 'Create verifier'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
