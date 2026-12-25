/* eslint-disable camelcase */
import {
  CARD_DESIGN_PATH,
  CardArtwork,
  CardPattern,
  DEFAULT_PATTERN,
  fromCardUrl,
  isHexColor,
  toCardQuery,
} from './cardPattern'
import type { ITemplateAppearanceDisplay } from '@/app/oid4vc/interface/interface'

/**
 * Card designs an issuer can choose for a credential.
 *
 * A design is sent as the `background_color`, `text_color` and `background_image` of OpenID4VCI, so any wallet can show
 * it. A wallet that cannot load the image still has the colors.
 */
export interface CardDesign extends CardArtwork {
  id: string
  label: string
}

const design = (
  id: string,
  label: string,
  background: string,
  text: string,
  pattern: Partial<CardPattern>,
): CardDesign => ({
  id,
  label,
  background,
  text,
  pattern: { ...DEFAULT_PATTERN, ...pattern },
})

export const CARD_DESIGNS: CardDesign[] = [
  design('navy-lines', 'Navy, security lines', '#002F61', '#FFFFFF', {
    accent: '#FFD302',
  }),
  design('navy-shapes', 'Navy, soft shapes', '#002F61', '#FFFFFF', {
    kind: 'shapes',
    accent: '#FFD302',
  }),
  design('sky-lines', 'Light blue, security lines', '#D9EAF7', '#002F61', {}),
  design('pastel-lines', 'Pastel, security lines', '#DFECD0', '#212529', {
    accent: '#002F61',
    fade: '#FCD8CF',
  }),
  design('blue-waves', 'Blue, waves', '#1D4ED8', '#FFFFFF', { kind: 'waves' }),
  design('teal-waves', 'Teal, waves', '#0F5E5C', '#FFFFFF', { kind: 'waves' }),
  design('green-lines', 'Green, security lines', '#1B5E20', '#FFFFFF', {}),
  design('maroon-lines', 'Maroon, security lines', '#7A1428', '#FFFFFF', {
    accent: '#F2C46D',
  }),
  design('purple-shapes', 'Purple, soft shapes', '#4C1D95', '#FFFFFF', {
    kind: 'shapes',
  }),
  design('graphite-grid', 'Graphite, fine grid', '#1F2933', '#FFFFFF', {
    kind: 'grid',
  }),
  design('orange-waves', 'Burnt orange, waves', '#9A3412', '#FFFFFF', {
    kind: 'waves',
  }),
  design('cream-lines', 'Cream, security lines', '#FFF6DC', '#4A3500', {}),
  design('silver-grid', 'Silver, fine grid', '#E8ECF0', '#1F2933', {
    kind: 'grid',
  }),
]

/** The wallet uses its own design */
export const WALLET_DEFAULT = 'wallet-default'
/** The issuer chooses the colors and the pattern */
export const CUSTOM_DESIGN = 'custom'

export interface CardAppearanceForm {
  cardDesign: string
  cardBackground: string
  cardText: string
  cardPattern: CardPattern
  /** Image that Studio did not draw. It was set through the API and is kept as it is. */
  cardImage: string
}

export const emptyCardAppearance = (): CardAppearanceForm => ({
  cardDesign: WALLET_DEFAULT,
  cardBackground: '#002F61',
  cardText: '#FFFFFF',
  cardPattern: { ...DEFAULT_PATTERN, accent: '#FFD302' },
  cardImage: '',
})

export const getCardDesign = (id: string): CardDesign | undefined =>
  CARD_DESIGNS.find((item) => item.id === id)

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const part = Number.parseInt(hex.trim().slice(start, start + 2), 16) / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return [0.2126 * r, 0.7152 * g, 0.0722 * b].reduce((sum, part) => sum + part)
}

/** Contrast of WCAG 2, from 1 to 21 */
export const contrastRatio = (first: string, second: string): number => {
  const [low, high] = [luminance(first), luminance(second)].sort(
    (a, b) => a - b,
  )
  return (high + 0.05) / (low + 0.05)
}

export const MINIMUM_CONTRAST = 4.5

