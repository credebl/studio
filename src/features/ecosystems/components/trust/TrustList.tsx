'use client'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { CertificateRows, isServed } from './CertificateRows'
import {
  ChevronDown,
  ChevronRight,
  FileBadge,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EntityDialog, OrganizationOption } from './EntityDialog'
import { Fragment, ReactElement, useCallback, useEffect, useState } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  TrustCertificate,
  TrustStatus,
  TrustedEntity,
  TrustedEntityInput,
  addCertificate,
  createTrustedEntity,
  deleteCertificate,
  deleteTrustedEntity,
  listEcosystemCertificates,
  listEcosystemOrganizations,
  listTrustedEntities,
  setCertificateStatus,
  trustListUrl,
  updateTrustedEntity,
} from '@/app/api/trustService'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CertificateDialog } from './CertificateDialog'
import CopyDid from '@/config/CopyDid'
import { DotsVerticalIcon } from '@radix-ui/react-icons'
import { toast } from 'sonner'

interface TrustListProps {
  ecosystemId: string
}

type Pending =
  | { kind: 'entity'; entity?: TrustedEntity }
  | { kind: 'certificate'; entity: TrustedEntity }
  | null

interface Confirmation {
  title: string
  description: string
  action: () => Promise<unknown>
  done: string
}

const STATUS_VARIANT: Record<string, 'default' | 'secondary' | 'destructive'> =
  { active: 'default', inactive: 'secondary', suspended: 'destructive' }

