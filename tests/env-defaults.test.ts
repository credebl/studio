import { afterEach, describe, expect, it, vi } from 'vitest'
import { secureAuthCookies } from '@/config/env'

describe('secureAuthCookies', () => {
  it('follows an https NEXTAUTH_URL', () => {
    expect(
      secureAuthCookies({ NEXTAUTH_URL: 'https://studio.example.com' }),
    ).toBe(true)
  })

  it('follows an http NEXTAUTH_URL', () => {
    expect(secureAuthCookies({ NEXTAUTH_URL: 'http://localhost:3000' })).toBe(
      false,
    )
  })

  it('lets NEXTAUTH_PROTOCOL override the URL', () => {
    expect(
      secureAuthCookies({
        NEXTAUTH_URL: 'https://studio.example.com',
        NEXTAUTH_PROTOCOL: 'http',
      }),
    ).toBe(false)
    expect(
      secureAuthCookies({
        NEXTAUTH_URL: 'http://localhost:3000',
        NEXTAUTH_PROTOCOL: 'https',
      }),
    ).toBe(true)
  })

  it('stays secure when nothing says otherwise', () => {
    expect(secureAuthCookies({})).toBe(true)
    expect(secureAuthCookies({ NEXTAUTH_URL: 'not a url' })).toBe(true)
  })
})

describe('defaults for optional settings', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('uses the public Polygon RPCs and /logos/ when unset', async () => {
    vi.stubEnv('NEXT_PUBLIC_POLYGON_TESTNET_URL', '')
    vi.stubEnv('NEXT_PUBLIC_POLYGON_MAINNET_URL', '')
    vi.stubEnv('NEXT_PUBLIC_LOGO_BASE_URL', '')
    vi.resetModules()
    const env = await import('@/config/env')

    expect(env.POLYGON_RPC_URLS).toEqual({
      testnet: 'https://rpc-amoy.polygon.technology/',
      mainnet: 'https://polygon-rpc.com/',
    })
    expect(env.LOGO_BASE_URL).toBe('/logos/')
  })

  it('keeps values that are set', async () => {
    vi.stubEnv('NEXT_PUBLIC_POLYGON_TESTNET_URL', 'https://rpc.test/')
    vi.stubEnv('NEXT_PUBLIC_LOGO_BASE_URL', 'https://cdn.test/logos/')
    vi.resetModules()
    const env = await import('@/config/env')

    expect(env.POLYGON_RPC_URLS.testnet).toBe('https://rpc.test/')
    expect(env.LOGO_BASE_URL).toBe('https://cdn.test/logos/')
  })
})
