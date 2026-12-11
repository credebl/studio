'use client'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import PresentationResult, { StateBadge } from './PresentationResult'

import CustomQRCode from '@/features/wallet/CustomQRCode'
import { IVerificationSession } from '@/features/oid4vp/types'
import { JSX } from 'react'
import { formatDate } from '@/features/oid4vc/utils/lifecycle'
import { usePresentationSession } from './usePresentationSession'

interface PresentationDetailsDialogProps {
  orgId: string
  session?: IVerificationSession
  onClose: () => void
}

export default function PresentationDetailsDialog({
  orgId,
  session: initial,
  onClose,
}: PresentationDetailsDialogProps): JSX.Element {
  const tracked = usePresentationSession(orgId, initial)
  const session = tracked.session ?? initial
  const waiting =
    session?.state === 'RequestCreated' && session.authorizationRequestUri

  return (
    <Dialog open={Boolean(initial)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[88vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Presentation request</DialogTitle>
          <DialogDescription className="font-mono text-xs break-all">
            {session?.id}
          </DialogDescription>
        </DialogHeader>
        {session && (
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <span className="flex items-center gap-2">
                Status: <StateBadge session={session} />
              </span>
              <span className="text-muted-foreground">
                Created {formatDate(session.createdAt)}
              </span>
            </div>
            {waiting && (
              <div className="flex justify-center">
                <CustomQRCode
                  value={session.authorizationRequestUri ?? ''}
                  size={200}
                />
              </div>
            )}
            <PresentationResult
              session={session}
              response={tracked.response}
              loadingResponse={tracked.loadingResponse}
              responseError={tracked.responseError}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
