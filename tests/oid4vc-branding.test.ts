import {
  MINIMUM_CONTRAST,
  cardContrast,
} from '@/features/oid4vc/utils/cardDesigns'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  assertPublicUrl,
  fetchPublicFile,
  isPublicAddress,
} from '@/lib/server/public-fetch'
import {
  createBrandDesigns,
  isLogoHidden,
} from '@/features/oid4vc/utils/brandDesigns'
import {
  findLogoAddresses,
  getWebsiteBranding,
  parseCssColor,
} from '@/lib/server/branding'
import { POST } from '@/app/api/branding/route'
import { getServerSession } from 'next-auth'
import { isValidArtwork } from '@/features/oid4vc/utils/cardPattern'
import sharp from 'sharp'

vi.mock('next-auth', () => ({ getServerSession: vi.fn() }))
vi.mock('@/utils/authOptions', () => ({ authOptions: {} }))
vi.mock('@/lib/server/public-fetch', { spy: true })

const page = new URL('https://www.example.com/en/')
const options = {
  accept: '*/*',
  maxBytes: 1000,
  signal: AbortSignal.timeout(5000),
}

describe('public addresses', () => {
  it.each(['8.8.8.8', '172.32.0.1', '2606:4700::1111'])(
    'allows %s',
    (address) => {
      expect(isPublicAddress(address)).toBe(true)
    },
  )

  it.each([
    '0.0.0.0',
    '10.1.2.3',
    '100.64.0.1',
    '127.0.0.1',
    '169.254.169.254',
    '172.16.0.1',
    '192.168.1.1',
    '224.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    '::ffff:127.0.0.1',
    '::ffff:8.8.8.8',
    '64:ff9b::a00:1',
    'fc00::1',
    'fe80::1',
    '2002:7f00:1::',
    '2001::1',
    '2001:db8::1',
    'localhost',
    '',
  ])('refuses %s', (address) => {
    expect(isPublicAddress(address)).toBe(false)
  })

  it.each([
    'http://example.com',
    'https://example.com:8443',
    'https://user:pass@example.com',
    'https://127.0.0.1',
    'https://2130706433',
    'https://0x7f.1',
    'https://[::1]',
    'https://[::ffff:7f00:1]',
    'file:///etc/passwd',
  ])('refuses the link %s', (link) => {
    expect(() => assertPublicUrl(new URL(link))).toThrow('Not a public address')
  })

  it('refuses a name with a private address', async () => {
    await expect(fetchPublicFile('https://localhost', options)).rejects.toThrow(
      'Not a public address',
    )
  })
})

describe('logo and colors of a website', () => {
  it('prefers the logo of the organization over those of others', () => {
    const html = `
      <script type="application/ld+json">{"@graph":[{"publisher":{"logo":{"url":"/ld.png"}}}]}</script>
      <img class="partner-logo" src="/partner.png"><img alt="GitHub logo" src="/gh.png">
      <img alt="Tom &amp; Co > logo" src="logo.png?a=1&amp;b=2"><img src="photo.png">
      <link rel="icon" href="http://example.com/insecure.png">
      <link rel="icon" sizes="32x32" href="/32.png"><link rel="apple-touch-icon" href="/touch.png">`
    expect(findLogoAddresses(html, page)).toEqual([
      'https://www.example.com/ld.png',
      'https://www.example.com/en/logo.png?a=1&b=2',
      'https://www.example.com/touch.png',
      'https://www.example.com/32.png',
    ])
  })

  it.each([
    ['#abc', '#aabbcc'],
    ['#AABBCCFF', '#aabbcc'],
    ['rgb(1, 2, 3)', '#010203'],
    ['rgba(1,2,3,.2)', undefined],
    ['hsl(120, 100%, 25%)', '#008000'],
    ['240 100% 50%', '#0000ff'],
    ['var(--x)', undefined],
    ['blue', undefined],
  ])('reads %s', (text, color) => {
    expect(parseCssColor(text)).toBe(color)
  })

  it('stays fast on a page that is made to be slow', () => {
    const start = Date.now()
    findLogoAddresses('<img '.repeat(400_000), page)
    findLogoAddresses(`${'<img '.repeat(200_000)}>`, page)
    findLogoAddresses('<img a=">">'.repeat(180_000), page)
    findLogoAddresses(`<img ${'a'.repeat(1_900_000)}>`, page)
    findLogoAddresses(`<img ${'a="'.repeat(600_000)}`, page)
    findLogoAddresses('<script '.repeat(250_000), page)
    expect(Date.now() - start).toBeLessThan(2000)
  })

  it('combines the page, stylesheet and logo', async () => {
    const logo = await sharp({
      create: { width: 200, height: 100, channels: 4, background: '#00000000' },
    })
      .composite([
        {
          input: {
            create: {
              width: 100,
              height: 100,
              channels: 4,
              background: '#c01030',
            },
          },
        },
      ])
      .png()
      .toBuffer()
    const files: Record<string, string | Buffer> = {
      'https://www.example.com/en/': `<title>Example &amp; Co</title><meta name="theme-color" content="#123a7c">
        <link rel="stylesheet" href="/a.css"><link rel="stylesheet" href="/missing.css">
        <img src="/logo.svg" alt="logo"><img src="/logo.png" alt="logo"><img src="/logo-broken.png">`,
      'https://www.example.com/a.css':
        ':root{--bs-danger:#dc3545;--brand:#0a8a4a}p{color:#333}',
      'https://www.example.com/logo.png': logo,
      'https://www.example.com/logo.svg': '<svg><path fill="#123a7c"/></svg>',
      'https://www.example.com/logo-broken.png': logo.subarray(0, 60),
    }
    vi.mocked(fetchPublicFile).mockImplementation((address) => {
      const body = files[String(address)]
      return body
        ? Promise.resolve({ url: new URL(address), body: Buffer.from(body) })
        : Promise.reject(new Error('Unexpected status 404'))
    })
    const branding = await getWebsiteBranding(page.href)
    vi.mocked(fetchPublicFile).mockReset()
    expect(branding.name).toBe('Example & Co')
    expect(branding.colors[0]).toBe('#123a7c')
    expect(branding.colors).toHaveLength(3)
    expect(branding.colors).toContain('#0a8a4a')
    expect(branding.logos).toEqual([
      { uri: 'https://www.example.com/logo.png', color: '#c01030' },
      { uri: 'https://www.example.com/logo.svg', isSvg: true },
    ])
  })
})

