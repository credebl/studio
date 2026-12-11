'use client'

import {
  IPresentationResponse,
  IVerificationSession,
} from '@/features/oid4vp/types'
import {
  STATE_INFO,
  claimText,
  disclosedCredentials,
  failureText,
} from '@/features/oid4vp/utils/dcql'

import { Badge } from '@/components/ui/badge'
import { JSX } from 'react'
import Loader from '@/components/Loader'

const TONE_CLASS = {
  pending: 'bg-muted text-foreground',
  success: 'bg-green-600 text-white',
  failure: 'bg-destructive text-white',
}

export function StateBadge({
  session,
}: {
  session?: IVerificationSession
}): JSX.Element {
  const info = session ? STATE_INFO[session.state] : undefined
  return (
    <Badge className={TONE_CLASS[info?.tone ?? 'pending']}>
      {info?.label ?? session?.state ?? 'Unknown'}
    </Badge>
  )
}

const isImage = (value: unknown): value is string =>
  typeof value === 'string' && value.startsWith('data:image/')

interface PresentationResultProps {
  session: IVerificationSession
  response?: IPresentationResponse
  loadingResponse?: boolean
  responseError?: string
}

export default function PresentationResult({
  session,
  response,
  loadingResponse,
  responseError,
}: PresentationResultProps): JSX.Element | null {
  if (session.state === 'Error') {
    return (
      <p className="text-destructive text-sm">
        {failureText(session.errorMessage ?? response?.error)}
      </p>
    )
  }
  if (session.state !== 'ResponseVerified') {
    return null
  }
  if (loadingResponse) {
    return (
      <div className="flex justify-center py-4">
        <Loader size={20} />
      </div>
    )
  }
  if (responseError) {
    return <p className="text-destructive text-sm">{responseError}</p>
  }

  const credentials = disclosedCredentials(response?.presentations)
  if (credentials.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        The presentation was verified, but it disclosed no claims.
      </p>
    )
  }

  return (
    <div className="space-y-3">
      {credentials.map((credential, index) => (
        <div key={`${credential.title}-${index}`} className="rounded-md border">
          <p className="bg-muted/50 border-b px-3 py-2 text-sm font-medium break-all">
            {credential.title}
          </p>
          <dl className="divide-y text-sm">
            {credential.claims.map(([key, value]) => (
              <div
                key={key}
                className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-3 py-2"
              >
                <dt className="text-muted-foreground break-all">{key}</dt>
                <dd className="break-all">
                  {isImage(value) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={value} alt={key} className="max-h-24 rounded" />
                  ) : (
                    claimText(value)
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  )
}
