'use client'

import { CertificateRows, isServed } from './CertificateRows'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { ConfirmDelete, Confirmation } from './ConfirmDelete'
import { DidRows, isDidTrusted } from './DidRows'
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
  TrustDid,
  TrustStatus,
  TrustedEntity,
  TrustedEntityInput,
  addCertificate,
  addDid,
  createTrustedEntity,
  deleteCertificate,
  deleteDid,
  deleteTrustedEntity,
  listEcosystemCertificates,
  listEcosystemDids,
  listEcosystemOrganizations,
  listTrustedEntities,
  setCertificateStatus,
  setDidStatus,
  updateTrustedEntity,
} from '@/app/api/trustService'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CertificateDialog } from './CertificateDialog'
import { DidDialog } from './DidDialog'
import { EntityMenu } from './EntityMenu'
import { TrustListHeader } from './TrustListHeader'
import { toast } from 'sonner'

interface TrustListProps {
  ecosystemId: string
}

type Pending =
  | { kind: 'entity'; entity?: TrustedEntity }
  | { kind: 'certificate'; entity: TrustedEntity }
  | { kind: 'did'; entity: TrustedEntity }
  | null

const STATUS_VARIANT: Record<string, 'default' | 'secondary' | 'destructive'> =
  { active: 'default', inactive: 'secondary', suspended: 'destructive' }

export function TrustList({ ecosystemId }: TrustListProps): ReactElement {
  const [entities, setEntities] = useState<TrustedEntity[]>([])
  const [certificates, setCertificates] = useState<TrustCertificate[]>([])
  const [dids, setDids] = useState<TrustDid[]>([])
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
      const [entityList, certificateList, didList] = await Promise.all([
        listTrustedEntities(ecosystemId),
        listEcosystemCertificates(ecosystemId),
        listEcosystemDids(ecosystemId),
      ])
      setEntities(entityList)
      setCertificates(certificateList)
      setDids(didList)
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

  const saveDid = async (did: string): Promise<void> => {
    if (pending?.kind !== 'did') {
      return
    }
    const { entity } = pending
    await addDid(ecosystemId, entity.id, did)
    toast.success(`DID added to ${entity.name}`)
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
        'The entity, its certificates and its DIDs leave the trust list, and agents stop trusting it. This cannot be undone.',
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

  const removeDid = (did: TrustDid): void =>
    setConfirming({
      title: 'Delete this DID?',
      description: `${did.did} is no longer trusted. To pause trust instead, deactivate it. This cannot be undone.`,
      action: () => deleteDid(ecosystemId, did.id),
      done: 'DID deleted',
    })

  const didsOf = (entityId: string): TrustDid[] =>
    dids.filter((did) => did.entityId === entityId)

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

  const trustedDids = entities.reduce(
    (total, entity) =>
      total +
      didsOf(entity.id).filter((did) => isDidTrusted(did, entity)).length,
    0,
  )

  return (
    <div className="space-y-4">
      <TrustListHeader
        ecosystemId={ecosystemId}
        servedCertificates={servedCount}
        trustedDids={trustedDids}
        loading={loading}
        onRefresh={() => load()}
        onAddEntity={() => setPending({ kind: 'entity' })}
      />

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
              <TableHead>DIDs</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {!loading && entities.length === 0 && !loadError && (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-muted-foreground py-10 text-center"
                >
                  No trusted entities yet. Add the issuers and verifiers this
                  ecosystem trusts, then their certificates and DIDs.
                </TableCell>
              </TableRow>
            )}
            {entities.map((entity) => {
              const own = certificatesOf(entity.id)
              const ownDids = didsOf(entity.id)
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
                          open
                            ? 'Hide certificates and DIDs'
                            : 'Show certificates and DIDs'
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
                    <TableCell>{ownDids.length}</TableCell>
                    <TableCell>
                      <Badge
                        variant={STATUS_VARIANT[entity.status] ?? 'secondary'}
                        className="capitalize"
                      >
                        {entity.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <EntityMenu
                        entity={entity}
                        onAddCertificate={() =>
                          setPending({ kind: 'certificate', entity })
                        }
                        onAddDid={() => setPending({ kind: 'did', entity })}
                        onEdit={() => setPending({ kind: 'entity', entity })}
                        onToggleStatus={() =>
                          setEntityStatus(
                            entity,
                            entity.status === 'active' ? 'inactive' : 'active',
                          )
                        }
                        onRemove={() => removeEntity(entity)}
                      />
                    </TableCell>
                  </TableRow>
                  {open && (
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableCell />
                      <TableCell
                        colSpan={6}
                        className="space-y-4 py-3 whitespace-normal"
                      >
                        <h4 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                          Certificates
                        </h4>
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
                        <h4 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                          DIDs
                        </h4>
                        <DidRows
                          entity={entity}
                          dids={ownDids}
                          onAdd={() => setPending({ kind: 'did', entity })}
                          onStatus={(did, status) =>
                            run(
                              () => setDidStatus(ecosystemId, did.id, status),
                              `DID is now ${status}`,
                            )
                          }
                          onDelete={removeDid}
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
      <ConfirmDelete
        confirmation={confirming}
        onCancel={() => setConfirming(null)}
        onConfirm={(confirmation) =>
          run(confirmation.action, confirmation.done)
        }
      />
      <CertificateDialog
        open={pending?.kind === 'certificate'}
        entityName={pending?.kind === 'certificate' ? pending.entity.name : ''}
        onOpenChange={(open) => !open && setPending(null)}
        onSubmit={saveCertificates}
      />
      <DidDialog
        open={pending?.kind === 'did'}
        entityName={pending?.kind === 'did' ? pending.entity.name : ''}
        onOpenChange={(open) => !open && setPending(null)}
        onSubmit={saveDid}
      />
    </div>
  )
}
