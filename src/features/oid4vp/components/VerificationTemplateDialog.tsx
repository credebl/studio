'use client'

import CredentialQueryEditor, {
  CUSTOM,
  CredentialForm,
  IssuanceTemplateOption,
} from './CredentialQueryEditor'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FormEvent, JSX, useEffect, useState } from 'react'
import {
  IVerificationTemplate,
  IVerificationTemplateJson,
  IVerificationTemplatePayload,
} from '@/features/oid4vp/types'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  claimLinesOf,
  selectionFromTemplate,
  selectionProblem,
  selectionsOf,
  templateJsonOf,
} from '@/features/oid4vp/utils/dcql'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import Loader from '@/components/Loader'
import { Plus } from 'lucide-react'
import { SignerOption } from '@/app/oid4vc/interface/interface'
import { Textarea } from '@/components/ui/textarea'

interface VerificationTemplateDialogProps {
  open: boolean
  template?: IVerificationTemplate
  issuanceTemplates: IssuanceTemplateOption[]
  busy: boolean
  error?: string
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: IVerificationTemplatePayload) => void
}

export const SIGNER_OPTIONS: { value: SignerOption; label: string }[] = [
  { value: 'DID', label: 'Organization DID' },
  { value: 'X509_P256', label: 'X.509 certificate (P-256)' },
  { value: 'X509_ED25519', label: 'X.509 certificate (Ed25519)' },
]

const replaceForm = (
  item: CredentialForm,
  key: string,
  next: CredentialForm,
): CredentialForm => {
  if (item.key === key) {
    return next
  }
  return item
}

let nextKey = 0
const newKey = (): string => {
  nextKey += 1
  return `credential-${nextKey}`
}

const newForm = (
  templates: IssuanceTemplateOption[],
  takenIds: string[],
): CredentialForm => {
  const first = templates[0]?.template
  if (first) {
    return {
      key: newKey(),
      source: first.id,
      selection: selectionFromTemplate(first, takenIds),
      claimText: '',
    }
  }
  return {
    key: newKey(),
    source: CUSTOM,
    selection: {
      id: takenIds.length ? `credential_${takenIds.length + 1}` : 'credential',
      format: 'dc+sd-jwt',
      type: '',
      claims: [],
    },
    claimText: '',
  }
}

const formsOf = (
  template: IVerificationTemplate,
  templates: IssuanceTemplateOption[],
): CredentialForm[] | null =>
  selectionsOf(template)?.map((selection) => {
    const match = templates.find(({ template: candidate }) => {
      const fromTemplate = selectionFromTemplate(candidate)
      return (
        fromTemplate.format === selection.format &&
        fromTemplate.type === selection.type
      )
    })
    return {
      key: newKey(),
      source: match?.template.id ?? CUSTOM,
      selection,
      claimText: claimLinesOf(selection.claims, selection.format),
    }
  }) ?? null

const parseTemplateJson = (
  text: string,
): IVerificationTemplateJson | string => {
  try {
    const parsed = JSON.parse(text) as IVerificationTemplateJson
    if (!Array.isArray(parsed?.dcql?.query?.credentials)) {
      return 'The JSON needs dcql.query.credentials'
    }
    return parsed
  } catch {
    return 'This is not valid JSON'
  }
}

export default function VerificationTemplateDialog({
  open,
  template,
  issuanceTemplates,
  busy,
  error,
  onOpenChange,
  onSubmit,
}: VerificationTemplateDialogProps): JSX.Element {
  const [name, setName] = useState('')
  const [signer, setSigner] = useState<SignerOption>('DID')
  const [forms, setForms] = useState<CredentialForm[]>([])
  const [jsonMode, setJsonMode] = useState(false)
  const [jsonText, setJsonText] = useState('')

  useEffect(() => {
    if (!open) {
      return
    }
    setName(template?.name ?? '')
    setSigner(template?.signerOption ?? 'DID')
    const existing = template ? formsOf(template, issuanceTemplates) : null
    setForms(existing ?? [newForm(issuanceTemplates, [])])
    setJsonMode(Boolean(template) && !existing)
    setJsonText(template ? JSON.stringify(template.templateJson, null, 2) : '')
  }, [open, template, issuanceTemplates])

  const idsExcept = (key: string): string[] =>
    forms.filter((form) => form.key !== key).map((form) => form.selection.id)

  const built = templateJsonOf(forms.map((form) => form.selection))
  const parsed = jsonMode ? parseTemplateJson(jsonText) : built
  const problem =
    typeof parsed === 'string'
      ? parsed
      : !jsonMode &&
        forms.map((form) => selectionProblem(form.selection)).find(Boolean)

  const showJson = (): void => {
    setJsonText(JSON.stringify(built, null, 2))
    setJsonMode(true)
  }

  const submit = (event: FormEvent): void => {
    event.preventDefault()
    if (!name.trim() || problem || typeof parsed === 'string') {
      return
    }
    onSubmit({ name: name.trim(), signerOption: signer, templateJson: parsed })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-[min(calc(100vw_-_2rem),48rem)]! overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {template
              ? 'Edit verification template'
              : 'New verification template'}
          </DialogTitle>
          <DialogDescription>
            Which credentials and claims a holder is asked to present. Studio
            writes it as a DCQL query.
          </DialogDescription>
        </DialogHeader>
        <form className="min-w-0 space-y-5" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="template-name">Name</Label>
              <Input
                id="template-name"
                value={name}
                placeholder="e.g. Employee check-in"
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Sign requests with</Label>
              <Select
                value={signer}
                onValueChange={(value) => setSigner(value as SignerOption)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SIGNER_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {jsonMode ? (
            <div className="space-y-2">
              <Label htmlFor="template-json">Template JSON</Label>
              <Textarea
                id="template-json"
                rows={16}
                className="field-sizing-fixed font-mono text-xs"
                value={jsonText}
                onChange={(event) => setJsonText(event.target.value)}
              />
              <p className="text-muted-foreground text-xs">
                A DCQL query under dcql.query, as described in OpenID4VP 1.0.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {forms.map((form, index) => (
                <CredentialQueryEditor
                  key={form.key}
                  form={form}
                  index={index}
                  takenIds={idsExcept(form.key)}
                  templates={issuanceTemplates}
                  removable={forms.length > 1}
                  onChange={(next) =>
                    setForms((previous) =>
                      previous.map((item) => replaceForm(item, form.key, next)),
                    )
                  }
                  onRemove={() =>
                    setForms((previous) =>
                      previous.filter((item) => item.key !== form.key),
                    )
                  }
                />
              ))}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() =>
                    setForms((previous) => [
                      ...previous,
                      newForm(
                        issuanceTemplates,
                        previous.map((form) => form.selection.id),
                      ),
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add credential
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={showJson}
                >
                  Edit as JSON
                </Button>
              </div>
            </div>
          )}

          {jsonMode && problem && (
            <p className="text-destructive text-sm">{problem}</p>
          )}
          {error && <p className="text-destructive text-sm">{error}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={busy || !name.trim() || Boolean(problem)}
            >
              {busy && <Loader size={14} />}
              {template ? 'Save' : 'Create template'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
