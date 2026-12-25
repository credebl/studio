// Prettier removes the parentheses that this rule asks for
/* eslint-disable no-mixed-operators */
/**
 * Draws the background of a credential card from a few settings.
 *
 * Credential metadata can only link to an image, so the settings are in the link itself: `/api/card-design` draws them
 * again for the wallets, and nothing has to be stored.
 */
export const PATTERN_KINDS = [
  'none',
  'lines',
  'waves',
  'rays',
  'shapes',
  'grid',
  'dots',
] as const
export type PatternKind = (typeof PATTERN_KINDS)[number]

export interface CardPattern {
  kind: PatternKind
  /** The numbers are percentages, from 0 to 100 */
  density: number
  curve: number
  strength: number
  x: number
  y: number
  /** Color of the line that stands out. Empty for the color of the text. */
  accent: string
  /** Second color of the background, at the right. Empty for one color. */
  fade: string
}

export interface CardArtwork {
  background: string
  text: string
  pattern: CardPattern
}

export const DEFAULT_PATTERN: CardPattern = {
  kind: 'lines',
  density: 50,
  curve: 35,
  strength: 26,
  x: 84,
  y: 78,
  accent: '',
  fade: '',
}

export type PatternSetting = 'density' | 'curve' | 'strength' | 'x' | 'y'

/** The settings that change something, for each kind */
export const PATTERN_SETTINGS: Record<PatternKind, PatternSetting[]> = {
  none: [],
  lines: ['density', 'curve', 'strength', 'x', 'y'],
  waves: ['density', 'curve', 'strength', 'x', 'y'],
  rays: ['density', 'curve', 'strength', 'x', 'y'],
  shapes: ['density', 'curve', 'strength', 'x', 'y'],
  grid: ['density', 'strength'],
  dots: ['density', 'curve', 'strength'],
}

export const hasAccent = (kind: PatternKind): boolean =>
  ['lines', 'waves', 'rays', 'shapes'].includes(kind)

const HEX_COLOR = /^#[0-9a-f]{6}$/i
export const isHexColor = (color: string): boolean =>
  HEX_COLOR.test(color.trim())

// The shape of a credential card. Images are three times larger, for phone screens.
export const CARD_WIDTH = 380
export const CARD_HEIGHT = 220
export const CARD_SCALE = 3

const range = (count: number): number[] =>
  Array.from({ length: count }, (_, index) => index)

const toPath = (points: [number, number][]): string =>
  `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`

const stroke = (color: string, opacity: number, width: number): string =>
  `stroke="${color}" stroke-opacity="${Math.min(opacity, 1).toFixed(3)}" stroke-width="${width}"`

const ACCENT_STROKE = 0.6

const drawLines = ({ text, pattern }: CardArtwork): string => {
  const count = Math.round(pattern.density * 0.32 + 4)
  const centerX = (pattern.x / 100) * CARD_WIDTH
  const centerY = (pattern.y / 100) * CARD_HEIGHT
  const opacity = pattern.strength * 0.005
  const accentLine = Math.round(count * 0.3)

  return range(count)
    .map((line) => {
      const points = range(180).map((index): [number, number] => {
        const angle = (index / 180) * 2 * Math.PI
        const bend = pattern.curve * 0.2 * Math.sin(8 * angle + line * 0.32)
        const radius = 62 + (line * 180) / count + bend
        return [
          centerX + radius * Math.cos(angle),
          centerY + radius * 0.86 * Math.sin(angle),
        ]
      })
      const style =
        line === accentLine
          ? stroke(pattern.accent || text, ACCENT_STROKE, 1.3)
          : stroke(text, opacity, 0.9)
      return `<path d="${toPath(points)}Z" ${style}/>`
    })
    .join('')
}

