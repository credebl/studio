/**
 * Browser-visible settings, read when the server starts rather than when the
 * image is built, so one image serves every environment.
 *
 * The root layout renders the allowlisted settings into the page
 * (`serializePublicConfig`), and the browser reads them back from there. The
 * server reads `process.env` on each call. Values inlined by `next build`
 * still apply when a setting is not given at run time.
 *
 * Read settings inside functions and components, never at module load: in the
 * browser a module can be evaluated before the page's config element exists.
 */

type EnvLike = Record<string, string | undefined>

/**
 * The only settings that may reach the page, with their values inlined by
 * `next build`. Never add a secret here. Each reference must stay a literal
 * `process.env.NEXT_PUBLIC_*` for Next.js to replace it; an image built
 * without them gets empty strings here. To add a setting, add one line: the
 * inferred return type is the allowlist, so it is not written out.
 */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
const buildTimeEnv = () =>
  ({
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
    NEXT_PUBLIC_MODE: process.env.NEXT_PUBLIC_MODE,
    NEXT_PUBLIC_ACTIVE_THEME: process.env.NEXT_PUBLIC_ACTIVE_THEME,
    NEXT_PUBLIC_APP_TITLE: process.env.NEXT_PUBLIC_APP_TITLE,
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
    NEXT_PUBLIC_FOOTER_TEXT: process.env.NEXT_PUBLIC_FOOTER_TEXT,
    NEXT_PUBLIC_LOGO_BASE_URL: process.env.NEXT_PUBLIC_LOGO_BASE_URL,
    NEXT_PUBLIC_POLYGON_TESTNET_URL:
      process.env.NEXT_PUBLIC_POLYGON_TESTNET_URL,
    NEXT_PUBLIC_POLYGON_MAINNET_URL:
      process.env.NEXT_PUBLIC_POLYGON_MAINNET_URL,
    NEXT_PUBLIC_ENABLE_APP_LAUNCHER:
      process.env.NEXT_PUBLIC_ENABLE_APP_LAUNCHER,
    NEXT_PUBLIC_ENABLE_SOCIAL_LOGIN:
      process.env.NEXT_PUBLIC_ENABLE_SOCIAL_LOGIN,
    NEXT_PUBLIC_CURRENT_RELEASE: process.env.NEXT_PUBLIC_CURRENT_RELEASE,
    NEXT_PUBLIC_TRUST_SERVICE_URL: process.env.NEXT_PUBLIC_TRUST_SERVICE_URL,
  }) satisfies EnvLike

export type PublicConfigKey = keyof ReturnType<typeof buildTimeEnv>
export type PublicConfig = Partial<Record<PublicConfigKey, string>>

/** The allowlist: the keys of `buildTimeEnv`. */
export const PUBLIC_CONFIG_KEYS = Object.keys(
  buildTimeEnv(),
) as readonly PublicConfigKey[]

/** Id of the `<script type="application/json">` element the layout renders. */
export const PUBLIC_CONFIG_ELEMENT_ID = 'studio-public-config'

/**
 * Trim a value and drop one pair of matching surrounding quotes. Docker
 * `--env-file` and ECS environment files keep quotes as part of the value,
 * unlike the `.env` loader of `next dev`.
 */
