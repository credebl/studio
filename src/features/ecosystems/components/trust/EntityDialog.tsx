'use client'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FormEvent, ReactElement, useEffect, useState } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  TRUSTED_ENTITY_ROLES,
  TrustedEntity,
  TrustedEntityInput,
  TrustedEntityRole,
  TrustedEntityStatus,
} from '@/app/api/trustService'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export interface OrganizationOption {
  id: string
  name: string
}

interface EntityDialogProps {
  open: boolean
  /** The entity to edit; absent to add one. */
  entity?: TrustedEntity
  organizations: OrganizationOption[]
  /** Organizations that already have an entity, so they are not offered again. */
  linkedOrgIds: string[]
  onOpenChange: (open: boolean) => void
  onSubmit: (input: TrustedEntityInput) => Promise<void>
}

const EXTERNAL = 'external'
const CODE_PATTERN = /^[A-Z0-9_-]{1,50}$/

const suggestCode = (name: string): string =>
  name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)

const isUrl = (value: string): boolean => {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

export function EntityDialog({
  open,
  entity,
  organizations,
  linkedOrgIds,
  onOpenChange,
  onSubmit,
}: EntityDialogProps): ReactElement {
  const editing = Boolean(entity)
  const [source, setSource] = useState<string>(EXTERNAL)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [codeEdited, setCodeEdited] = useState(false)
  const [roles, setRoles] = useState<TrustedEntityRole[]>(['issuer'])
  const [serviceEndpoint, setServiceEndpoint] = useState('')
  const [status, setStatus] = useState<TrustedEntityStatus>('active')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    setSource(entity?.orgId && !entity.isExternal ? entity.orgId : EXTERNAL)
    setName(entity?.name ?? '')
    setCode(entity?.code ?? '')
    setCodeEdited(Boolean(entity))
    setRoles(entity?.roles ?? ['issuer'])
    setServiceEndpoint(entity?.serviceEndpoint ?? '')
    setStatus(entity?.status ?? 'active')
    setError(null)
    setSubmitting(false)
  }, [open, entity])

  const available = organizations.filter(
    (org) => org.id === entity?.orgId || !linkedOrgIds.includes(org.id),
  )

  const chooseSource = (value: string): void => {
    setSource(value)
    const org = organizations.find((item) => item.id === value)
    if (org) {
      setName(org.name)
      if (!codeEdited) {
        setCode(suggestCode(org.name))
      }
    }
  }

  const changeName = (value: string): void => {
    setName(value)
    if (!codeEdited) {
      setCode(suggestCode(value))
    }
  }

  const toggleRole = (role: TrustedEntityRole, checked: boolean): void => {
    setRoles((current) => {
      const others = current.filter((item) => item !== role)
      return checked ? [...others, role] : others
    })
  }

  const problem = (): string | null => {
    if (!name.trim()) {
      return 'Enter a name'
    }
    if (!CODE_PATTERN.test(code)) {
      return 'The code takes 1 to 50 capital letters, digits, - or _'
    }
    if (roles.length === 0) {
      return 'Choose at least one role'
    }
    if (serviceEndpoint.trim() && !isUrl(serviceEndpoint.trim())) {
      return 'The service endpoint must be an http or https URL'
    }
    return null
  }

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    const found = problem()
    if (found) {
      setError(found)
      return
    }
    const external = source === EXTERNAL
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit({
        name: name.trim(),
        code,
        roles,
        status,
        isExternal: external,
        ...(external ? {} : { orgId: source }),
        ...(serviceEndpoint.trim()
          ? { serviceEndpoint: serviceEndpoint.trim() }
          : {}),
      })
      onOpenChange(false)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>
              {editing ? 'Edit trusted entity' : 'Add trusted entity'}
            </DialogTitle>
            <DialogDescription>
              An ecosystem member organization, or an entity outside this
              platform. Its certificates are trusted only while the entity is
              active.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="trust-entity-source">Entity</Label>
            <Select
              value={source}
              onValueChange={chooseSource}
              disabled={editing}
            >
              <SelectTrigger id="trust-entity-source" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={EXTERNAL}>
                  External entity (outside this platform)
                </SelectItem>
                {available.map((org) => (
                  <SelectItem key={org.id} value={org.id}>
                    {org.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="trust-entity-name">Name</Label>
              <Input
                id="trust-entity-name"
                value={name}
                maxLength={255}
                onChange={(event) => changeName(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="trust-entity-code">Code</Label>
              <Input
                id="trust-entity-code"
                value={code}
                maxLength={50}
                onChange={(event) => {
                  setCodeEdited(true)
                  setCode(event.target.value.toUpperCase())
                }}
              />
            </div>
          </div>
          <p className="text-muted-foreground -mt-2 text-xs">
            Participants look the entity up by its code. It must be unique.
          </p>

          <fieldset className="space-y-2">
            <legend className="text-sm leading-none font-medium">Roles</legend>
            <div className="flex flex-wrap gap-4 pt-1">
              {TRUSTED_ENTITY_ROLES.map((role) => (
                <label
                  key={role}
                  className="flex items-center gap-2 text-sm capitalize"
                >
                  <Checkbox
                    checked={roles.includes(role)}
                    onCheckedChange={(checked) =>
                      toggleRole(role, checked === true)
                    }
                  />
                  {role}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="trust-entity-endpoint">
              Service endpoint (optional)
            </Label>
            <Input
              id="trust-entity-endpoint"
              type="url"
              placeholder="https://verifier.example.com"
              value={serviceEndpoint}
              onChange={(event) => setServiceEndpoint(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="trust-entity-status">Status</Label>
            <Select
              value={status}
              onValueChange={(value) => setStatus(value as TrustedEntityStatus)}
            >
              <SelectTrigger id="trust-entity-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : editing ? 'Save' : 'Add entity'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
