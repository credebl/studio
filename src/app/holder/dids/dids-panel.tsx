'use client'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Copy, Eye, MoreVertical } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { HolderDid } from '@/features/holder/types'
import { HolderDidCreateForm } from '@/features/holder/components/holder-did-create-form'
import { HolderDidDetailsSheet } from '@/features/holder/components/holder-did-details-sheet'
import { formatDidDate } from '@/features/holder/did-details'
import { shortenIdentifier } from '@/features/holder/credential-details'
import { toast } from 'sonner'
import { useState } from 'react'

interface DidsPanelProps {
  dids: HolderDid[]
}

/** Copy a full DID: an ML-DSA did:key is thousands of characters, too long to select by hand. */
const copyDid = (did?: string): void => {
  if (did) {
    navigator.clipboard
      .writeText(did)
      .then(() => toast.success('DID copied'))
      .catch(() => toast.error('Could not copy the DID'))
  }
}

export function DidsPanel({ dids }: DidsPanelProps): React.JSX.Element {
  const [selectedDid, setSelectedDid] = useState<HolderDid | null>(null)

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">DIDs</h2>
        <p className="text-muted-foreground text-sm">
          Identifiers held by your personal wallet. No organization is required.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create DID</CardTitle>
          <CardDescription>
            Generate a fresh key or import an existing one into your wallet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <HolderDidCreateForm showX509Note={false} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your DIDs</CardTitle>
          <CardDescription>
            Identifiers currently available in your wallet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {dids.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              No DIDs yet. Create one above.
            </p>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>DID</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Key type</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="w-12 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dids.map((did, index) => (
                    <TableRow key={did.id || did.did || index}>
                      <TableCell>
                        <button
                          type="button"
                          className="font-mono text-xs hover:underline"
                          title={did.did}
                          onClick={() => setSelectedDid(did)}
                        >
                          {did.did ? shortenIdentifier(did.did) : 'Unknown DID'}
                        </button>
                      </TableCell>
                      <TableCell>
                        {did.method ? (
                          <Badge variant="secondary">did:{did.method}</Badge>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell>{did.keyType ?? '-'}</TableCell>
                      <TableCell>
                        {did.role
                          ? did.role.charAt(0).toUpperCase() + did.role.slice(1)
                          : '-'}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDidDate(did.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              aria-label="DID actions"
                            >
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem
                              onSelect={() => setSelectedDid(did)}
                            >
                              <Eye className="h-4 w-4" />
                              View
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={!did.did}
                              onSelect={() => copyDid(did.did)}
                            >
                              <Copy className="h-4 w-4" />
                              Copy DID
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <HolderDidDetailsSheet
        did={selectedDid}
        open={selectedDid !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedDid(null)
          }
        }}
      />
    </div>
  )
}