const drawWaves = ({ text, pattern }: CardArtwork): string => {
  const count = Math.round(pattern.density * 0.2 + 2)
  const top = pattern.y * 2.2 - 52
  const accentLine = Math.round(count * 0.3)

  return range(count)
    .map((line) => {
      const points = range(97).map((index): [number, number] => {
        const x = index * 4
        const phase = (x - pattern.x * 3.8) / 58 + line * 0.22
        return [
          x,
          top + (line * 108) / count + pattern.curve * 0.46 * Math.sin(phase),
        ]
      })
      const opacity = pattern.strength * 0.005 * (0.8 + line / count)
      const style =
        pattern.accent && line === accentLine
          ? stroke(pattern.accent, ACCENT_STROKE, 1.3)
          : stroke(text, opacity, 1.1)
      return `<path d="${toPath(points)}" ${style}/>`
    })
    .join('')
}

const drawRays = ({ text, pattern }: CardArtwork): string => {
  const count = Math.round(pattern.density * 1.2 + 12)
  const centerX = (pattern.x / 100) * CARD_WIDTH
  const centerY = (pattern.y / 100) * CARD_HEIGHT

  return range(count)
    .map((ray) => {
      const angle = (ray / count) * 2 * Math.PI
      const points = range(24).map((step): [number, number] => {
        const distance = 14 + step * 20
        const turned = angle + (pattern.curve / 100) * (step / 12)
        return [
          centerX + distance * Math.cos(turned),
          centerY + distance * Math.sin(turned),
        ]
      })
      const style =
        pattern.accent && ray % 12 === 0
          ? stroke(pattern.accent, ACCENT_STROKE, 1.1)
          : stroke(text, pattern.strength * 0.005, 0.9)
      return `<path d="${toPath(points)}" ${style}/>`
    })
    .join('')
}

const drawShapes = ({ text, pattern }: CardArtwork): string => {
  const centerX = (pattern.x / 100) * CARD_WIDTH
  const centerY = (pattern.y / 100) * CARD_HEIGHT
  const size = 0.6 + pattern.curve / 87
  const opacity = Math.min(pattern.strength * 0.003, 1).toFixed(3)
  const circles = range(Math.round(pattern.density / 50 + 1)).map(
    (index) =>
      `<circle cx="${(centerX + 11 + index * 60).toFixed(1)}" cy="${(centerY + 38 + index * 20).toFixed(1)}" r="${((150 - index * 30) * size).toFixed(1)}" fill="${text}" fill-opacity="${opacity}"/>`,
  )
  const edge = pattern.accent
    ? `<rect width="${CARD_WIDTH}" height="4" fill="${pattern.accent}"/>`
    : ''
  return circles.join('') + edge
}

const drawGrid = ({ text, pattern }: CardArtwork): string => {
  const gap = 800 / Math.max(pattern.density, 10)
  const style = stroke(text, pattern.strength * 0.0025, 0.8)
  return range(Math.ceil((CARD_WIDTH + CARD_HEIGHT) / gap) + 1)
    .map((line) => {
      const x = (line * gap).toFixed(1)
      const start = (line * gap - CARD_HEIGHT).toFixed(1)
      return `<path d="M${start} ${CARD_HEIGHT}L${x} 0M${start} 0L${x} ${CARD_HEIGHT}" ${style}/>`
    })
    .join('')
}

const drawDots = ({ text, pattern }: CardArtwork): string => {
  const gap = 900 / Math.max(pattern.density, 10)
  const radius = Math.min(0.6 + pattern.curve * 0.04, gap * 0.45)
  const middle = (gap / 2).toFixed(1)
  return `<pattern id="dots" width="${gap.toFixed(1)}" height="${gap.toFixed(1)}" patternUnits="userSpaceOnUse">
<circle cx="${middle}" cy="${middle}" r="${radius.toFixed(1)}" fill="${text}" fill-opacity="${Math.min(pattern.strength * 0.006, 1).toFixed(3)}"/></pattern>
<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#dots)"/>`
}

