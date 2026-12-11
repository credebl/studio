import { SignerOption } from '@/app/oid4vc/interface/interface'

/* eslint-disable camelcase */

export type ClientIdPrefix = 'x509_san_dns' | 'x509_hash'

export type ResponseMode = 'direct_post' | 'direct_post.jwt'

export type OpenId4VpVersion = 'v1' | 'v1.draft24' | 'v1.draft21'

export type DcqlFormat = 'dc+sd-jwt' | 'mso_mdoc' | 'jwt_vc_json' | 'ldp_vc'

export type PresentationState =
  'RequestCreated' | 'RequestUriRetrieved' | 'ResponseVerified' | 'Error'

export interface IClientMetadata {
  client_name?: string
  logo_uri?: string
}

// id is the platform's id, used in every verifier API call. publicVerifierId
// is the id the organization chose; verifierId is the agent's own id.
export interface IVerifier {
  id: string
  publicVerifierId: string
  verifierId: string
  metadata?: IClientMetadata
  createDateTime?: string
}

export interface IVerifierPayload {
  verifierId?: string
  clientMetadata?: IClientMetadata
}

export interface IDcqlClaim {
  id?: string
  path: (string | number | null)[]
  values?: unknown[]
  intent_to_retain?: boolean
}

export interface IDcqlCredentialQuery {
  id: string
  format: DcqlFormat
  meta?: Record<string, unknown>
  require_cryptographic_holder_binding?: boolean
  claims?: IDcqlClaim[]
}

export interface IDcqlQuery {
  credentials: IDcqlCredentialQuery[]
  credential_sets?: unknown[]
}

export interface IVerificationTemplateJson {
  dcql: { query: IDcqlQuery }
}

export interface IVerificationTemplate {
  id: string
  name: string
  templateJson: IVerificationTemplateJson
  signerOption: SignerOption
  createDateTime?: string
  lastChangedDateTime?: string
}

export interface IVerificationTemplatePayload {
  name: string
  templateJson: IVerificationTemplateJson
  signerOption: SignerOption
}

export interface IRequestSigner {
  method: SignerOption
  clientIdPrefix?: ClientIdPrefix
}

export interface IPresentationRequestPayload {
  requestSigner: IRequestSigner
  dcql: { query: IDcqlQuery }
  responseMode: ResponseMode
  version?: OpenId4VpVersion
}

export interface IVerificationSession {
  id: string
  state: PresentationState
  verifierId?: string
  authorizationRequestUri?: string
  authorizationRequestId?: string
  errorMessage?: string
  createdAt?: string
  updatedAt?: string
  expiresAt?: string
}

export interface ICreatedPresentationRequest {
  authorizationRequest: string
  verificationSession: IVerificationSession
}

export interface IPresentation {
  pretty?: unknown
  encoded?: unknown
}

export interface IPresentationResponse {
  verificationSessionId?: string
  responseStatus?: PresentationState
  error?: string
  presentations?: IPresentation[]
  dcqlSubmission?: {
    canBeSatisfied?: boolean
    credential_matches?: Record<string, { success?: boolean }>
    vpTokenMapping?: { queryCredentialId: string; presentationIndex: number }[]
  }
}
