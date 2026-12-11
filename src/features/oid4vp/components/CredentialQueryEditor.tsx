'use client'

import {
  ClaimPath,
  CredentialSelection,
  DCQL_FORMATS,
  claimOptionsOf,
  parseClaimLines,
  pathKey,
  selectionFromTemplate,
  selectionProblem,
} from '@/features/oid4vp/utils/dcql'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { DcqlFormat } from '@/features/oid4vp/types'
import { ITemplate } from '@/app/oid4vc/interface/interface'
import { Input } from '@/components/ui/input'
import { JSX } from 'react'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Trash2 } from 'lucide-react'

export const CUSTOM = 'custom'

export interface IssuanceTemplateOption {
  issuerName: string
  template: ITemplate
}

export interface CredentialForm {
  key: string
  source: string
  selection: CredentialSelection
  claimText: string
}

interface CredentialQueryEditorProps {
  form: CredentialForm
  index: number
  takenIds: string[]
  templates: IssuanceTemplateOption[]
  removable: boolean
  onChange: (form: CredentialForm) => void
  onRemove: () => void
}

const typeLabel = (format: DcqlFormat): string => {
  if (format === 'mso_mdoc') {
    return 'Doctype'
  }
  if (format === 'ldp_vc') {
    return 'Credential type IRI (optional)'
  }
  return format === 'dc+sd-jwt' ? 'Credential type (vct)' : 'Credential type'
}

const claimHint = (format: DcqlFormat): string => {
  if (format === 'mso_mdoc') {
    return 'One per line, as namespace:element, e.g. org.iso.18013.5.1:family_name'
  }
  return 'One per line; use dots for nested claims, e.g. address.city'
}

export default function CredentialQueryEditor({
  form,
  index,
  takenIds,
  templates,
  removable,
  onChange,
  onRemove,
}: CredentialQueryEditorProps): JSX.Element {
  const { selection } = form
  const source = templates.find(({ template }) => template.id === form.source)
  const options = source ? claimOptionsOf(source.template) : []
  const chosen = new Set(selection.claims.map(pathKey))
  const problem = selectionProblem(selection)

  const pickSource = (value: string): void => {
    const picked = templates.find(({ template }) => template.id === value)
    if (!picked) {
      onChange({ ...form, source: CUSTOM })
      return
    }
    onChange({
      ...form,
      source: value,
      selection: selectionFromTemplate(picked.template, takenIds),
    })
  }

  const toggleClaim = (path: ClaimPath, on: boolean): void => {
    const claims = on
      ? [...selection.claims, path]
      : selection.claims.filter((claim) => pathKey(claim) !== pathKey(path))
    onChange({ ...form, selection: { ...selection, claims } })
  }

  const setCustom = (
    patch: Partial<CredentialSelection>,
    text?: string,
  ): void => {
    const next = { ...selection, ...patch }
    const claimText = text ?? form.claimText
    onChange({
      ...form,
      claimText,
      selection: { ...next, claims: parseClaimLines(claimText, next.format) },
    })
  }

  return (
    <div className="space-y-4 rounded-md border p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">Credential {index + 1}</p>
        {removable && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-destructive"
            aria-label={`Remove credential ${index + 1}`}
            onClick={onRemove}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="space-y-2">
        <Label>Credential</Label>
        <Select value={form.source} onValueChange={pickSource}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Choose a credential" />
          </SelectTrigger>
          <SelectContent>
            {templates.map(({ issuerName, template }) => (
              <SelectItem key={template.id} value={template.id}>
                {template.name} · {issuerName} ({template.format})
              </SelectItem>
            ))}
            <SelectItem value={CUSTOM}>
              Another issuer&apos;s credential
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {source ? (
        <div className="space-y-2">
          <Label>Claims to request</Label>
          {options.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              This template defines no claims.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {options.map((option) => {
                const id = `${form.key}-${pathKey(option.path)}`
                return (
                  <label
                    key={id}
                    htmlFor={id}
                    className="flex cursor-pointer items-center gap-2 text-sm"
                  >
                    <Checkbox
                      id={id}
                      checked={chosen.has(pathKey(option.path))}
                      onCheckedChange={(on) =>
                        toggleClaim(option.path, on === true)
                      }
                    />
                    <span>{option.label}</span>
                    {option.label !== option.path[option.path.length - 1] && (
                      <span className="text-muted-foreground font-mono text-xs">
                        {option.path[option.path.length - 1]}
                      </span>
                    )}
                  </label>
                )
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Format</Label>
            <Select
              value={selection.format}
              onValueChange={(value) =>
                setCustom({ format: value as DcqlFormat })
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DCQL_FORMATS.map((format) => (
                  <SelectItem key={format.value} value={format.value}>
                    {format.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${form.key}-type`}>
              {typeLabel(selection.format)}
            </Label>
            <Input
              id={`${form.key}-type`}
              value={selection.type}
              onChange={(event) => setCustom({ type: event.target.value })}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor={`${form.key}-claims`}>Claims to request</Label>
            <Textarea
              id={`${form.key}-claims`}
              rows={4}
              className="font-mono text-xs"
              value={form.claimText}
              onChange={(event) => setCustom({}, event.target.value)}
            />
            <p className="text-muted-foreground text-xs">
              {claimHint(selection.format)}
            </p>
          </div>
        </div>
      )}

      {selection.format === 'ldp_vc' && (
        <p className="text-muted-foreground text-xs">
          Data Integrity credentials are matched on full type IRIs, so any
          credential with the requested claims matches unless a type IRI is
          given.
        </p>
      )}

      {form.source && problem && (
        <p className="text-destructive text-xs">{problem}</p>
      )}
    </div>
  )
}
