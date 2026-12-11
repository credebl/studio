'use client'

import {
  ClientIdPrefix,
  IVerificationSession,
  IVerificationTemplate,
  IVerifier,
  OpenId4VpVersion,
  ResponseMode,
} from '@/features/oid4vp/types'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { JSX, useEffect, useState } from 'react'
import PresentationResult, { StateBadge } from './PresentationResult'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { Button } from '@/components/ui/button'
import CustomQRCode from '@/features/wallet/CustomQRCode'
import { Label } from '@/components/ui/label'
import Loader from '@/components/Loader'
import { SIGNER_OPTIONS } from './VerificationTemplateDialog'
import { SignerOption } from '@/app/oid4vc/interface/interface'
import { createPresentationRequest } from '@/app/api/oid4vp'
import { getErrorMessage } from '@/features/oid4vc/utils/lifecycle'
import { usePresentationSession } from './usePresentationSession'

interface RequestPresentationDialogProps {
  open: boolean
  orgId: string
  verifier?: IVerifier
  template?: IVerificationTemplate
  onOpenChange: (open: boolean) => void
  onCreated: () => void
}

interface Choice<T> {
  value: T
  label: string
}

const PREFIXES: Choice<ClientIdPrefix>[] = [
  { value: 'x509_hash', label: 'Certificate hash (x509_hash)' },
  { value: 'x509_san_dns', label: 'Certificate DNS name (x509_san_dns)' },
]

const MODES: Choice<ResponseMode>[] = [
  { value: 'direct_post.jwt', label: 'Encrypted (direct_post.jwt)' },
  { value: 'direct_post', label: 'Plain (direct_post)' },
]

const VERSIONS: Choice<OpenId4VpVersion>[] = [
  { value: 'v1', label: 'OpenID4VP 1.0' },
  { value: 'v1.draft24', label: 'Draft 24' },
  { value: 'v1.draft21', label: 'Draft 21' },
]

function ChoiceField<T extends string>({
  label,
  value,
  choices,
  onChange,
}: {
  label: string
  value: T
  choices: Choice<T>[]
  onChange: (value: T) => void
}): JSX.Element {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={(next) => onChange(next as T)}>
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {choices.map((choice) => (
            <SelectItem key={choice.value} value={choice.value}>
              {choice.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export default function RequestPresentationDialog({
  open,
  orgId,
  verifier,
  template,
  onOpenChange,
  onCreated,
}: RequestPresentationDialogProps): JSX.Element {
  const [signer, setSigner] = useState<SignerOption>('DID')
  const [prefix, setPrefix] = useState<ClientIdPrefix>('x509_hash')
  const [mode, setMode] = useState<ResponseMode>('direct_post.jwt')
  const [version, setVersion] = useState<OpenId4VpVersion>('v1')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [requestUri, setRequestUri] = useState('')
  const [created, setCreated] = useState<IVerificationSession>()
  const tracked = usePresentationSession(orgId, created)

  useEffect(() => {
    if (!open) {
      return
    }
    setSigner(template?.signerOption ?? 'DID')
    setError(undefined)
    setRequestUri('')
    setCreated(undefined)
  }, [open, template])

  const create = async (): Promise<void> => {
    if (!verifier || !template) {
      return
    }
    setBusy(true)
    setError(undefined)
    try {
      const result = await createPresentationRequest(orgId, verifier.id, {
        requestSigner: {
          method: signer,
          ...(signer === 'DID' ? {} : { clientIdPrefix: prefix }),
        },
        dcql: template.templateJson.dcql,
        responseMode: mode,
        version,
      })
      const data = result.data?.data
      setRequestUri(data?.authorizationRequest ?? '')
      setCreated(data?.verificationSession)
      onCreated()
    } catch (caught) {
      setError(getErrorMessage(caught, 'Could not create the request'))
    } finally {
      setBusy(false)
    }
  }

  const session = tracked.session ?? created

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Request presentation</DialogTitle>
          <DialogDescription>
            {template?.name}: the holder scans the QR code or opens the link in
            their wallet.
          </DialogDescription>
        </DialogHeader>

        {requestUri && session ? (
          <div className="min-w-0 space-y-4">
            <div className="flex justify-center">
              <CustomQRCode value={requestUri} size={220} />
            </div>
            <p className="bg-muted rounded-md p-2 font-mono text-xs break-all">
              {requestUri}
            </p>
            <div className="flex items-center gap-2 text-sm">
              Status: <StateBadge session={session} />
            </div>
            <PresentationResult
              session={session}
              response={tracked.response}
              loadingResponse={tracked.loadingResponse}
              responseError={tracked.responseError}
            />
          </div>
        ) : (
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <ChoiceField
              label="Sign the request with"
              value={signer}
              choices={SIGNER_OPTIONS}
              onChange={setSigner}
            />
            {signer !== 'DID' && (
              <ChoiceField
                label="Client ID prefix"
                value={prefix}
                choices={PREFIXES}
                onChange={setPrefix}
              />
            )}
            <ChoiceField
              label="Response"
              value={mode}
              choices={MODES}
              onChange={setMode}
            />
            <ChoiceField
              label="Protocol version"
              value={version}
              choices={VERSIONS}
              onChange={setVersion}
            />
            {error && (
              <p className="text-destructive text-sm sm:col-span-2">{error}</p>
            )}
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          {!requestUri && (
            <Button type="button" disabled={busy || !verifier} onClick={create}>
              {busy && <Loader size={14} />}
              Create request
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
