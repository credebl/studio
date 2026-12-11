'use client'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { FileBadge, Fingerprint, Pencil, Power, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { DotsVerticalIcon } from '@radix-ui/react-icons'
import { ReactElement } from 'react'
import { TrustedEntity } from '@/app/api/trustService'

interface EntityMenuProps {
  entity: TrustedEntity
  onAddCertificate: () => void
  onAddDid: () => void
  onEdit: () => void
  onToggleStatus: () => void
  onRemove: () => void
}

/** The actions on one trusted entity. */
export function EntityMenu({
  entity,
  onAddCertificate,
  onAddDid,
  onEdit,
  onToggleStatus,
  onRemove,
}: EntityMenuProps): ReactElement {
  return (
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
        <DropdownMenuItem onSelect={onAddCertificate}>
          <FileBadge />
          Add certificate
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onAddDid}>
          <Fingerprint />
          Add DID
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onToggleStatus}>
          <Power />
          {entity.status === 'active' ? 'Deactivate' : 'Activate'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={onRemove}>
          <Trash2 />
          Remove
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
