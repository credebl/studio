'use client'

import { Plus, Trash2 } from 'lucide-react'
import { TrustDid, TrustStatus, TrustedEntity } from '@/app/api/trustService'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import CopyDid from '@/config/CopyDid'
import { ReactElement } from 'react'

/** Whether the public DID check answers true for this DID now. */
export const isDidTrusted = (did: TrustDid, entity: TrustedEntity): boolean =>
  did.status === 'active' && entity.status === 'active'

const badgeText = (did: TrustDid, trusted: boolean): string => {
  if (trusted) {
    return 'Trusted'
  }
  return did.status === 'active' ? 'Entity not active' : 'Inactive'
}

interface DidRowsProps {
  entity: TrustedEntity
  dids: TrustDid[]
  onAdd: () => void
  onStatus: (did: TrustDid, status: TrustStatus) => void
  onDelete: (did: TrustDid) => void
}

export function DidRows({
  entity,
  dids,
  onAdd,
  onStatus,
  onDelete,
}: DidRowsProps): ReactElement {
  if (dids.length === 0) {
    return (
      <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-sm">
        No DIDs registered for {entity.name}.
        <Button variant="outline" size="sm" onClick={onAdd}>
          <Plus />
          Add DID
        </Button>
      </div>
    )
  }
  return (
    <ul className="divide-y text-sm">
      {dids.map((did) => {
        const trusted = isDidTrusted(did, entity)
        return (
          <li
            key={did.id}
            className="flex flex-wrap items-center justify-between gap-3 py-2"
          >
            <div className="flex min-w-0 items-center gap-1">
              <code className="font-mono text-xs break-all">{did.did}</code>
              <CopyDid value={did.did} hideValue />
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={trusted ? 'default' : 'secondary'}>
                {badgeText(did, trusted)}
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  onStatus(did, did.status === 'active' ? 'inactive' : 'active')
                }
              >
                {did.status === 'active' ? 'Deactivate' : 'Activate'}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive"
                aria-label={`Delete ${did.did}`}
                onClick={() => onDelete(did)}
              >
                <Trash2 />
              </Button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