export function TrustList({ ecosystemId }: TrustListProps): ReactElement {
  const [entities, setEntities] = useState<TrustedEntity[]>([])
  const [certificates, setCertificates] = useState<TrustCertificate[]>([])
  const [organizations, setOrganizations] = useState<OrganizationOption[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [pending, setPending] = useState<Pending>(null)
  const [confirming, setConfirming] = useState<Confirmation | null>(null)

  const load = useCallback(async (): Promise<void> => {
    if (!ecosystemId) {
      return
    }
    setLoading(true)
    setLoadError(null)
    try {
      const [entityList, certificateList] = await Promise.all([
        listTrustedEntities(ecosystemId),
        listEcosystemCertificates(ecosystemId),
      ])
      setEntities(entityList)
      setCertificates(certificateList)
    } catch (err) {
      setLoadError((err as Error).message)
    } finally {
      setLoading(false)
    }
    // Only offered when linking an internal entity, so a failure here is not fatal.
    listEcosystemOrganizations(ecosystemId)
      .then((orgs) => setOrganizations(orgs))
      .catch(() => setOrganizations([]))
  }, [ecosystemId])

  useEffect(() => {
    load()
  }, [load])

  const run = async (
    action: () => Promise<unknown>,
    done: string,
  ): Promise<void> => {
    try {
      await action()
      toast.success(done)
    } catch (err) {
      toast.error((err as Error).message)
    }
    await load()
  }

  const toggle = (entityId: string): void =>
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(entityId)) {
        next.delete(entityId)
      } else {
        next.add(entityId)
      }
      return next
    })

  const saveEntity = async (input: TrustedEntityInput): Promise<void> => {
    const entity = pending?.kind === 'entity' ? pending.entity : undefined
    if (entity) {
      const { orgId: _orgId, isExternal: _isExternal, ...changes } = input
      await updateTrustedEntity(ecosystemId, entity.id, changes)
      toast.success(`${input.name} updated`)
    } else {
      await createTrustedEntity(ecosystemId, input)
      toast.success(`${input.name} added to the trust list`)
    }
    await load()
  }

  const saveCertificates = async (list: string[]): Promise<void> => {
    if (pending?.kind !== 'certificate') {
      return
    }
    const { entity } = pending
    for (const certificateData of list) {
      await addCertificate(ecosystemId, entity.id, certificateData)
    }
    toast.success(
      list.length > 1
        ? `${list.length} certificates added to ${entity.name}`
        : `Certificate added to ${entity.name}`,
    )
    setExpanded((current) => new Set(current).add(entity.id))
    await load()
  }

  const setEntityStatus = (
    entity: TrustedEntity,
    status: TrustStatus,
  ): void => {
    run(
      () => updateTrustedEntity(ecosystemId, entity.id, { status }),
      `${entity.name} is now ${status}`,
    )
  }

  const removeEntity = (entity: TrustedEntity): void =>
    setConfirming({
      title: `Remove ${entity.name}?`,
      description:
        'The entity and its certificates leave the trust list, and agents stop trusting what it signs. This cannot be undone.',
      action: () => deleteTrustedEntity(ecosystemId, entity.id),
      done: `${entity.name} removed`,
    })

  const removeCertificate = (certificate: TrustCertificate): void =>
    setConfirming({
      title: 'Delete this certificate?',
      description:
        'Agents stop trusting what it signs. To pause trust instead, deactivate it. This cannot be undone.',
      action: () => deleteCertificate(ecosystemId, certificate.id),
      done: 'Certificate deleted',
    })

  const certificatesOf = (entityId: string): TrustCertificate[] =>
    certificates.filter((certificate) => certificate.entityId === entityId)

  const servedCount = entities.reduce(
    (total, entity) =>
      total +
      certificatesOf(entity.id).filter((certificate) =>
        isServed(certificate, entity),
      ).length,
    0,
  )

  const listUrl = trustListUrl(ecosystemId)

  return (
    <div className="space-y-4">
      <div className="bg-muted/40 rounded-lg border p-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h3 className="font-semibold">Trust list URL</h3>
            <p className="text-muted-foreground text-sm">
              Agents and wallets read the trusted certificates from here: set it
              as their <code className="text-xs">TRUST_LIST_URL</code>. It
              serves {servedCount}{' '}
              {servedCount === 1 ? 'certificate' : 'certificates'} now: active
              and unexpired, of active entities.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <code className="bg-background truncate rounded border px-2 py-1 text-xs">
                {listUrl}
              </code>
              <CopyDid value={listUrl} hideValue />
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => load()}
              title="Refresh"
              aria-label="Refresh"
            >
              <RefreshCw className={loading ? 'animate-spin' : ''} />
            </Button>
            <Button onClick={() => setPending({ kind: 'entity' })}>
              <Plus />
              Add entity
            </Button>
          </div>
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="border-destructive/50 text-destructive rounded-lg border p-4 text-sm"
        >
          {loadError}
        </div>
      )}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead>Entity</TableHead>
              <TableHead>Roles</TableHead>
              <TableHead>Certificates</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {!loading && entities.length === 0 && !loadError && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="text-muted-foreground py-10 text-center"
                >
                  No trusted entities yet. Add the issuers and verifiers this
                  ecosystem trusts, then their certificates.
                </TableCell>
              </TableRow>
            )}
            {entities.map((entity) => {
              const own = certificatesOf(entity.id)
              const open = expanded.has(entity.id)
              return (
                <Fragment key={entity.id}>
                  <TableRow>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label={
                          open ? 'Hide certificates' : 'Show certificates'
                        }
                        aria-expanded={open}
                        onClick={() => toggle(entity.id)}
                      >
                        {open ? <ChevronDown /> : <ChevronRight />}
                      </Button>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="font-medium">{entity.name}</div>
                      <div className="text-muted-foreground text-xs">
                        <span className="font-mono">{entity.code}</span>
                        {' · '}
                        {entity.isExternal || !entity.orgId
                          ? 'External'
                          : 'Ecosystem member'}
                      </div>
                      {entity.serviceEndpoint && (
                        <div className="text-muted-foreground text-xs break-all">
                          {entity.serviceEndpoint}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {entity.roles.map((role) => (
                          <Badge
                            key={role}
                            variant="outline"
                            className="capitalize"
                          >
                            {role}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>{own.length}</TableCell>
                    <TableCell>
                      <Badge
                        variant={STATUS_VARIANT[entity.status] ?? 'secondary'}
                        className="capitalize"
                      >
                        {entity.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Actions for ${entity.name}`}
                          >
                            <DotsVerticalIcon />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onSelect={() =>
                              setPending({ kind: 'certificate', entity })
                            }
                          >
                            <FileBadge />
                            Add certificate
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() =>
                              setPending({ kind: 'entity', entity })
                            }
                          >
                            <Pencil />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() =>
                              setEntityStatus(
                                entity,
                                entity.status === 'active'
                                  ? 'inactive'
                                  : 'active',
                              )
                            }
                          >
                            <Power />
                            {entity.status === 'active'
                              ? 'Deactivate'
                              : 'Activate'}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => removeEntity(entity)}
                          >
                            <Trash2 />
                            Remove
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                  {open && (
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableCell />
                      <TableCell colSpan={5} className="py-3 whitespace-normal">
                        <CertificateRows
                          entity={entity}
                          certificates={own}
                          onAdd={() =>
                            setPending({ kind: 'certificate', entity })
                          }
                          onStatus={(certificate, status) =>
                            run(
                              () =>
                                setCertificateStatus(
                                  ecosystemId,
                                  certificate.id,
                                  status,
                                ),
                              `Certificate is now ${status}`,
                            )
                          }
                          onDelete={removeCertificate}
                        />
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <EntityDialog
        open={pending?.kind === 'entity'}
        entity={pending?.kind === 'entity' ? pending.entity : undefined}
        organizations={organizations}
        linkedOrgIds={entities
          .map((entity) => entity.orgId)
          .filter((orgId): orgId is string => Boolean(orgId))}
        onOpenChange={(open) => !open && setPending(null)}
        onSubmit={saveEntity}
      />
      <AlertDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirming?.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirming?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90 text-white"
              onClick={() => {
                if (confirming) {
                  run(confirming.action, confirming.done)
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <CertificateDialog
        open={pending?.kind === 'certificate'}
        entityName={pending?.kind === 'certificate' ? pending.entity.name : ''}
        onOpenChange={(open) => !open && setPending(null)}
        onSubmit={saveCertificates}
      />
    </div>
  )
}