/** The lowest contrast of the text with any color of the background */
export const cardContrast = ({
  background,
  text,
  pattern,
}: CardArtwork): number =>
  Math.min(
    ...[background, pattern.fade]
      .filter(Boolean)
      .map((color) => contrastRatio(color, text)),
  )

/** What Studio draws for the form, or undefined when there is nothing to draw or a color is wrong */
export const getArtwork = (
  form: CardAppearanceForm,
): CardArtwork | undefined => {
  if (form.cardDesign !== CUSTOM_DESIGN) {
    return getCardDesign(form.cardDesign)
  }
  const { accent, fade } = form.cardPattern
  const colors = [form.cardBackground, form.cardText, accent, fade]
  const [background, text] = colors
  if (
    form.cardImage ||
    ![background, text].every(isHexColor) ||
    [accent, fade].some((color) => color.trim() && !isHexColor(color))
  ) {
    return undefined
  }
  return {
    background: background.trim(),
    text: text.trim(),
    pattern: {
      ...form.cardPattern,
      accent: accent.trim(),
      fade: fade.trim(),
    },
  }
}

/** @param origin where wallets can reach this Studio. They only load images over HTTPS. */
export const toCardDisplay = (
  form: CardAppearanceForm,
  origin: string,
): Pick<
  ITemplateAppearanceDisplay,
  'background_color' | 'text_color' | 'background_image'
> => {
  if (form.cardDesign === WALLET_DEFAULT) {
    return {}
  }
  const artwork = getArtwork(form)
  if (artwork) {
    const hasImage = artwork.pattern.kind !== 'none' || artwork.pattern.fade
    return {
      background_color: artwork.background,
      text_color: artwork.text,
      ...(hasImage && origin.startsWith('https://')
        ? {
            background_image: {
              uri: `${origin}${CARD_DESIGN_PATH}?${toCardQuery(artwork)}`,
            },
          }
        : {}),
    }
  }
  return {
    ...(form.cardBackground.trim()
      ? { background_color: form.cardBackground.trim() }
      : {}),
    ...(form.cardText.trim() ? { text_color: form.cardText.trim() } : {}),
    ...(form.cardImage ? { background_image: { uri: form.cardImage } } : {}),
  }
}

export const fromCardDisplay = (
  display?: ITemplateAppearanceDisplay,
): CardAppearanceForm => {
  const background = display?.background_color ?? ''
  const text = display?.text_color ?? ''
  const image = display?.background_image?.uri ?? ''
  if (!background && !text && !image) {
    return emptyCardAppearance()
  }

  const artwork = fromCardUrl(image)
  const isDesign = (item: CardDesign): boolean => {
    if (artwork) {
      return toCardQuery(item) === toCardQuery(artwork)
    }
    // Without HTTPS a design is saved without its image, so then only the colors are known
    return (
      !image &&
      item.background.toLowerCase() === background.toLowerCase() &&
      item.text.toLowerCase() === text.toLowerCase()
    )
  }
  return {
    cardDesign: CARD_DESIGNS.find(isDesign)?.id ?? CUSTOM_DESIGN,
    cardBackground: background || (artwork?.background ?? ''),
    cardText: text || (artwork?.text ?? ''),
    cardPattern: artwork?.pattern ?? { ...DEFAULT_PATTERN, kind: 'none' },
    cardImage: artwork ? '' : image,
  }
}

export const getCardErrors = (
  form: CardAppearanceForm,
): Record<string, string> => {
  const errors: Record<string, string> = {}
  if (form.cardDesign !== CUSTOM_DESIGN) {
    return errors
  }
  // With an image, the colors may be left out
  const isInvalid = (color: string): boolean => {
    if (!color.trim()) {
      return !form.cardImage
    }
    return !isHexColor(color)
  }
  if (isInvalid(form.cardBackground)) {
    errors.cardBackground = 'Enter a color like #002F61'
  }
  if (isInvalid(form.cardText)) {
    errors.cardText = 'Enter a color like #FFFFFF'
  }
  for (const key of ['accent', 'fade'] as const) {
    if (form.cardPattern[key].trim() && !isHexColor(form.cardPattern[key])) {
      errors[key] = 'Enter a color like #FFD302, or nothing'
    }
  }
  return errors
}
