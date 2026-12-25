// Prettier removes the parentheses that this rule asks for
/* eslint-disable no-mixed-operators */
import type {
  WebsiteBranding,
  WebsiteLogo,
} from '@/features/oid4vc/utils/brandDesigns'
import { colorDistance, toHex, toHsl } from '@/features/oid4vc/utils/colors'
import { fetchPublicFile } from '@/lib/server/public-fetch'
import sharp from 'sharp'

/** Finds the logo and the colors of an organization on its website */
const DEADLINE_MS = 12_000
const MAX_HTML = 2_000_000
const MAX_CSS = 600_000
const MAX_IMAGE = 2_000_000
const MAX_STYLESHEETS = 4
const MAX_LOGO_REQUESTS = 6
const MAX_LOGOS = 3
const MAX_COLORS = 4
const MAX_TAGS = 4000
const MIN_LOGO_SIZE = 64

type Attributes = Record<string, string>
interface Tag {
  name: string
  attributes: Attributes
}

const decodeEntities = (text: string): string =>
  text
    .replace(/&(?:quot|#34);/g, '"')
    .replace(/&(?:apos|#0?39|#x27);/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')

const MAX_TAG_LENGTH = 8000
const TAG_NAME = /^<(meta|link|img)[\s/>]/i
const ATTRIBUTE =
  /([\w:-]{1,40})\s{0,9}=\s{0,9}(?:"([^"]{0,4000})"|'([^']{0,4000})'|([^\s"'>]{1,4000}))/g

const parseAttributes = (text: string): Attributes => {
  const attributes: Attributes = {}
  for (const match of Array.from(text.matchAll(ATTRIBUTE))) {
    const [, key, double, single, bare] = match
    attributes[key.toLowerCase()] ??= decodeEntities(
      double ?? single ?? bare ?? '',
    ).trim()
  }
  return attributes
}

/** Where the tag ends. A `>` between quotes is part of a value. */
const findTagEnd = (html: string, start: number): number => {
  let quote = ''
  for (let index = start; index < html.length; index += 1) {
    const char = html[index]
    if (quote) {
      quote = char === quote ? '' : quote
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === '>') {
      return index
    }
  }
  return -1
}

/** Reads the page only once, because it can be made to keep a pattern busy */
const findTags = (html: string): Tag[] => {
  const tags: Tag[] = []
  let start = html.indexOf('<')
  while (start !== -1 && tags.length < MAX_TAGS) {
    const name = TAG_NAME.exec(html.slice(start, start + 8))?.[1]
    let next = start + 1
    if (name) {
      const end = findTagEnd(html, start)
      if (end === -1) {
        break
      }
      const text = html.slice(start + name.length + 1, end)
      tags.push({
        name: name.toLowerCase(),
        attributes: parseAttributes(text.slice(0, MAX_TAG_LENGTH)),
      })
      next = end + 1
    }
    start = html.indexOf('<', next)
  }
  return tags
}

/** The text of every `<name …>…</name>` */
const findBlocks = (html: string, name: string): string[] => {
  const lower = html.toLowerCase()
  const blocks: string[] = []
  let start = lower.indexOf(`<${name}`)
  while (start !== -1 && blocks.length < 200) {
    const open = lower.indexOf('>', start)
    const close = open === -1 ? -1 : lower.indexOf(`</${name}`, open)
    if (close === -1) {
      break
    }
    blocks.push(html.slice(open + 1, close))
    start = lower.indexOf(`<${name}`, close)
  }
  return blocks
}

const toUrl = (address: string, base: URL): string | undefined => {
  try {
    const url = new URL(address, base)
    return url.protocol === 'https:' ? url.href : undefined
  } catch {
    return undefined
  }
}

/** Logos in the data for search engines, which is the only place that says what the logo is */
const findStructuredLogos = (value: unknown, depth = 0): string[] => {
  if (depth > 6 || typeof value !== 'object' || value === null) {
    return []
  }
  if (Array.isArray(value)) {
    return value
      .slice(0, 50)
      .flatMap((item) => findStructuredLogos(item, depth + 1))
  }
  return Object.entries(value).flatMap(([key, item]) => {
    if (key !== 'logo') {
      return findStructuredLogos(item, depth + 1)
    }
    const logo = Array.isArray(item) ? item[0] : item
    const address =
      typeof logo === 'string' ? logo : (logo?.url ?? logo?.contentUrl)
    return typeof address === 'string' ? [address] : []
  })
}

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

const iconSize = ({ sizes }: Attributes): number =>
  Number.parseInt(sizes ?? '', 10) || 0

// Pages also have the logos of others
const OTHER_LOGOS =
  /avatar|partner|client|customer|sponsor|github|linkedin|instagram|facebook|twitter|youtube|whatsapp|telegram|discord|medium/g

export const findLogoAddresses = (html: string, base: URL): string[] => {
  const tags = findTags(html)
  const rels = (attributes: Attributes): string[] =>
    (attributes.rel ?? '').toLowerCase().split(/\s+/)
  const links = tags.filter(({ name }) => name === 'link')

  const structured = findBlocks(html, 'script')
    .filter((text) => text.includes('"logo"'))
    .flatMap((text) => findStructuredLogos(parseJson(text)))
  const isOwnLogo = ({ src, alt, class: style, id }: Attributes): boolean => {
    const text = [src, alt, style, id].join(' ').toLowerCase()
    const others = text.match(OTHER_LOGOS) ?? []
    return (
      /logo|brand/.test(text) &&
      others.every((other) => base.hostname.includes(other))
    )
  }
  const images = tags
    .filter(({ name, attributes }) => name === 'img' && isOwnLogo(attributes))
    .map(({ attributes }) => {
      const { src = '', 'data-src': lazySrc = '' } = attributes
      return src && !src.startsWith('data:') ? src : lazySrc
    })
    .slice(0, 3)
  const touchIcons = links
    .filter(({ attributes }) =>
      rels(attributes).some((rel) => rel.startsWith('apple-touch-icon')),
    )
    .sort((a, b) => iconSize(b.attributes) - iconSize(a.attributes))
    .slice(0, 1)
  const icons = links
    .filter(({ attributes }) => rels(attributes).includes('icon'))
    .sort((a, b) => iconSize(b.attributes) - iconSize(a.attributes))
    .slice(0, 2)

  const addresses = [
    ...structured.slice(0, 2),
    ...images,
    ...[...touchIcons, ...icons].map(({ attributes }) => attributes.href ?? ''),
  ]
    .filter(Boolean)
    .map((address) => toUrl(address, base))
    .filter((address) => address !== undefined)
  return Array.from(new Set(addresses))
}

const parseHue = (text: string): string | undefined => {
  const [h, s, l] = (text.match(/-?[\d.]{1,12}/g) ?? []).map(Number)
  if (![h, s, l].every(Number.isFinite) || s > 100 || l > 100) {
    return undefined
  }
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
  const channel = (n: number): number => {
    const k = (n + h / 30) % 12
    return 255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))
  }
  return toHex([channel(0), channel(8), channel(4)])
}

export const parseCssColor = (value: string): string | undefined => {
  const text = value.trim().toLowerCase()
  if (/^#[0-9a-f]{3,4}$/.test(text)) {
    return `#${Array.from(text.slice(1, 4))
      .map((digit) => digit + digit)
      .join('')}`
  }
  if (/^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/.test(text)) {
    return text.slice(0, 7)
  }
  if (/^rgba?\(/.test(text) && !text.includes('%') && !text.includes('var(')) {
    const parts = (text.match(/[\d.]{1,12}/g) ?? []).map(Number)
    const [r, g, b, alpha = 1] = parts
    return parts.length >= 3 && alpha >= 0.9 ? toHex([r, g, b]) : undefined
  }
  // Some themes leave out the function: `--primary: 222 47% 11%`
  if (
    /^hsla?\([^v]+\)$/.test(text) ||
    /^[\d.]{1,8}(?:deg)?[ ,]+[\d.]{1,8}%[ ,]+[\d.]{1,8}%$/.test(text)
  ) {
    return parseHue(text)
  }
  return undefined
}

// Colors that frameworks add to every website
const FRAMEWORK_COLORS = new Set(
  '#007bff #0d6efd #6610f2 #6f42c1 #d63384 #dc3545 #fd7e14 #ffc107 #28a745 #198754 #20c997 #17a2b8 #0dcaf0 #6c757d #cf2e2e #ff6900 #fcb900 #7bdcb5 #00d084 #8ed1fc #0693e3 #9b51e0 #f78da7 #abb8c3'.split(
    ' ',
  ),
)

class ColorVotes {
  private readonly votes = new Map<string, number>()

  add(color: string | undefined, weight: number): void {
    if (color) {
      this.votes.set(color, (this.votes.get(color) ?? 0) + weight)
    }
  }

  /** The colors that stand out, similar ones only once */
  top(): string[] {
    const chosen: string[] = []
    const isVivid = (color: string): boolean => {
      const [, saturation, lightness] = toHsl(color)
      return saturation > 0.2 && lightness > 0.08 && lightness < 0.92
    }
    const sorted = Array.from(this.votes)
      .sort(([, a], [, b]) => b - a)
      .map(([color]) => color)
    for (const color of sorted) {
      if (
        isVivid(color) &&
        chosen.every((other) => colorDistance(color, other) > 70)
      ) {
        chosen.push(color)
      }
      if (chosen.length === MAX_COLORS) {
        break
      }
    }
    return chosen
  }
}

const CSS_VARIABLE = /--([\w-]{1,80})\s{0,9}:\s{0,9}([^;{}]{1,80})/g
const CSS_COLOR =
  /(?<=[:,\s(])(?:#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([^()]{1,60}\))(?=[\s;,})!]|$)/gi

const voteForCss = (css: string, votes: ColorVotes): void => {
  for (const [, name, value] of Array.from(css.matchAll(CSS_VARIABLE))) {
    if (
      /primary|brand/i.test(name) &&
      !/foreground|text|contrast|-on-/i.test(name)
    ) {
      const color = parseCssColor(value)
      if (color && !FRAMEWORK_COLORS.has(color)) {
        votes.add(color, 25)
      }
    }
  }
  const counts = new Map<string, number>()
  for (const [text] of Array.from(css.matchAll(CSS_COLOR))) {
    const color = parseCssColor(text)
    if (color && !FRAMEWORK_COLORS.has(color)) {
      counts.set(color, (counts.get(color) ?? 0) + 1)
    }
  }
  counts.forEach((count, color) => votes.add(color, Math.min(count, 30)))
}

const isRaster = (body: Buffer): boolean =>
  body.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) ||
  body.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ||
  (body.subarray(0, 4).toString('latin1') === 'RIFF' &&
    body.subarray(8, 12).toString('latin1') === 'WEBP')

/** Reads an image and counts its colors. Only PNG, JPEG and WebP are drawn. */
export const readLogo = async (
  uri: string,
  body: Buffer,
  votes: ColorVotes,
): Promise<WebsiteLogo | undefined> => {
  if (!isRaster(body)) {
    // An SVG is never drawn here. Its colors are in the text.
    if (/<svg\b/i.test(body.subarray(0, 2000).toString('utf8'))) {
      const colors = body.toString('utf8').match(/#[0-9a-f]{3,8}\b/gi) ?? []
      new Set(colors.slice(0, 500)).forEach((color) =>
        votes.add(parseCssColor(color), 25),
      )
      return { uri, isSvg: true }
    }
    return undefined
  }

  const image = sharp(body, { limitInputPixels: 25_000_000 })
  const { width = 0, height = 0 } = await image.metadata()
  const { data, info } = await image
    .resize(64, 64, { fit: 'inside' })
    .toColorspace('srgb')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const sums = new Map<number, [number, number, number, number]>()
  const total: [number, number, number, number] = [0, 0, 0, 0]
  for (let index = 0; index < data.length; index += info.channels) {
    if (data[index + 3] < 128) {
      continue
    }
    const pixel = [data[index], data[index + 1], data[index + 2]]
    const key = pixel.reduce((sum, part) => sum * 8 + (part >> 5), 0)
    const sum = sums.get(key) ?? [0, 0, 0, 0]
    sums.set(key, sum)
    for (const target of [sum, total]) {
      pixel.forEach((part, channel) => {
        target[channel] += part
      })
      target[3] += 1
    }
  }
  const [, , , visible] = total
  if (!visible) {
    return undefined
  }
  const average = ([r, g, b, count]: [
    number,
    number,
    number,
    number,
  ]): string => toHex([r / count, g / count, b / count])
  sums.forEach((sum) => {
    // Edges between two colors are not colors of the logo
    if (sum[3] / visible > 0.04) {
      votes.add(average(sum), 20 + (60 * sum[3]) / visible)
    }
  })

  if (Math.max(width, height) < MIN_LOGO_SIZE) {
    return undefined
  }
  const isTransparent = visible / (info.width * info.height) < 0.98
  return { uri, ...(isTransparent ? { color: average(total) } : {}) }
}

const findName = (html: string, tags: Tag[]): string => {
  const siteName = tags.find(
    ({ attributes }) => attributes.property === 'og:site_name',
  )?.attributes.content
  return (siteName || decodeEntities(findBlocks(html, 'title')[0] ?? ''))
    .trim()
    .slice(0, 80)
}

export const getWebsiteBranding = async (
  website: string,
): Promise<WebsiteBranding> => {
  const signal = AbortSignal.timeout(DEADLINE_MS)
  const page = await fetchPublicFile(website, {
    accept: 'text/html,application/xhtml+xml',
    maxBytes: MAX_HTML,
    truncate: true,
    signal,
  })
  const html = page.body.toString('utf8')
  const tags = findTags(html)
  const votes = new ColorVotes()

  tags.forEach(({ name, attributes }) => {
    const isTheme = ['theme-color', 'msapplication-tilecolor'].includes(
      (attributes.name ?? '').toLowerCase(),
    )
    if (name === 'meta' && isTheme) {
      votes.add(parseCssColor(attributes.content ?? ''), 60)
    }
  })

  const stylesheets = tags
    .filter(
      ({ name, attributes }) =>
        name === 'link' &&
        (attributes.rel ?? '')
          .toLowerCase()
          .split(/\s+/)
          .includes('stylesheet'),
    )
    .map(({ attributes }) => toUrl(attributes.href ?? '', page.url))
    .filter((address) => address !== undefined)
    .filter((address) => !/fonts\.googleapis|font-?awesome/i.test(address))
    .slice(0, MAX_STYLESHEETS)

  // A file that cannot be loaded is left out. The others may be enough.
  const [styles, images] = await Promise.all([
    Promise.allSettled(
      stylesheets.map((address) =>
        fetchPublicFile(address, {
          accept: 'text/css',
          maxBytes: MAX_CSS,
          truncate: true,
          signal,
        }),
      ),
    ),
    Promise.allSettled(
      findLogoAddresses(html, page.url)
        .slice(0, MAX_LOGO_REQUESTS)
        .map(async (address) => ({
          address,
          file: await fetchPublicFile(address, {
            accept: 'image/png,image/jpeg,image/webp,image/svg+xml',
            maxBytes: MAX_IMAGE,
            signal,
          }),
        })),
    ),
  ])

  findBlocks(html, 'style')
    .slice(0, 20)
    .forEach((css) => voteForCss(css.slice(0, MAX_CSS), votes))
  styles.forEach((style) => {
    if (style.status === 'fulfilled') {
      voteForCss(style.value.body.toString('utf8'), votes)
    }
  })

  const logos: WebsiteLogo[] = []
  for (const image of images) {
    if (image.status === 'fulfilled') {
      const { address, file } = image.value
      // eslint-disable-next-line no-await-in-loop
      const logo = await readLogo(address, file.body, votes).catch(
        () => undefined,
      )
      if (logo) {
        logos.push(logo)
      }
    }
  }

  // Many wallets cannot show an SVG
  logos.sort((a, b) => Number(a.isSvg ?? false) - Number(b.isSvg ?? false))
  return {
    name: findName(html, tags),
    logos: logos.slice(0, MAX_LOGOS),
    colors: votes.top(),
  }
}
