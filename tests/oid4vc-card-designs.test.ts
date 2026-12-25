/* eslint-disable camelcase */
import {
  CARD_DESIGNS,
  CUSTOM_DESIGN,
  CardAppearanceForm,
  MINIMUM_CONTRAST,
  WALLET_DEFAULT,
  cardContrast,
  emptyCardAppearance,
  fromCardDisplay,
  getCardErrors,
  toCardDisplay,
} from '@/features/oid4vc/utils/cardDesigns'
import {
  DEFAULT_PATTERN,
  PATTERN_KINDS,
  fromCardUrl,
  renderCardSvg,
  toCardQuery,
} from '@/features/oid4vc/utils/cardPattern'
import {
  buildTemplatePayload,
  emptyTemplateFormState,
  getTemplateErrors,
  templateToFormState,
} from '@/features/oid4vc/utils/lifecycle'
import { describe, expect, it } from 'vitest'
import { GET } from '@/app/api/card-design/route'

const origin = 'https://studio.example.com'
const link = `${origin}/api/card-design`
const custom: CardAppearanceForm = {
  cardDesign: CUSTOM_DESIGN,
  cardBackground: '#102030',
  cardText: '#fefefe',
  cardPattern: {
    kind: 'rays',
    density: 61,
    curve: 12,
    strength: 33,
    x: 0,
    y: 100,
    accent: '#ffd302',
    fade: '#304050',
  },
  cardImage: '',
}
const query = toCardQuery(CARD_DESIGNS[0])

describe('card designs', () => {
  it.each(CARD_DESIGNS)('$id is readable', (design) => {
    expect(cardContrast(design)).toBeGreaterThan(MINIMUM_CONTRAST)
  })

  it.each(CARD_DESIGNS)('$id is selected again when editing', ({ id }) => {
    const form = { ...emptyCardAppearance(), cardDesign: id }
    const display = toCardDisplay(form, origin)
    expect(display.background_image?.uri.startsWith(`${link}?`)).toBe(true)
    expect(fromCardDisplay({ name: 'Card', ...display }).cardDesign).toBe(id)
  })

  it('sends no colors for the default of the wallet', () => {
    expect(toCardDisplay(emptyCardAppearance(), origin)).toEqual({})
    expect(fromCardDisplay({ name: 'Card' }).cardDesign).toBe(WALLET_DEFAULT)
  })

  it('sends only the colors when wallets cannot load the image', () => {
    const form = { ...emptyCardAppearance(), cardDesign: 'green-lines' }
    const display = toCardDisplay(form, 'http://localhost:3000')
    expect(display).toEqual({
      background_color: '#1B5E20',
      text_color: '#FFFFFF',
    })
    const edited = fromCardDisplay({ name: 'Card', ...display })
    expect(edited.cardDesign).toBe('green-lines')
  })
})

describe('custom card designs', () => {
  it.each(PATTERN_KINDS)('keep all settings of %s when editing', (kind) => {
    const cardPattern = { ...custom.cardPattern, kind }
    const form = { ...custom, cardPattern }
    const display = toCardDisplay(form, origin)
    expect(fromCardDisplay({ name: 'Card', ...display })).toEqual(form)
  })

  it('need no image for a single color', () => {
    const cardPattern = { ...DEFAULT_PATTERN, kind: 'none' as const }
    const form = { ...custom, cardPattern }
    expect(toCardDisplay(form, origin)).toEqual({
      background_color: '#102030',
      text_color: '#fefefe',
    })
  })

  it('keep colors and an image that were set through the API', () => {
    const display = {
      background_color: '#102030',
      text_color: '#fefefe',
      background_image: { uri: 'https://example.com/card.png' },
    }
    const form = fromCardDisplay({ name: 'Card', ...display })
    expect(form.cardDesign).toBe(CUSTOM_DESIGN)
    expect(toCardDisplay(form, origin)).toEqual(display)

    const imageOnly = { background_image: display.background_image }
    const imageForm = fromCardDisplay({ name: 'Card', ...imageOnly })
    expect(toCardDisplay(imageForm, origin)).toEqual(imageOnly)
    expect(getCardErrors(imageForm)).toEqual({})
  })

  it('have their colors checked', () => {
    expect(getCardErrors(custom)).toEqual({})
    const wrong = {
      ...custom,
      cardBackground: 'blue-ish',
      cardText: '',
      cardPattern: { ...custom.cardPattern, accent: 'gold', fade: '' },
    }
    expect(Object.keys(getCardErrors(wrong))).toEqual([
      'cardBackground',
      'cardText',
      'accent',
    ])
    expect(getCardErrors({ ...wrong, cardDesign: 'navy-lines' })).toEqual({})
  })
})

describe('image of a card design', () => {
  const load = (search: string): Promise<Response> =>
    GET(new Request(`${link}?${search}`))

  it.each(PATTERN_KINDS)(
    'draws %s at its smallest and largest',
    async (kind) => {
      for (const value of [0, 100]) {
        const pattern = {
          ...DEFAULT_PATTERN,
          kind,
          density: value,
          curve: value,
          strength: value,
          x: value,
          y: value,
        }
        const artwork = { background: '#002F61', text: '#FFFFFF', pattern }
        expect(renderCardSvg(artwork)).not.toMatch(/NaN|undefined|Infinity/)
        const response = await load(toCardQuery(artwork))
        expect(response.status).toBe(200)
        expect(response.headers.get('content-type')).toBe('image/png')
        const image = Buffer.from(await response.arrayBuffer())
        expect(image.subarray(1, 4).toString()).toBe('PNG')
        expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([
          1140, 660,
        ])
      }
    },
  )

  it.each([
    ['no settings', ''],
    ['an unknown version', query.replace('v=1', 'v=2')],
    ['an unknown pattern', query.replace('kind=lines', 'kind=toString')],
    ['a number out of range', query.replace('density=50', 'density=101')],
    ['a missing number', query.replace('&curve=35', '')],
    ['markup in a color', `${query}&fade=${encodeURIComponent('"/><image/>')}`],
  ])('refuses %s', async (_name, search) => {
    expect((await load(search)).status).toBe(400)
  })

  it('is only recognized at its own path', () => {
    expect(fromCardUrl(`${link}?${query}`)).toBeDefined()
    expect(fromCardUrl(`${origin}/other?${query}`)).toBeUndefined()
    expect(fromCardUrl('not a link')).toBeUndefined()
  })
})

describe('card designs in a template', () => {
  it('are part of the payload and the form', () => {
    const state = { ...emptyTemplateFormState(), name: 'Diploma', card: custom }
    const { appearance } = buildTemplatePayload(state, origin)
    expect(appearance?.display[0]).toMatchObject({
      name: 'Diploma',
      background_color: '#102030',
      text_color: '#fefefe',
    })
    const form = templateToFormState({
      id: 'id',
      name: 'Diploma',
      format: 'dc+sd-jwt',
      appearance,
    })
    expect(form.card).toEqual(custom)
  })

  it('report wrong custom colors', () => {
    const card = { ...custom, cardText: 'x' }
    const state = { ...emptyTemplateFormState(), card }
    expect(getTemplateErrors(state).cardText).toBeDefined()
  })
})
