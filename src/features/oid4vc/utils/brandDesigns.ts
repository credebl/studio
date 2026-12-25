import { CardArtwork, CardPattern, DEFAULT_PATTERN } from './cardPattern'
import { MINIMUM_CONTRAST, contrastRatio } from './cardDesigns'
import { colorDistance, mixColors } from './colors'

export interface WebsiteLogo {
  uri: string
  /** Average color of a logo without a background of its own */
  color?: string
  /** Many wallets cannot show an SVG */
  isSvg?: boolean
}

/** What `/api/branding` finds on a website */
export interface WebsiteBranding {
  name: string
  logos: WebsiteLogo[]
  /** The most important color first */
  colors: string[]
}

export interface BrandDesign extends CardArtwork {
  label: string
}

const WHITE = '#ffffff'
const BLACK = '#000000'
const DARK_TEXT = '#1f2933'

/** The color, or a darker one when white text cannot be read on it */
const forWhiteText = (color: string): string => {
  let result = color
  for (let step = 0; step < 20; step += 1) {
    if (contrastRatio(result, WHITE) >= MINIMUM_CONTRAST) {
      break
    }
    result = mixColors(result, BLACK, 0.1)
  }
  return result
}

/** White or dark text, without changing the color when either can be read */
const withText = (color: string): Pick<CardArtwork, 'background' | 'text'> => {
  const isLight =
    contrastRatio(color, WHITE) < MINIMUM_CONTRAST &&
    contrastRatio(color, DARK_TEXT) >= MINIMUM_CONTRAST
  return isLight
    ? { background: color, text: DARK_TEXT }
    : { background: forWhiteText(color), text: WHITE }
}

/** Card designs in the colors of an issuer. All of them can be read and changed. */
export const createBrandDesigns = (colors: string[]): BrandDesign[] => {
  const [primary, secondary] = colors
  if (!primary) {
    return []
  }
  const deep = mixColors(forWhiteText(primary), BLACK, 0.45)
  const tint = mixColors(primary, WHITE, 0.88)
  const tintText = mixColors(forWhiteText(primary), BLACK, 0.4)
  const pattern = (change: Partial<CardPattern>): CardPattern => ({
    ...DEFAULT_PATTERN,
    ...change,
  })
  // A highlight in almost the same color as the card would not be seen
  const highlight = (background: string): string => {
    const isSeen = secondary && colorDistance(background, secondary) > 90
    return isSeen ? secondary : ''
  }

  const main = withText(primary)
  const designs: BrandDesign[] = [
    {
      label: 'Brand color, security lines',
      ...main,
      pattern: pattern({ accent: highlight(main.background) }),
    },
    {
      label: 'Brand color to dark, waves',
      background: forWhiteText(primary),
      text: WHITE,
      pattern: pattern({ kind: 'waves', fade: deep }),
    },
    {
      label: 'Light, security lines',
      background: tint,
      text: tintText,
      pattern: pattern({ accent: forWhiteText(primary) }),
    },
    {
      label: 'Dark, rays',
      background: deep,
      text: WHITE,
      pattern: pattern({ kind: 'rays', accent: highlight(deep) }),
    },
    {
      label: 'Brand color, soft shapes',
      ...main,
      pattern: pattern({ kind: 'shapes' }),
    },
  ]
  if (secondary) {
    designs.push(
      {
        label: 'Two brand colors, waves',
        background: forWhiteText(primary),
        text: WHITE,
        pattern: pattern({ kind: 'waves', fade: forWhiteText(secondary) }),
      },
      {
        label: 'Second brand color, security lines',
        ...withText(secondary),
        pattern: pattern({}),
      },
    )
  }
  designs.push({
    label: 'White, dots',
    background: WHITE,
    text: tintText,
    pattern: pattern({ kind: 'dots', density: 60 }),
  })
  return designs
}

/** Whether the logo has almost the same color as the card */
export const isLogoHidden = (logo: WebsiteLogo, background: string): boolean =>
  logo.color !== undefined && contrastRatio(logo.color, background) < 1.5
