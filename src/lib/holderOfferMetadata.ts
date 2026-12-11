/* eslint-disable camelcase -- OID4VC wire metadata uses snake_case field names */

const recordOf = (value: unknown): Record<string, unknown> => {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return {}
}

/**
 * Find the credential configurations in a resolved offer. Older platform
 * responses use `credentialConfigurationsSupported`; Credo nests the issuer's
 * published metadata (snake_case) under `metadata.credentialIssuer`, and also
 * returns the offered subset as `offeredCredentialConfigurations`.
 */
export const configsOf = (
  metadata: Record<string, unknown>,
  response: Record<string, unknown>,
): unknown =>
  metadata.credentialConfigurationsSupported ??
  recordOf(metadata.credentialIssuer).credential_configurations_supported ??
  response.offeredCredentialConfigurations

/**
 * The `didMethod` part of a fresh-key binding. Plain JWK (used by mso_mdoc) is
 * not a DID method: the agent picks it when `didMethod` is left out.
 */
export const didMethodField = (
  method?: string | null,
): { didMethod?: string } => {
  if (!method || method === 'jwk') {
    return {}
  }
  return { didMethod: method }
}
