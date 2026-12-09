'use client'

import { Check, Eye, MoreVertical } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  formatCredentialDate,
  shortenIdentifier,
} from '@/features/holder/credential-details'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CopyValue } from '@/features/wallet/DetailParts'
import type { HolderProof } from '../types'
import { JsonPanel } from './json-panel'
import { useState } from 'react'

interface HolderProofHistoryProps {
  proofs: HolderProof[]
  pending: boolean
  onAcceptDidComm: (proofRecordId: string) => void
}

const PROTOCOL_LABEL: Record<HolderProof['protocol'], string> = {
  didcomm: 'DIDComm',
  oid4vp: 'OpenID4VP',
}

/** A DIDComm proof request the holder can still answer from this list. */
const canAccept = (proof: HolderProof): boolean =>
  proof.protocol === 'didcomm' && proof.state === 'request-received'

const stateVariant = (
  state?: string,
): 'default' | 'secondary' | 'destructive' => {
  if (!state) {
    return 'secondary'
  }
  if (/reject|abandon|fail|declin/i.test(state)) {
    return 'destructive'
  }
  if (/shared|done|presentation-sent/i.test(state)) {
    return 'default'
  }
  return 'secondary'
}

const Detail = ({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}): React.JSX.Element => (
  <div className="min-w-0 space-y-1">
    <dt className="text-muted-foreground text-xs">{label}</dt>
    <dd className="text-sm font-medium break-words">{children}</dd>
  </div>
)

/** Every proof the wallet answered or was asked for: DIDComm proof records and OpenID4VP presentations. */
export function HolderProofHistory({
  proofs,
  pending,
  onAcceptDidComm,
}: HolderProofHistoryProps): React.JSX.Element {
  const [selected, setSelected] = useState<HolderProof | null>(null)

  if (proofs.length === 0) {
    return (
      <p className="text-muted-foreground py-8 text-center text-sm">
        No proofs yet. Presentations you share appear here.
      </p>
    )
  }

  return (
    <>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Protocol</TableHead>
              <TableHead>Verifier</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="w-12 text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {proofs.map((proof, index) => (
              <TableRow key={`${proof.protocol}-${proof.id || index}`}>
                <TableCell>
                  <Badge variant="outline">
                    {PROTOCOL_LABEL[proof.protocol]}
                  </Badge>
                </TableCell>
                <TableCell>
                  {proof.verifier ? (
                    <span className="font-mono text-xs" title={proof.verifier}>
                      {shortenIdentifier(proof.verifier)}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant={stateVariant(proof.state)}>
                    {proof.state ?? 'unknown'}
                  </Badge>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {proof.createdAt
                    ? formatCredentialDate(proof.createdAt)
                    : '-'}
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label="Proof actions"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40">
                      <DropdownMenuItem onSelect={() => setSelected(proof)}>
                        <Eye className="h-4 w-4" />
                        View
                      </DropdownMenuItem>
                      {canAccept(proof) && (
                        <DropdownMenuItem
                          disabled={pending}
                          onSelect={() => onAcceptDidComm(proof.id)}
                        >
                          <Check className="h-4 w-4" />
                          Accept
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Sheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null)
          }
        }}
      >
        <SheetContent className="w-full overflow-hidden sm:max-w-3xl">
          <SheetHeader>
            <SheetTitle className="text-xl font-semibold">
              Proof details
            </SheetTitle>
            <SheetDescription>
              {selected?.protocol === 'oid4vp'
                ? 'The wallet keeps who asked and what was answered, never the presented credentials.'
                : 'The DIDComm proof record stored in your wallet.'}
            </SheetDescription>
          </SheetHeader>
          {selected ? (
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pt-2 pb-6">
              <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                <Detail label="Protocol">
                  {PROTOCOL_LABEL[selected.protocol]}
                </Detail>
                <Detail label="Status">{selected.state ?? 'unknown'}</Detail>
                <Detail label="Date">
                  {selected.createdAt
                    ? formatCredentialDate(selected.createdAt)
                    : 'Not reported'}
                </Detail>
                {selected.credentialQueryIds &&
                  selected.credentialQueryIds.length > 0 && (
                    <Detail label="Credential queries answered">
                      {selected.credentialQueryIds.join(', ')}
                    </Detail>
                  )}
              </dl>
              <div className="space-y-1">
                <p className="text-muted-foreground text-xs">
                  {selected.protocol === 'oid4vp' ? 'Verifier' : 'Connection'}
                </p>
                {selected.verifier ? (
                  <CopyValue value={selected.verifier} />
                ) : (
                  <p className="text-sm font-medium">Not reported</p>
                )}
              </div>
              <JsonPanel value={selected.raw} label="Stored record" />
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  )
}
