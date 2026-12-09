'use client'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Eye, MoreVertical, Trash2 } from 'lucide-react'
import type {
  HolderActionResult,
  HolderCredential,
  HolderCredentialFormat,
} from '@/features/holder/types'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  credentialFacts,
  formatCredentialDate,
  shortenIdentifier,
} from '@/features/holder/credential-details'
import { decodeCredentialAction, deleteCredentialAction } from '../actions'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { FormStatus } from '@/features/holder/components/form-status'
import { HolderCredentialDetailsSheet } from '@/features/holder/components/holder-credential-details-sheet'

interface CredentialsPanelProps {
  credentials: {
    sdJwt: HolderCredential[]
    mdoc: HolderCredential[]
    w3c: HolderCredential[]
  }
}

type CredentialGroup = keyof CredentialsPanelProps['credentials']

const tabs: {
  value: HolderCredentialFormat
  group: CredentialGroup
  label: string
  description: string
}[] = [
  {
    value: 'sd-jwt-vc',
    group: 'sdJwt',
    label: 'SD-JWT',
    description: 'Selectively disclosable JWT credentials.',
  },
  {
    value: 'mso_mdoc',
    group: 'mdoc',
    label: 'mDoc',
    description: 'ISO mobile documents.',
  },
  {
    value: 'w3c-vc',
    group: 'w3c',
    label: 'W3C VC',
    description: 'W3C Verifiable Credentials.',
  },
]

const credentialKey = (credential: HolderCredential, index: number): string =>
  credential.id || `${credential.format}-${index}`

export function CredentialsPanel({
  credentials,
}: CredentialsPanelProps): React.JSX.Element {
  const [pending, startTransition] = useTransition()
  const [status, setStatus] = useState<HolderActionResult<unknown> | null>(null)
  const [decoded, setDecoded] = useState<Record<string, unknown>>({})
  const [selected, setSelected] = useState<{
    credential: HolderCredential
    key: string
  } | null>(null)

  const handleDecode = (credential: HolderCredential, key: string): void => {
    if (!credential.encoded) {
      setStatus({
        status: 'error',
        message: 'This credential cannot be decoded from the stored data.',
      })
      return
    }
    startTransition(async () => {
      const result = await decodeCredentialAction(
        credential.format,
        credential.encoded as string,
      )
      setStatus(result)
      if (result.status === 'success') {
        setDecoded((current) => ({ ...current, [key]: result.data }))
      }
    })
  }

  const handleDelete = (credential: HolderCredential): void => {
    if (
      !window.confirm(
        `Delete "${credential.title}" from your wallet? This cannot be undone.`,
      )
    ) {
      return
    }
    startTransition(async () => {
      setStatus(await deleteCredentialAction(credential.format, credential.id))
    })
  }

  const renderTable = (items: HolderCredential[]): React.JSX.Element => {
    if (items.length === 0) {
      return (
        <p className="text-muted-foreground py-10 text-center text-sm">
          No credentials of this type yet. Redeem an offer to add one.
        </p>
      )
    }

    return (
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Credential</TableHead>
              <TableHead>Issuer</TableHead>
              <TableHead>Issued</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead className="w-12 text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((credential, index) => {
              const key = credentialKey(credential, index)
              const facts = credentialFacts(credential)
              const issuer = facts.issuer ?? credential.issuer
              const issuedAt = facts.issuedAt ?? credential.issuedAt
              const open = (): void => setSelected({ credential, key })
              return (
                <TableRow key={key}>
                  <TableCell className="max-w-64">
                    <button
                      type="button"
                      className="block max-w-full truncate text-left font-medium hover:underline"
                      onClick={open}
                    >
                      {credential.title}
                    </button>
                  </TableCell>
                  <TableCell>
                    {issuer ? (
                      <span className="font-mono text-xs" title={issuer}>
                        {shortenIdentifier(issuer)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {issuedAt ? formatCredentialDate(issuedAt) : '-'}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {facts.expiresAt
                      ? formatCredentialDate(facts.expiresAt)
                      : '-'}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label={`Actions for ${credential.title}`}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem onSelect={open}>
                          <Eye className="h-4 w-4" />
                          View
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          disabled={pending || !credential.id}
                          onSelect={() => handleDelete(credential)}
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">Credential vault</h2>
        <p className="text-muted-foreground text-sm">
          Credentials held in your personal wallet, grouped by format.
        </p>
      </div>

      <FormStatus state={status} />

      <Tabs defaultValue="sd-jwt-vc">
        <TabsList>
          {tabs.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label} ({credentials[tab.group].length})
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map((tab) => (
          <TabsContent
            key={tab.value}
            value={tab.value}
            className="mt-4 space-y-3"
          >
            <p className="text-muted-foreground text-sm">{tab.description}</p>
            {renderTable(credentials[tab.group])}
          </TabsContent>
        ))}
      </Tabs>

      <HolderCredentialDetailsSheet
        credential={selected?.credential ?? null}
        decoded={selected ? decoded[selected.key] : undefined}
        decoding={pending}
        onDecode={(credential) => {
          if (selected) {
            handleDecode(credential, selected.key)
          }
        }}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null)
          }
        }}
      />
    </div>
  )
}
