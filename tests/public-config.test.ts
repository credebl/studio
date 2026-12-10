import {
  PUBLIC_CONFIG_ELEMENT_ID,
  PUBLIC_CONFIG_KEYS,
  cleanValue,
  getBaseUrl,
  getLogoBaseUrl,
  getMode,
  getPolygonRpcUrls,
  getPublicConfig,
  isAppLauncherEnabled,
  pickPublicConfig,
  readServerPublicConfig,
  resetPublicConfigCache,
  serializePublicConfig,
} from '@/config/publicConfig'
import { afterEach, describe, expect, it, vi } from 'vitest'

const SERVER_ONLY = {
  NEXTAUTH_SECRET: 'session-secret',
  CRYPTO_PRIVATE_KEY: 'crypto-key',
  STUDIO_KNOWN_AGENTS: '[]',
  DATABASE_URL: 'postgres://user:pass@db/studio',
  NEXT_PUBLIC_NOT_ALLOWLISTED: 'nope',
}

/** Pretend to be the browser, with `json` as the page's config element. */
const stubPage = (json: string | null): void => {
  vi.stubGlobal('window', {})
  vi.stubGlobal('document', {
    getElementById: (id: string) => {
      if (id !== PUBLIC_CONFIG_ELEMENT_ID || json === null) {
        return null
      }
      return { textContent: json }
    },
  })
}

afterEach(() => {
  vi.unstubAllEnvs()
  resetPublicConfigCache()
})

describe('pickPublicConfig', () => {
  it('keeps only allowlisted keys', () => {
    const picked = pickPublicConfig({
      ...SERVER_ONLY,
      NEXT_PUBLIC_BASE_URL: 'https://api.example.com',
    })
    expect(picked).toEqual({ NEXT_PUBLIC_BASE_URL: 'https://api.example.com' })
  })

  it('drops empty and non-string values and trims the rest', () => {
    expect(
      pickPublicConfig({
        NEXT_PUBLIC_MODE: '  ',
        NEXT_PUBLIC_APP_NAME: 42,
        NEXT_PUBLIC_APP_TITLE: '  Studio  ',
      }),
    ).toEqual({ NEXT_PUBLIC_APP_TITLE: 'Studio' })
  })

  it('accepts nothing from a non-object', () => {
    expect(pickPublicConfig(null)).toEqual({})
    expect(pickPublicConfig('NEXT_PUBLIC_MODE')).toEqual({})
  })

  it('has no server-only key on its allowlist', () => {
    expect(PUBLIC_CONFIG_KEYS).toHaveLength(12)
    for (const key of PUBLIC_CONFIG_KEYS) {
      expect(key.startsWith('NEXT_PUBLIC_')).toBe(true)
    }
  })

  it('drops surrounding quotes left by env files', () => {
    expect(
      pickPublicConfig({
        NEXT_PUBLIC_BASE_URL: '"https://api.example.com"',
        NEXT_PUBLIC_FOOTER_TEXT: "'© CREDEBL'",
        NEXT_PUBLIC_MODE: '""',
      }),
    ).toEqual({
      NEXT_PUBLIC_BASE_URL: 'https://api.example.com',
      NEXT_PUBLIC_FOOTER_TEXT: '© CREDEBL',
    })
  })
})

describe('cleanValue', () => {
  it('keeps quotes that are not a matching surrounding pair', () => {
    expect(cleanValue('"open')).toBe('"open')
    expect(cleanValue('"mixed\'')).toBe('"mixed\'')
    expect(cleanValue('say "hi"')).toBe('say "hi"')
    expect(cleanValue('  "padded"  ')).toBe('padded')
  })
})

describe('readServerPublicConfig', () => {
  it('prefers the run-time environment over build-time values', () => {
    const config = readServerPublicConfig(
      { NEXT_PUBLIC_BASE_URL: 'https://runtime.example.com' },
      {
        NEXT_PUBLIC_BASE_URL: 'https://build.example.com',
        NEXT_PUBLIC_MODE: 'QA',
      },
    )
    expect(config).toEqual({
      NEXT_PUBLIC_BASE_URL: 'https://runtime.example.com',
      NEXT_PUBLIC_MODE: 'QA',
    })
  })

  it('never includes server-only settings', () => {
    const config = readServerPublicConfig(
      { ...SERVER_ONLY, NEXT_PUBLIC_MODE: 'DEV' },
      {},
    )
    expect(config).toEqual({ NEXT_PUBLIC_MODE: 'DEV' })
  })

  it('cleans quoted values from the environment', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_URL', '"https://quoted.example.com/"')
    expect(getBaseUrl()).toBe('https://quoted.example.com')
  })

  it('reads process.env at call time', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_URL', 'https://first.example.com/')
    expect(getBaseUrl()).toBe('https://first.example.com')
    vi.stubEnv('NEXT_PUBLIC_BASE_URL', 'https://second.example.com')
    expect(getBaseUrl()).toBe('https://second.example.com')
  })
})

