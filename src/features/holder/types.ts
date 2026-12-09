export type HolderCredentialFormat = 'sd-jwt-vc' | 'mso_mdoc' | 'w3c-vc'

export interface HolderActionResult<T = undefined> {
  status: 'success' | 'error'
  message: string
  data?: T
}

export interface HolderWalletState {
  available: boolean
  hasWallet: boolean
  dids: HolderDid[]
  message?: string
}

export interface HolderDid {
  id?: string
  did?: string
  method?: string
  methodSpecificIdentifier?: string
  keyType?: string
  role?: string
  isPrimary?: boolean
  createdAt?: string
  updatedAt?: string
  verificationMethodCount?: number
  authenticationCount?: number
  assertionMethodCount?: number
  keyAgreementCount?: number
  didDocument?: Record<string, unknown>
  metadata?: Record<string, unknown>
  raw: Record<string, unknown>
}

export interface HolderCredential {
  id: string
  format: HolderCredentialFormat
  title: string
  issuer?: string
  issuedAt?: string
  encoded?: string
  raw: Record<string, unknown>
}

export interface HolderOfferConfiguration {
  id: string
  label: string
  raw: Record<string, unknown>
}

export interface HolderResolvedOffer {
  configurations: HolderOfferConfiguration[]
  raw: unknown
}

export interface HolderConnection {
  id: string
  label: string
  state?: string
  raw: Record<string, unknown>
}

export type HolderProofProtocol = 'didcomm' | 'oid4vp'

export interface HolderProof {
  id: string
  protocol: HolderProofProtocol
  state?: string
  /** The verifier: an OpenID4VP client_id, or the DIDComm connection id. */
  verifier?: string
  createdAt?: string
  /** OpenID4VP only: the credential queries the presentation answered. */
  credentialQueryIds?: string[]
  raw: Record<string, unknown>
}
