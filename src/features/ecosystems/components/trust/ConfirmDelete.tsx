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

import { ReactElement } from 'react'

export interface Confirmation {
  title: string
  description: string
  action: () => Promise<unknown>
  done: string
}

interface ConfirmDeleteProps {
  confirmation: Confirmation | null
  onCancel: () => void
  onConfirm: (confirmation: Confirmation) => void
}

/** Asks before a delete that cannot be undone. */
export function ConfirmDelete({
  confirmation,
  onCancel,
  onConfirm,
}: ConfirmDeleteProps): ReactElement {
  return (
    <AlertDialog
      open={confirmation !== null}
      onOpenChange={(open) => !open && onCancel()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{confirmation?.title}</AlertDialogTitle>
          <AlertDialogDescription>
            {confirmation?.description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive hover:bg-destructive/90 text-white"
            onClick={() => confirmation && onConfirm(confirmation)}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