describe('serializePublicConfig', () => {
  it('writes no server-only setting into the page', () => {
    const html = serializePublicConfig({
      ...(SERVER_ONLY as object),
      NEXT_PUBLIC_MODE: 'PROD',
    })
    for (const [key, value] of Object.entries(SERVER_ONLY)) {
      expect(html).not.toContain(key)
      expect(html).not.toContain(value)
    }
    expect(JSON.parse(html)).toEqual({ NEXT_PUBLIC_MODE: 'PROD' })
  })

  it('cannot close the script element', () => {
    const html = serializePublicConfig({
      NEXT_PUBLIC_FOOTER_TEXT: '</script><script>alert(1)</script>&\u2028end',
    })
    expect(html).not.toMatch(/[<>&\u2028\u2029]/)
    expect(JSON.parse(html)).toEqual({
      NEXT_PUBLIC_FOOTER_TEXT: '</script><script>alert(1)</script>&\u2028end',
    })
  })
})

describe('in the browser', () => {
  it('reads the config the layout rendered', () => {
    stubPage(
      serializePublicConfig({
        NEXT_PUBLIC_BASE_URL: 'https://qa.example.com',
        NEXT_PUBLIC_MODE: 'prod',
        NEXT_PUBLIC_ENABLE_APP_LAUNCHER: 'TRUE',
      }),
    )
    expect(getBaseUrl()).toBe('https://qa.example.com')
    expect(getMode()).toBe('PROD')
    expect(isAppLauncherEnabled()).toBe(true)
  })

  it('ignores keys in the page that are not allowlisted', () => {
    stubPage(JSON.stringify({ ...SERVER_ONLY, NEXT_PUBLIC_MODE: 'DEV' }))
    expect(getPublicConfig()).toEqual({ NEXT_PUBLIC_MODE: 'DEV' })
  })

  it('does not read process.env for page settings', () => {
    vi.stubEnv('NEXT_PUBLIC_MODE', 'FROM_ENV')
    stubPage(JSON.stringify({ NEXT_PUBLIC_MODE: 'FROM_PAGE' }))
    expect(getMode()).toBe('FROM_PAGE')
  })

  it('falls back to defaults without a config element', () => {
    stubPage(null)
    expect(getLogoBaseUrl()).toBe('/logos/')
    expect(getPolygonRpcUrls()).toEqual({
      testnet: 'https://rpc-amoy.polygon.technology/',
      mainnet: 'https://polygon-rpc.com/',
    })
    expect(isAppLauncherEnabled()).toBe(false)
  })

  it('survives a malformed config element', () => {
    stubPage('{not json')
    expect(getLogoBaseUrl()).toBe('/logos/')
  })

  it('picks up the config once the element appears', () => {
    stubPage(null)
    expect(getMode()).toBe('')
    stubPage(JSON.stringify({ NEXT_PUBLIC_MODE: 'QA' }))
    expect(getMode()).toBe('QA')
  })
})

describe('defaults on the server', () => {
  it('uses the public Polygon RPCs and /logos/ when unset', () => {
    vi.stubEnv('NEXT_PUBLIC_POLYGON_TESTNET_URL', '')
    vi.stubEnv('NEXT_PUBLIC_POLYGON_MAINNET_URL', '')
    vi.stubEnv('NEXT_PUBLIC_LOGO_BASE_URL', '')
    expect(getPolygonRpcUrls()).toEqual({
      testnet: 'https://rpc-amoy.polygon.technology/',
      mainnet: 'https://polygon-rpc.com/',
    })
    expect(getLogoBaseUrl()).toBe('/logos/')
  })

  it('keeps values that are set', () => {
    vi.stubEnv('NEXT_PUBLIC_POLYGON_TESTNET_URL', 'https://rpc.test/')
    vi.stubEnv('NEXT_PUBLIC_LOGO_BASE_URL', 'https://cdn.test/logos/')
    expect(getPolygonRpcUrls().testnet).toBe('https://rpc.test/')
    expect(getLogoBaseUrl()).toBe('https://cdn.test/logos/')
  })
})
