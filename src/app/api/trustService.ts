import { AxiosError, AxiosRequestConfig } from 'axios'

import { getTrustServiceUrl } from '@/config/publicConfig'
import { instance } from '@/services/axiosIntercepter'

/**
 * Client for the trust service (github.com/sovio-id/trust-service), which keeps
 * each ecosystem's trusted entities and their X.509 certificates. It runs next
 * to the platform and takes the same Keycloak token, so calls go through the
 * platform's axios instance (which refreshes the token) with absolute URLs.
 *
 * Who may do what is decided by the token's `ecosystem_access` claim: members
 * read, the lead writes.
 */

export type TrustedEntityRole = 'issuer' | 'verifier' | 'holder' | 'endorser'
export type TrustStatus = 'active' | 'inactive'
export type TrustedEntityStatus = TrustStatus | 'suspended'

export const TRUSTED_ENTITY_ROLES: TrustedEntityRole[] = [
  'issuer',
  'verifier',
  'holder',
  'endorser',
]

export interface TrustedEntity {
  id: string
  name: string
  code: string
  roles: TrustedEntityRole[]
  serviceEndpoint: string | null
  status: TrustedEntityStatus
  orgId: string | null
  ecosystemId: string
  isExternal: boolean
  createdAt: string
  updatedAt: string
}

export interface TrustedEntityInput {
  name: string
  code: string
  roles: TrustedEntityRole[]
  serviceEndpoint?: string
  status: TrustedEntityStatus
  orgId?: string
  isExternal: boolean
}

export type TrustedEntityUpdate = Partial<TrustedEntityInput>

export interface TrustCertificate {
  id: string
  /** Base64 DER. */
  certificateData: string
  /** Not in list responses; read the certificate's own expiry instead. */
  expiresAt?: string
  status: TrustStatus
  entityId: string
  createdAt: string
  updatedAt: string
}

export interface TrustDid {
  id: string
  did: string
  status: TrustStatus
  entityId: string
  createdAt: string
  updatedAt: string
}

export interface EcosystemOrganization {
  id: string
  name: string
  role: string | null
}

/** A failed call, with the trust service's own message when it sent one. */
export class TrustServiceError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'TrustServiceError'
  }
}

export const isTrustServiceConfigured = (): boolean =>
  getTrustServiceUrl() !== ''

const scoped = (path: string, ecosystemId: string): string => {
  const base = getTrustServiceUrl()
  if (!base) {
    throw new TrustServiceError('The trust service is not configured')
  }
  const separator = path.includes('?') ? '&' : '?'
  return `${base}/api${path}${separator}ecosystemId=${encodeURIComponent(ecosystemId)}`
}

interface ErrorBody {
  error?: string | { issues?: { message?: string }[] }
  message?: string
}

/** The trust service's message: its own text, or a request check's issues. */
const detailOf = (body: ErrorBody | undefined): string | undefined => {
  if (!body || typeof body !== 'object') {
    return undefined
  }
  if (typeof body.message === 'string' && body.message) {
    return body.message
  }
  if (typeof body.error === 'string') {
    return body.error
  }
  const issues = body.error?.issues
    ?.map((issue) => issue.message)
    .filter(Boolean)
  return issues?.length ? issues.join('. ') : undefined
}

export const toTrustServiceError = (error: unknown): TrustServiceError => {
  const axiosError = error as AxiosError<ErrorBody>
  const status = axiosError.response?.status
  const detail = detailOf(axiosError.response?.data)
  if (detail) {
    return new TrustServiceError(detail, status)
  }
  if (status === 401) {
    return new TrustServiceError(
      'The trust service did not accept your session. Sign in again.',
      status,
    )
  }
  if (status === 403) {
    return new TrustServiceError(
      'Only the ecosystem lead can change the trust list',
      status,
    )
  }
  if (!axiosError.response) {
    return new TrustServiceError('The trust service cannot be reached')
  }
  return new TrustServiceError(
    `The trust service returned an error (${status})`,
    status,
  )
}

const request = async <T>(config: AxiosRequestConfig): Promise<T> => {
  try {
    const response = await instance.request<T>({
      ...config,
      headers: { 'Content-Type': 'application/json', ...config.headers },
    })
    return response.data
  } catch (error) {
    throw toTrustServiceError(error)
  }
}

const id = encodeURIComponent