export const cleanValue = (value: string): string => {
  const trimmed = value.trim()
  const quoted = /^(["'])([\s\S]*)\1$/.exec(trimmed)
  return quoted ? quoted[2].trim() : trimmed
}

/**
 * The allowlisted, non-empty string settings of `source`, cleaned with
 * `cleanValue`. Anything else in `source` is dropped.
 */
export const pickPublicConfig = (source: unknown): PublicConfig => {
  const config: PublicConfig = {}
  if (!source || typeof source !== 'object') {
    return config
  }
  const record = source as Record<string, unknown>
  for (const key of PUBLIC_CONFIG_KEYS) {
    const value = record[key]
    const cleaned = typeof value === 'string' ? cleanValue(value) : ''
    if (cleaned) {
      config[key] = cleaned
    }
  }
  return config
}

/**
 * The server's view: run-time environment first, then build-time values.
 * `env` is read by dynamic key, so Next.js does not inline it at build time.
 */
export const readServerPublicConfig = (
  env: EnvLike = process.env,
  buildTime: EnvLike = buildTimeEnv(),
): PublicConfig => {
  const runtime: EnvLike = {}
  for (const key of PUBLIC_CONFIG_KEYS) {
    runtime[key] = env[key]
  }
  return { ...pickPublicConfig(buildTime), ...pickPublicConfig(runtime) }
}

const readPageConfig = (): PublicConfig | null => {
  const element = document.getElementById(PUBLIC_CONFIG_ELEMENT_ID)
  if (!element?.textContent) {
    return null
  }
  try {
    return pickPublicConfig(JSON.parse(element.textContent))
  } catch {
    return null
  }
}

let pageConfig: PublicConfig | null = null

/** The current settings, on the server or in the browser. */
export const getPublicConfig = (): PublicConfig => {
  if (typeof window === 'undefined') {
    return readServerPublicConfig()
  }
  // Cache only a config found in the page, so an early read cannot pin the
  // build-time fallback for the rest of the session.
  pageConfig ??= readPageConfig()
  return pageConfig ?? pickPublicConfig(buildTimeEnv())
}

/** Clears the browser cache. For tests. */
export const resetPublicConfigCache = (): void => {
  pageConfig = null
}

/**
 * JSON for the page's config element. Only allowlisted keys are written, and
 * `<`, `>`, `&` and line separators are escaped so a value cannot close the
 * script element.
 */
export const serializePublicConfig = (config: PublicConfig): string =>
  JSON.stringify(pickPublicConfig(config)).replace(
    /[<>&\u2028\u2029]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  )

const setting = (key: PublicConfigKey, fallback = ''): string =>
  getPublicConfig()[key] ?? fallback

const flag = (key: PublicConfigKey): boolean =>
  setting(key).toLowerCase() === 'true'

/** Platform API gateway, without a trailing slash. Empty when unset. */
export const getBaseUrl = (): string =>
  setting('NEXT_PUBLIC_BASE_URL').replace(/\/+$/, '')

/** DEV, QA, PROD or empty, upper-cased. */
export const getMode = (): string => setting('NEXT_PUBLIC_MODE').toUpperCase()

/** The configured theme name, unresolved. See `getActiveTheme`. */
export const getConfiguredTheme = (): string =>
  setting('NEXT_PUBLIC_ACTIVE_THEME')

export const getAppTitle = (): string =>
  setting('NEXT_PUBLIC_APP_TITLE', 'CREDEBL - Studio')

export const getAppName = (): string => setting('NEXT_PUBLIC_APP_NAME')

export const getFooterText = (): string => setting('NEXT_PUBLIC_FOOTER_TEXT')

/** Where `<clientAlias>_logo.svg` files are served from. */
export const getLogoBaseUrl = (): string =>
  setting('NEXT_PUBLIC_LOGO_BASE_URL', '/logos/')

export const getPolygonRpcUrls = (): { testnet: string; mainnet: string } => ({
  testnet: setting(
    'NEXT_PUBLIC_POLYGON_TESTNET_URL',
    'https://rpc-amoy.polygon.technology/',
  ),
  mainnet: setting(
    'NEXT_PUBLIC_POLYGON_MAINNET_URL',
    'https://polygon-rpc.com/',
  ),
})

export const isAppLauncherEnabled = (): boolean =>
  flag('NEXT_PUBLIC_ENABLE_APP_LAUNCHER')

export const isSocialLoginEnabled = (): boolean =>
  flag('NEXT_PUBLIC_ENABLE_SOCIAL_LOGIN')

export const getCurrentRelease = (): string =>
  setting('NEXT_PUBLIC_CURRENT_RELEASE')

/**
 * Trust service that keeps each ecosystem's trust list, without a trailing
 * slash. Empty when unset, and then Studio hides the ecosystem trust list.
 */
export const getTrustServiceUrl = (): string =>
  setting('NEXT_PUBLIC_TRUST_SERVICE_URL').replace(/\/+$/, '')
