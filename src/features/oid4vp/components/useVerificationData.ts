'use client'

import { IIssuerListItem, ITemplate } from '@/app/oid4vc/interface/interface'
import {
  IVerificationSession,
  IVerificationTemplate,
  IVerifier,
} from '@/features/oid4vp/types'
import {
  asArray,
  getErrorMessage,
  getIssuerName,
} from '@/features/oid4vc/utils/lifecycle'
import { getIssuers, getTemplates } from '@/app/api/oid4vc'
import {
  getPresentationRequests,
  getVerificationTemplates,
  getVerifiers,
} from '@/app/api/oid4vp'
import { useCallback, useEffect, useState } from 'react'

import { IssuanceTemplateOption } from './CredentialQueryEditor'

// The platform answers "... not found" instead of an empty list when an
// organization has no verifier, templates or requests yet. Studio's request
// helpers keep only the message, so the message is what can be checked.
const emptyWhenMissing = async <T>(load: () => Promise<T[]>): Promise<T[]> => {
  try {
    return await load()
  } catch (caught) {
    if (/not found/i.test(getErrorMessage(caught, ''))) {
      return []
    }
    throw caught
  }
}

const newestFirst = (
  left: IVerificationSession,
  right: IVerificationSession,
): number => (right.createdAt ?? '').localeCompare(left.createdAt ?? '')

export interface VerificationData {
  loading: boolean
  sessionsLoading: boolean
  error?: string
  verifier?: IVerifier
  templates: IVerificationTemplate[]
  issuanceTemplates: IssuanceTemplateOption[]
  sessions: IVerificationSession[]
  reload: () => Promise<void>
  reloadSessions: () => Promise<void>
}

export function useVerificationData(orgId: string): VerificationData {
  const [loading, setLoading] = useState(true)
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [verifier, setVerifier] = useState<IVerifier>()
  const [templates, setTemplates] = useState<IVerificationTemplate[]>([])
  const [issuanceTemplates, setIssuanceTemplates] = useState<
    IssuanceTemplateOption[]
  >([])
  const [sessions, setSessions] = useState<IVerificationSession[]>([])

  const loadSessions = useCallback(
    async (current?: IVerifier): Promise<void> => {
      if (!orgId || !current) {
        setSessions([])
        return
      }
      setSessionsLoading(true)
      try {
        const list = await emptyWhenMissing(async () =>
          asArray<IVerificationSession>(
            (await getPresentationRequests(orgId, current.publicVerifierId))
              .data?.data,
          ),
        )
        setSessions([...list].sort(newestFirst))
      } catch (caught) {
        setError(
          getErrorMessage(caught, 'Could not load presentation requests'),
        )
      } finally {
        setSessionsLoading(false)
      }
    },
    [orgId],
  )

  const loadIssuanceTemplates = useCallback(async (): Promise<void> => {
    const issuers = await emptyWhenMissing(async () =>
      asArray<IIssuerListItem>((await getIssuers(orgId)).data?.data),
    )
    const perIssuer = await Promise.all(
      issuers.map(async (issuer) => {
        const list = await emptyWhenMissing(async () =>
          asArray<ITemplate>((await getTemplates(orgId, issuer.id)).data?.data),
        )
        return list.map((template) => ({
          issuerName: getIssuerName(issuer),
          template,
        }))
      }),
    )
    setIssuanceTemplates(perIssuer.flat())
  }, [orgId])

  const reload = useCallback(async (): Promise<void> => {
    if (!orgId) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(undefined)
    try {
      const [verifiers, saved] = await Promise.all([
        emptyWhenMissing(async () =>
          asArray<IVerifier>((await getVerifiers(orgId)).data?.data),
        ),
        emptyWhenMissing(async () =>
          asArray<IVerificationTemplate>(
            (await getVerificationTemplates(orgId)).data?.data,
          ),
        ),
        loadIssuanceTemplates(),
      ])
      setVerifier(verifiers[0])
      setTemplates(saved)
      await loadSessions(verifiers[0])
    } catch (caught) {
      setError(getErrorMessage(caught, 'Could not load OID4VC verification'))
    } finally {
      setLoading(false)
    }
  }, [orgId, loadIssuanceTemplates, loadSessions])

  useEffect(() => {
    reload()
  }, [reload])

  return {
    loading,
    sessionsLoading,
    error,
    verifier,
    templates,
    issuanceTemplates,
    sessions,
    reload,
    reloadSessions: () => loadSessions(verifier),
  }
}
