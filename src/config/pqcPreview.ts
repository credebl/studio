// ML-DSA (FIPS 204, post-quantum) signatures are a preview feature of the platform and the agent.
// Studio only offers the ML-DSA key types when NEXT_PUBLIC_PQC_PREVIEW_ENABLED is set, matching
// PQC_PREVIEW_ENABLED on the platform. The platform still refuses them when its own switch is off.
const ENABLED_VALUES = ['1', 'true', 'yes', 'on']

export const isPqcPreviewEnabled = (): boolean =>
  ENABLED_VALUES.includes(
    (process.env.NEXT_PUBLIC_PQC_PREVIEW_ENABLED ?? '').trim().toLowerCase(),
  )

export const DEFAULT_DID_KEY_TYPE = 'ed25519'

// Key types for a generated did:key or did:web key. Ed25519 stays the default.
export const didKeyTypeOptions = [
  { value: DEFAULT_DID_KEY_TYPE, label: 'Ed25519 (default)' },
  { value: 'ml-dsa-44', label: 'ML-DSA-44 (post-quantum preview)' },
  { value: 'ml-dsa-65', label: 'ML-DSA-65 (post-quantum preview)' },
  { value: 'ml-dsa-87', label: 'ML-DSA-87 (post-quantum preview)' },
]

export const PQC_KEY_TYPE_HINT =
  'ML-DSA DIDs can sign SD-JWT VCs and Token Status Lists. They cannot sign W3C JSON-LD (ldp_vc) credentials or W3C Bitstring Status Lists, and wallets need ML-DSA support to verify them.'

export const ML_DSA_KEY_TYPES = ['ml-dsa-44', 'ml-dsa-65', 'ml-dsa-87'] as const

// JOSE algorithm names of the ML-DSA holder proof keys, in the order a wallet offers them.
export const ML_DSA_PROOF_ALGORITHMS = [
  'ML-DSA-44',
  'ML-DSA-65',
  'ML-DSA-87',
] as const

export const isMlDsaKeyType = (keyType: string): boolean =>
  (ML_DSA_KEY_TYPES as readonly string[]).includes(keyType)

/**
 * Key types a holder may choose for a generated holder DID. ML-DSA is only offered for did:key and did:web, only
 * while the preview is on, and never for an imported key (its type comes from the key itself).
 */
export const isAllowedHolderDidKeyType = (
  keyType: string,
  method: string,
  importsKey: boolean,
): boolean => {
  if (keyType === DEFAULT_DID_KEY_TYPE) {
    return true
  }
  return (
    isMlDsaKeyType(keyType) &&
    isPqcPreviewEnabled() &&
    !importsKey &&
    (method === 'key' || method === 'web')
  )
}

/** A wallet's proof algorithms, with ML-DSA appended (never first, so never the default) while the preview is on. */
export function withPqcProofAlgorithms(
  algorithms: readonly string[],
): readonly string[] {
  return isPqcPreviewEnabled()
    ? [...algorithms, ...ML_DSA_PROOF_ALGORITHMS]
    : algorithms
}