describe('suggested designs', () => {
  const steps = ['00', '33', '66', '99', 'cc', 'ff']
  const colors = steps.flatMap((r) =>
    steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)),
  )

  it('can be read and drawn in any color', () => {
    colors.forEach((color, index) => {
      const designs = createBrandDesigns([
        color,
        colors[(index * 7) % colors.length],
      ])
      expect(designs).toHaveLength(8)
      designs.forEach((design) => {
        expect(isValidArtwork(design)).toBe(true)
        expect(
          cardContrast(design),
          `${design.label} ${color}`,
        ).toBeGreaterThanOrEqual(MINIMUM_CONTRAST)
      })
    })
  })

  it('need a color', () => {
    expect(createBrandDesigns([])).toEqual([])
    expect(createBrandDesigns(['#123a7c'])).toHaveLength(6)
  })

  it('notice a logo in the color of the card', () => {
    expect(isLogoHidden({ uri: '', color: '#ffffff' }, '#fefefe')).toBe(true)
    expect(isLogoHidden({ uri: '', color: '#ffffff' }, '#002f61')).toBe(false)
    expect(isLogoHidden({ uri: '' }, '#ffffff')).toBe(false)
  })
})

describe('/api/branding', () => {
  const post = (body: unknown): Promise<Response> =>
    POST(
      new Request('https://studio.example.com/api/branding', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    )
  const html = { url: page, body: Buffer.from('<title>Example</title>') }

  beforeEach(() => {
    vi.mocked(getServerSession).mockResolvedValue({ sessionId: 'one' })
    vi.mocked(fetchPublicFile).mockResolvedValue(html)
  })
  afterEach(() => vi.mocked(fetchPublicFile).mockReset())

  it('needs a session', async () => {
    vi.mocked(getServerSession).mockResolvedValue(null)
    expect((await post({ url: 'example.com' })).status).toBe(401)
    expect(fetchPublicFile).not.toHaveBeenCalled()
  })

  it.each(['example.com', 'http://example.com/', ' https://example.com '])(
    'reads %s',
    async (url) => {
      const response = await post({ url })
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({
        name: 'Example',
        logos: [],
        colors: [],
      })
      expect(vi.mocked(fetchPublicFile).mock.calls[0][0]).toBe(
        'https://example.com/',
      )
    },
  )

  it.each([
    undefined,
    5,
    '',
    'localhost',
    '127.0.0.1',
    'https://10.0.0.1/',
    'ftp://example.com',
    'example.com:22',
  ])('refuses %s', async (url) => {
    expect((await post({ url })).status).toBe(400)
    expect(fetchPublicFile).not.toHaveBeenCalled()
  })

  it('does not tell why a website cannot be read', async () => {
    vi.mocked(fetchPublicFile).mockRejectedValue(
      new Error('connect ECONNREFUSED 10.0.0.5:443'),
    )
    const response = await post({ url: 'example.com' })
    expect(response.status).toBe(422)
    expect(await response.json()).toEqual({
      message: 'Studio could not read this website',
    })
  })

  it('reads one website at a time for a user', async () => {
    const first = post({ url: 'example.com' })
    const second = post({ url: 'example.com' })
    expect([(await first).status, (await second).status].sort()).toEqual([
      200, 429,
    ])
    expect((await post({ url: 'example.com' })).status).toBe(200)
  })
})
