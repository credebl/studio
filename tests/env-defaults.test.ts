import { describe, expect, it } from 'vitest'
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
