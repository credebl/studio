'use client'

import {
  ChangeEvent,
  FormEvent,
  ReactElement,
  useEffect,
  useState,
} from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  certificatesFromText,
  certificatesFromUpload,
  formatDay,
  summarizeCertificate,
} from '../../utils/trustCertificates'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { MAX_UPLOAD_BYTES } from '@/utils/pemFiles'
import { Textarea } from '@/components/ui/textarea'

interface CertificateDialogProps {
  open: boolean
  entityName: string
  onOpenChange: (open: boolean) => void
  /** Registers each certificate, base64 DER, in order. */
  onSubmit: (certificates: string[]) => Promise<void>
}

export function CertificateDialog({
  open,
  entityName,
  onOpenChange,
  onSubmit,
}: CertificateDialogProps): ReactElement {
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setText('')
      setError(null)
      setSubmitting(false)
    }
  }, [open])

  let parsed: string[] = []
  let parseError: string | null = null
  if (text.trim()) {
    try {
      parsed = certificatesFromText(text)
    } catch (err) {
      parseError = (err as Error).message
    }
  }

  const upload = async (
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError(`${file.name} is too large to be a certificate`)
      return
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const found = certificatesFromUpload(file.name, bytes)
      setText(
        found
          .map(
            (base64) =>
              `-----BEGIN CERTIFICATE-----\n${base64.match(/.{1,64}/g)?.join('\n')}\n-----END CERTIFICATE-----`,
          )
          .join('\n'),
      )
      setError(null)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (parsed.length === 0) {
      setError(parseError ?? 'Paste or upload a certificate')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit(parsed)
      onOpenChange(false)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <form onSubmit={submit} className="min-w-0 space-y-4">
          <DialogHeader>
            <DialogTitle>Add certificate</DialogTitle>
            <DialogDescription>
              An X.509 certificate that {entityName} signs credentials or
              requests with, or the CA certificate it chains to. Agents trust
              what this certificate signs.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="trust-certificate">Certificate</Label>
              <label className="text-primary cursor-pointer text-sm underline-offset-4 hover:underline">
                Upload a file
                <input
                  type="file"
                  className="sr-only"
                  accept=".pem,.crt,.cer,.der"
                  onChange={upload}
                />
              </label>
            </div>
            <Textarea
              id="trust-certificate"
              rows={8}
              className="field-sizing-fixed font-mono text-xs break-all"
              placeholder={
                '-----BEGIN CERTIFICATE-----\n…\n-----END CERTIFICATE-----'
              }
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </div>

          {parsed.length > 0 && (
            <ul className="space-y-1 text-sm">
              {parsed.map((base64, index) => {
                const summary = summarizeCertificate(base64)
                return (
                  <li key={`${index}-${base64.slice(-16)}`}>
                    <span className="font-medium">
                      {summary?.commonName ?? summary?.subject}
                    </span>
                    {summary && (
                      <span className="text-muted-foreground">
                        {' '}
                        · {summary.isCa ? 'CA · ' : ''}expires{' '}
                        {formatDay(summary.notAfter)}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          {(error ?? parseError) && (
            <p role="alert" className="text-destructive text-sm">
              {error ?? parseError}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || parsed.length === 0}>
              {submitting
                ? 'Adding…'
                : parsed.length > 1
                  ? `Add ${parsed.length} certificates`
                  : 'Add certificate'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
