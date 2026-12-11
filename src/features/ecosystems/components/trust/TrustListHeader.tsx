'use client'

import { Plus, RefreshCw } from 'lucide-react'
import { didCheckUrl, trustListUrl } from '@/app/api/trustService'

import { Button } from '@/components/ui/button'
import CopyDid from '@/config/CopyDid'
import { ReactElement } from 'react'

interface TrustListHeaderProps {
  ecosystemId: string
  servedCertificates: number
  trustedDids: number
  loading: boolean
  onRefresh: () => void
  onAddEntity: () => void
}

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`

function PublicUrl({ url }: { url: string }): ReactElement {
  return (
    <div className="flex items-center gap-2">
      <code className="bg-background min-w-0 truncate rounded border px-2 py-1 text-xs">
        {url}
      </code>
      <CopyDid value={url} hideValue />
    </div>
  )
}

/** The public URLs agents and wallets use, and the tab's actions. */
export function TrustListHeader({
  ecosystemId,
  servedCertificates,
  trustedDids,
  loading,
  onRefresh,
  onAddEntity,
}: TrustListHeaderProps): ReactElement {
  return (
    <div className="bg-muted/40 rounded-lg border p-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-4">
          <div className="space-y-1">
            <h3 className="font-semibold">Certificate trust list</h3>
            <p className="text-muted-foreground text-sm">
              Agents and wallets read the trusted certificates from here: set it
              as their <code className="text-xs">TRUST_LIST_URL</code>. It
              serves {plural(servedCertificates, 'certificate', 'certificates')}{' '}
              now: active and unexpired, of active entities.
            </p>
            <PublicUrl url={trustListUrl(ecosystemId)} />
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold">DID check</h3>
            <p className="text-muted-foreground text-sm">
              Add <code className="text-xs">&amp;did=&lt;DID&gt;</code> to ask
              whether a DID is trusted. It answers{' '}
              <code className="text-xs">{'{ "exists": true }'}</code> for{' '}
              {plural(trustedDids, 'DID', 'DIDs')} now: active, of active
              entities.
            </p>
            <PublicUrl url={didCheckUrl(ecosystemId)} />
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={onRefresh}
            title="Refresh"
            aria-label="Refresh"
          >
            <RefreshCw className={loading ? 'animate-spin' : ''} />
          </Button>
          <Button onClick={onAddEntity}>
            <Plus />
            Add entity
          </Button>
        </div>
      </div>
    </div>
  )
}
