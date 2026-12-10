/**
 * Server-only settings with a sensible default. Browser-visible settings live
 * in `publicConfig.ts`.
 */

/**
 * Whether the session cookie is `Secure`. Follows `NEXTAUTH_URL`; set
 * `NEXTAUTH_PROTOCOL` only to override it.
 */
export const secureAuthCookies = (
  env: Record<string, string | undefined> = process.env,
): boolean => {
  const protocol = env.NEXTAUTH_PROTOCOL?.trim().toLowerCase()
  if (protocol) {
    return protocol !== 'http'
  }

  try {
    return new URL(env.NEXTAUTH_URL ?? '').protocol !== 'http:'
  } catch {
    return true
  }
}
