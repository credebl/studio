'use client'

import {
  IPresentationResponse,
  IVerificationSession,
} from '@/features/oid4vp/types'
import {
  getPresentationRequest,
  getPresentationResponse,
} from '@/app/api/oid4vp'
import { useEffect, useState } from 'react'

import { getErrorMessage } from '@/features/oid4vc/utils/lifecycle'
import { isFinalState } from '@/features/oid4vp/utils/dcql'

const POLL_MS = 3000

export interface PresentationSessionState {
  session?: IVerificationSession
  response?: IPresentationResponse
  loadingResponse: boolean
  responseError?: string
}

const sessionOf = (data: unknown): IVerificationSession | undefined =>
  (Array.isArray(data) ? data[0] : data) as IVerificationSession | undefined

// Follows a verification session until the wallet answers or it fails, then
// loads the verified response. Pass the session the caller already has, so
// the first render does not wait for a request.
export function usePresentationSession(
  orgId: string,
  initial: IVerificationSession | undefined,
): PresentationSessionState {
  const [session, setSession] = useState(initial)
  const [response, setResponse] = useState<IPresentationResponse>()
  const [loadingResponse, setLoadingResponse] = useState(false)
  const [responseError, setResponseError] = useState<string>()

  useEffect(() => {
    setSession(initial)
    setResponse(undefined)
    setResponseError(undefined)
  }, [initial])

  const sessionId = session?.id
  const state = session?.state

  useEffect(() => {
    if (!orgId || !sessionId || isFinalState(state)) {
      return
    }
    const timer = setTimeout(async () => {
      try {
        const result = await getPresentationRequest(orgId, sessionId)
        const next = sessionOf(result.data?.data)
        if (next) {
          setSession(next)
        }
      } catch {
        // Keep polling: the next attempt may succeed.
        setSession((previous) => previous && { ...previous })
      }
    }, POLL_MS)
    return (): void => clearTimeout(timer)
  }, [orgId, sessionId, state, session])

  useEffect(() => {
    if (!orgId || !sessionId || state !== 'ResponseVerified') {
      return
    }
    let cancelled = false
    const load = async (): Promise<void> => {
      setLoadingResponse(true)
      try {
        const result = await getPresentationResponse(orgId, sessionId)
        if (!cancelled) {
          setResponse(result.data?.data)
        }
      } catch (caught) {
        if (!cancelled) {
          setResponseError(
            getErrorMessage(caught, 'Could not load the presented claims'),
          )
        }
      } finally {
        if (!cancelled) {
          setLoadingResponse(false)
        }
      }
    }
    load()
    return (): void => {
      cancelled = true
    }
  }, [orgId, sessionId, state])

  return { session, response, loadingResponse, responseError }
}