export const listTrustedEntities = async (
  ecosystemId: string,
): Promise<TrustedEntity[]> =>
  request({ method: 'GET', url: scoped('/trusted-entities', ecosystemId) })

export const createTrustedEntity = async (
  ecosystemId: string,
  entity: TrustedEntityInput,
): Promise<TrustedEntity> =>
  request({
    method: 'POST',
    url: scoped('/trusted-entities', ecosystemId),
    data: entity,
  })

export const updateTrustedEntity = async (
  ecosystemId: string,
  entityId: string,
  changes: TrustedEntityUpdate,
): Promise<TrustedEntity> =>
  request({
    method: 'PUT',
    url: scoped(`/trusted-entities/${id(entityId)}`, ecosystemId),
    data: changes,
  })

export const deleteTrustedEntity = async (
  ecosystemId: string,
  entityId: string,
): Promise<void> =>
  request({
    method: 'DELETE',
    url: scoped(`/trusted-entities/${id(entityId)}`, ecosystemId),
  })

export const listEcosystemCertificates = async (
  ecosystemId: string,
): Promise<TrustCertificate[]> =>
  request({ method: 'GET', url: scoped('/x509-certificates', ecosystemId) })

export const addCertificate = async (
  ecosystemId: string,
  entityId: string,
  certificateData: string,
  status: TrustStatus = 'active',
): Promise<TrustCertificate> =>
  request({
    method: 'POST',
    url: scoped('/x509-certificates', ecosystemId),
    data: { certificateData, status, entityId },
  })

export const setCertificateStatus = async (
  ecosystemId: string,
  certificateId: string,
  status: TrustStatus,
): Promise<TrustCertificate> =>
  request({
    method: 'PUT',
    url: scoped(`/x509-certificates/${id(certificateId)}`, ecosystemId),
    data: { status },
  })

export const deleteCertificate = async (
  ecosystemId: string,
  certificateId: string,
): Promise<void> =>
  request({
    method: 'DELETE',
    url: scoped(`/x509-certificates/${id(certificateId)}`, ecosystemId),
  })

export const listEcosystemDids = async (
  ecosystemId: string,
): Promise<TrustDid[]> =>
  request({ method: 'GET', url: scoped('/dids', ecosystemId) })

export const addDid = async (
  ecosystemId: string,
  entityId: string,
  did: string,
  status: TrustStatus = 'active',
): Promise<TrustDid> =>
  request({
    method: 'POST',
    url: scoped('/dids', ecosystemId),
    data: { did, status, entityId },
  })

export const setDidStatus = async (
  ecosystemId: string,
  didId: string,
  status: TrustStatus,
): Promise<TrustDid> =>
  request({
    method: 'PUT',
    url: scoped(`/dids/${id(didId)}`, ecosystemId),
    data: { status },
  })

export const deleteDid = async (
  ecosystemId: string,
  didId: string,
): Promise<void> =>
  request({
    method: 'DELETE',
    url: scoped(`/dids/${id(didId)}`, ecosystemId),
  })

/** The DID syntax the trust service accepts. */
export const DID_PATTERN = /^did:[a-z0-9]+:[a-zA-Z0-9.\-:_]+$/

/** The ecosystem's member organizations, for linking an internal entity. */
export const listEcosystemOrganizations = async (
  ecosystemId: string,
): Promise<EcosystemOrganization[]> => {
  const base = getTrustServiceUrl()
  if (!base) {
    throw new TrustServiceError('The trust service is not configured')
  }
  const organizations = await request<EcosystemOrganization[]>({
    method: 'GET',
    url: `${base}/api/users/ecosystem/${id(ecosystemId)}/orgs`,
  })
  return Array.isArray(organizations) ? organizations : []
}

/**
 * The public URL agents read the ecosystem's trust list from (their
 * `TRUST_LIST_URL`). It needs no token.
 */
export const trustListUrl = (ecosystemId: string): string =>
  `${getTrustServiceUrl()}/api/x509-certificates/trust-list?ecosystemId=${id(ecosystemId)}`

/**
 * The public URL that tells whether a DID is trusted in the ecosystem: active,
 * and owned by an active entity. Append the DID with `&did=`. It needs no
 * token and answers `{ "exists": true | false }`.
 */
export const didCheckUrl = (ecosystemId: string): string =>
  `${getTrustServiceUrl()}/api/dids/check?ecosystemId=${id(ecosystemId)}`
