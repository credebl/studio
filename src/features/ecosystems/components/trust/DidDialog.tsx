'use client'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FormEvent, ReactElement, useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { DID_PATTERN } from '@/app/api/trustService'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface DidDialogProps {
  open: boolean
  entityName: string
  onOpenChange: (open: boolean) => void
  onSubmit: (did: string) => Promise<void>
}

const problemOf = (did: string): string | null => {
  if (!did) {
    return null
  }
  if (/\s/.test(did)) {
    return 'A DID has no spaces'
  }
  if (did.includes('%')) {
    return 'The trust service does not accept percent-encoded DIDs, such as a did:web with a port (%3A)'
  }
  if (!DID_PATTERN.test(did)) {
    return 'Enter a DID as did:method:identifier, for example did:web:issuer.example.com'
  }
  return null
}

export function DidDialog({
  open,
  entityName,
  onOpenChange,
  onSubmit,
}: DidDialogProps): ReactElement {
  const [did, setDid] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setDid('')
      setError(null)
      setSubmitting(false)
    }
  }, [open])

  const value = did.trim()
  const problem = problemOf(value)

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (!value || problem) {
      setError(problem ?? 'Enter a DID')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit(value)
      onOpenChange(false)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="min-w-0 space-y-4">
          <DialogHeader>
            <DialogTitle>Add DID</DialogTitle>
            <DialogDescription>
              A DID that {entityName} issues or verifies with. Anyone can check
              whether a DID is trusted in this ecosystem while it and the entity
              are active.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="trust-did">DID</Label>
            <Input
              id="trust-did"
              className="font-mono text-xs"
              placeholder="did:web:issuer.example.com"
              autoComplete="off"
              spellCheck={false}
              value={did}
              onChange={(event) => setDid(event.target.value)}
            />
          </div>

          {(error ?? problem) && (
            <p role="alert" className="text-destructive text-sm">
              {error ?? problem}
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
            <Button
              type="submit"
              disabled={submitting || !value || Boolean(problem)}
            >
              {submitting ? 'Adding…' : 'Add DID'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
