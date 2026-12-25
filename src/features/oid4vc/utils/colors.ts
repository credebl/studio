/* eslint-disable no-mixed-operators */
type Channels = [number, number, number]

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value))

/** @param channels from 0 to 255 */
export const toHex = (channels: number[]): string =>
  `#${channels
    .map((part) =>
      Math.round(clamp(part, 0, 255))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`

export const toRgb = (hex: string): Channels =>
  [1, 3, 5].map((start) =>
    Number.parseInt(hex.slice(start, start + 2), 16),
  ) as Channels

/** Hue, saturation and lightness, from 0 to 1 */
export const toHsl = (hex: string): Channels => {
  const [r, g, b] = toRgb(hex).map((part) => part / 255)
  const high = Math.max(r, g, b)
  const low = Math.min(r, g, b)
  const range = high - low
  const lightness = (high + low) / 2
  if (range === 0) {
    return [0, 0, lightness]
  }
  const saturation = range / (1 - Math.abs(2 * lightness - 1))
  let hue = (r - g) / range + 4
  if (high === r) {
    hue = (g - b) / range + 6
  } else if (high === g) {
    hue = (b - r) / range + 2
  }
  return [(hue / 6) % 1, saturation, lightness]
}

/** @param share how much of the second color, from 0 to 1 */
export const mixColors = (
  first: string,
  second: string,
  share: number,
): string => {
  const other = toRgb(second)
  return toHex(
    toRgb(first).map((part, index) => part + (other[index] - part) * share),
  )
}

export const colorDistance = (first: string, second: string): number => {
  const other = toRgb(second)
  return Math.hypot(...toRgb(first).map((part, index) => part - other[index]))
}