const drawPattern = (artwork: CardArtwork): string => {
  switch (artwork.pattern.kind) {
    case 'lines':
      return drawLines(artwork)
    case 'waves':
      return drawWaves(artwork)
    case 'rays':
      return drawRays(artwork)
    case 'shapes':
      return drawShapes(artwork)
    case 'grid':
      return drawGrid(artwork)
    case 'dots':
      return drawDots(artwork)
    default:
      return ''
  }
}

const isPercentage = (value: number): boolean =>
  Number.isInteger(value) && value >= 0 && value <= 100

/** Everything that is drawn has to pass this, because links to designs can be written by anyone */
export const isValidArtwork = ({
  background,
  text,
  pattern,
}: CardArtwork): boolean =>
  [background, text].every((color) => HEX_COLOR.test(color)) &&
  [pattern.accent, pattern.fade].every(
    (color) => color === '' || HEX_COLOR.test(color),
  ) &&
  PATTERN_KINDS.includes(pattern.kind) &&
  [
    pattern.density,
    pattern.curve,
    pattern.strength,
    pattern.x,
    pattern.y,
  ].every(isPercentage)

export const renderCardSvg = (artwork: CardArtwork): string => {
  if (!isValidArtwork(artwork)) {
    throw new Error('Invalid card design')
  }
  const { background, pattern } = artwork
  const fade = pattern.fade
    ? `<linearGradient id="fade" x2="1" y2=".25"><stop stop-color="${background}"/><stop offset="1" stop-color="${pattern.fade}"/></linearGradient>`
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH * CARD_SCALE}" height="${CARD_HEIGHT * CARD_SCALE}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" fill="none">${fade}<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${fade ? 'url(#fade)' : background}"/>${drawPattern(artwork)}</svg>`
}

/** For the previews in Studio */
export const toCssImage = (artwork: CardArtwork): string =>
  `url("data:image/svg+xml,${encodeURIComponent(renderCardSvg(artwork))}")`

export const CARD_DESIGN_PATH = '/api/card-design'

// Issued credentials keep their link. Raise the version when the same settings would look different, and keep drawing the
// former one.
const VERSION = '1'

export const toCardQuery = ({
  background,
  text,
  pattern,
}: CardArtwork): string =>
  new URLSearchParams({
    v: VERSION,
    kind: pattern.kind,
    density: String(pattern.density),
    curve: String(pattern.curve),
    strength: String(pattern.strength),
    x: String(pattern.x),
    y: String(pattern.y),
    bg: background.slice(1).toLowerCase(),
    text: text.slice(1).toLowerCase(),
    ...(pattern.accent
      ? { accent: pattern.accent.slice(1).toLowerCase() }
      : {}),
    ...(pattern.fade ? { fade: pattern.fade.slice(1).toLowerCase() } : {}),
  }).toString()

const toNumber = (value: string | null): number => {
  const isNumber = value && /^\d{1,3}$/.test(value)
  return isNumber ? Number(value) : Number.NaN
}

export const fromCardQuery = (
  params: URLSearchParams,
): CardArtwork | undefined => {
  const color = (name: string): string => {
    const value = params.get(name)
    return value === null ? '' : `#${value}`
  }
  const artwork: CardArtwork = {
    background: color('bg'),
    text: color('text'),
    pattern: {
      kind: params.get('kind') as PatternKind,
      density: toNumber(params.get('density')),
      curve: toNumber(params.get('curve')),
      strength: toNumber(params.get('strength')),
      x: toNumber(params.get('x')),
      y: toNumber(params.get('y')),
      accent: color('accent'),
      fade: color('fade'),
    },
  }
  return params.get('v') === VERSION && isValidArtwork(artwork)
    ? artwork
    : undefined
}

/** The settings in a link of this or another Studio, or undefined for any other image */
export const fromCardUrl = (uri: string): CardArtwork | undefined => {
  try {
    const { pathname, searchParams } = new URL(uri)
    return pathname === CARD_DESIGN_PATH
      ? fromCardQuery(searchParams)
      : undefined
  } catch {
    return undefined
  }
}
