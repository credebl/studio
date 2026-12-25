'use client'

import {
  CardPattern,
  PATTERN_KINDS,
  PATTERN_SETTINGS,
  PatternKind,
  PatternSetting,
  hasAccent,
  isHexColor,
} from '@/features/oid4vc/utils/cardPattern'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import type { CardAppearanceForm } from '@/features/oid4vc/utils/cardDesigns'
import { Input } from '@/components/ui/input'
import type { JSX } from 'react'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'

interface CardPatternEditorProps {
  value: CardAppearanceForm
  getError: (key: string) => string | undefined
  onBlur: (key: string) => void
  onChange: (value: CardAppearanceForm) => void
}

const kindLabels: Record<PatternKind, string> = {
  none: 'No pattern',
  lines: 'Security lines',
  waves: 'Waves',
  rays: 'Rays',
  shapes: 'Soft shapes',
  grid: 'Fine grid',
  dots: 'Dots',
}

const settingLabels: Record<PatternSetting, string> = {
  density: 'Density',
  curve: 'Curve',
  strength: 'Strength',
  x: 'Position across',
  y: 'Position down',
}

const getSettingLabel = (
  kind: PatternKind,
  setting: PatternSetting,
): string => {
  const isSize = setting === 'curve' && ['shapes', 'dots'].includes(kind)
  return isSize ? 'Size' : settingLabels[setting]
}

const randomBetween = (low: number, high: number): number => {
  const step = Math.floor(Math.random() * (high - low + 1))
  return low + step
}

/** Another pattern in the same colors. The ranges leave out patterns that hide the text. */
const randomPattern = (pattern: CardPattern): CardPattern => {
  const kinds = PATTERN_KINDS.filter((kind) => kind !== 'none')
  return {
    ...pattern,
    kind: kinds[randomBetween(0, kinds.length - 1)],
    density: randomBetween(25, 85),
    curve: randomBetween(10, 80),
    strength: randomBetween(18, 38),
    x: randomBetween(0, 100),
    y: randomBetween(40, 100),
  }
}

export default function CardPatternEditor({
  value,
  getError,
  onBlur,
  onChange,
}: CardPatternEditorProps): JSX.Element {
  const { cardPattern: pattern } = value

  const setPattern = (change: Partial<CardPattern>): void =>
    onChange({ ...value, cardPattern: { ...pattern, ...change } })

  const colorFields = [
    {
      key: 'cardBackground',
      label: 'Card color',
      color: value.cardBackground,
      onColor: (cardBackground: string): void =>
        onChange({ ...value, cardBackground }),
    },
    {
      key: 'cardText',
      label: 'Text color',
      color: value.cardText,
      onColor: (cardText: string): void => onChange({ ...value, cardText }),
    },
    ...(value.cardImage
      ? []
      : [
          {
            key: 'fade',
            label: 'Fade to (optional)',
            color: pattern.fade,
            onColor: (fade: string): void => setPattern({ fade }),
          },
        ]),
    ...(!value.cardImage && hasAccent(pattern.kind)
      ? [
          {
            key: 'accent',
            label: 'Highlight (optional)',
            color: pattern.accent,
            onColor: (accent: string): void => setPattern({ accent }),
          },
        ]
      : []),
  ]

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {colorFields.map(({ key, label, color, onColor }) => (
          <div key={key} className="space-y-2">
            <Label htmlFor={`template-${key}`}>{label}</Label>
            <div className="flex gap-2">
              <input
                type="color"
                aria-label={`Pick a color: ${label}`}
                className="h-9 w-10 shrink-0 cursor-pointer rounded-md border"
                value={isHexColor(color) ? color.trim() : '#ffffff'}
                onChange={(event) => onColor(event.target.value)}
              />
              <Input
                id={`template-${key}`}
                value={color}
                placeholder="None"
                onChange={(event) => onColor(event.target.value)}
                onBlur={() => onBlur(key)}
              />
            </div>
            {getError(key) && (
              <p className="text-destructive text-xs">{getError(key)}</p>
            )}
          </div>
        ))}
      </div>

      {value.cardImage ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-muted-foreground text-xs">
            This template has its own image. Remove it to design a pattern.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onChange({ ...value, cardImage: '' })}
          >
            Remove image
          </Button>
        </div>
      ) : (
        <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="template-pattern">Pattern</Label>
            <Select
              value={pattern.kind}
              onValueChange={(kind) =>
                setPattern({ kind: kind as PatternKind })
              }
            >
              <SelectTrigger id="template-pattern" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PATTERN_KINDS.map((kind) => (
                  <SelectItem key={kind} value={kind}>
                    {kindLabels[kind]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {PATTERN_SETTINGS[pattern.kind].map((setting) => {
            const label = getSettingLabel(pattern.kind, setting)
            return (
              <div key={setting} className="space-y-3 pb-2">
                <div className="flex justify-between text-sm">
                  <span id={`template-pattern-${setting}`}>{label}</span>
                  <span className="text-muted-foreground">
                    {pattern[setting]}
                  </span>
                </div>
                <Slider
                  aria-labelledby={`template-pattern-${setting}`}
                  value={[pattern[setting]]}
                  onValueChange={([next]) => setPattern({ [setting]: next })}
                />
              </div>
            )
          })}
          <Button
            type="button"
            variant="outline"
            onClick={() => setPattern(randomPattern(pattern))}
          >
            Surprise me
          </Button>
        </div>
      )}
    </div>
  )
}
