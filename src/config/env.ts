/**
 * Settings with a sensible default, so a deployment only sets them to change
 * the default. Each `process.env.NEXT_PUBLIC_*` reference stays literal so
 * Next.js can inline it into the browser bundle.
 */

const withDefault = (value: string | undefined, fallback: string): string => {
  const trimmed = value?.trim()
  return trimmed || fallback
}

export const POLYGON_RPC_URLS = {
  testnet: withDefault(
    process.env.NEXT_PUBLIC_POLYGON_TESTNET_URL,
    'https://rpc-amoy.polygon.technology/',
  ),
  mainnet: withDefault(
    process.env.NEXT_PUBLIC_POLYGON_MAINNET_URL,
    'https://polygon-rpc.com/',
  ),
}

/** Where `<clientAlias>_logo.svg` files are served from. */
export const LOGO_BASE_URL = withDefault(
  process.env.NEXT_PUBLIC_LOGO_BASE_URL,
  '/logos/',
)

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
