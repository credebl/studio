/* eslint-disable camelcase -- OID4VC wire metadata uses snake_case field names */

import type {
  CredentialConfigurationMetadata,
  ProofTypesMetadata,
} from '@/lib/holderBinding'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const asStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) {
    return []
  }
  return value.filter((item): item is string => typeof item === 'string')
}

export const parseBindingMethods = (
  value: unknown,
): { cryptographic_binding_methods_supported?: string[] } => {
  if (!Array.isArray(value)) {
    return {}
  }
  return { cryptographic_binding_methods_supported: asStringArray(value) }
}

export const parseProofTypes = (
  value: unknown,
): { proof_types_supported?: ProofTypesMetadata } => {
  if (!isRecord(value) || !isRecord(value.jwt)) {
    return {}
  }
  return {
    proof_types_supported: {
      jwt: {
        proof_signing_alg_values_supported: asStringArray(
          value.jwt.proof_signing_alg_values_supported,
        ),
      },
    },
  }
}

export const parseCredentialConfigurations = (
  value: unknown,
): {
  credentialConfigurationsSupported?: Record<
    string,
    CredentialConfigurationMetadata
  >
} => {
  if (!isRecord(value)) {
    return {}
  }

  const configurations: Record<string, CredentialConfigurationMetadata> = {}
  for (const [id, candidate] of Object.entries(value)) {
    if (!isRecord(candidate)) {
      continue
    }
    configurations[id] = {
      ...(typeof candidate.format === 'string'
        ? { format: candidate.format }
        : {}),
      ...parseBindingMethods(candidate.cryptographic_binding_methods_supported),
      ...parseProofTypes(candidate.proof_types_supported),
    }
  }
  return { credentialConfigurationsSupported: configurations }
}

/**
 * Credential configurations from a resolved offer. The platform's resolve
 * response carries them in several places, depending on the agent version:
 * the offered subset (`offeredCredentialConfigurations`), the agent's view of
 * the issuer (`metadata.knownCredentialConfigurations`) or the raw issuer
 * metadata (`metadata.credentialIssuer.credential_configurations_supported`).
 * The first one found wins; each holds the proof algorithms the issuer
 * accepts, which the binding form needs to offer the right choices.
 */
export const pickCredentialConfigurations = (
  data: Record<string, unknown>,
  metadata: Record<string, unknown>,
): unknown => {
  const credentialIssuer = isRecord(metadata.credentialIssuer)
    ? metadata.credentialIssuer
    : {}
  return (
    metadata.credentialConfigurationsSupported ??
    metadata.credential_configurations_supported ??
    data.offeredCredentialConfigurations ??
    metadata.knownCredentialConfigurations ??
    credentialIssuer.credential_configurations_supported
  )
}
