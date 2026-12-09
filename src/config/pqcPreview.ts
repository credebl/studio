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
