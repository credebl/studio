'use client'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { IVerificationSession } from '@/features/oid4vp/types'
import { JSX } from 'react'
import Loader from '@/components/Loader'
import { RefreshCw } from 'lucide-react'
import { StateBadge } from './PresentationResult'
import { TabsContent } from '@/components/ui/tabs'
import { formatDate } from '@/features/oid4vc/utils/lifecycle'

interface PresentationRequestsPanelProps {
  loading: boolean
  sessions: IVerificationSession[]
  onRefresh: () => void
  onView: (session: IVerificationSession) => void
}

export default function PresentationRequestsPanel({
  loading,
  sessions,
  onRefresh,
  onView,
}: PresentationRequestsPanelProps): JSX.Element {
  return (
    <TabsContent value="requests" className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h4 className="text-lg font-semibold">Presentation requests</h4>
          <p className="text-muted-foreground text-sm">
            Requests sent to holders by this verifier, newest first.
          </p>
        </div>
        <Button
          type="button"
          size="icon"
          variant="outline"
          aria-label="Refresh requests"
          onClick={onRefresh}
        >
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {loading && (
        <div className="flex justify-center py-8">
          <Loader size={22} />
        </div>
      )}
      {!loading && sessions.length === 0 && (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground text-sm">
            No presentation requests yet. Use Request on a verification
            template.
          </p>
        </Card>
      )}
      {!loading && sessions.length > 0 && (
        <Card className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Created</TableHead>
                <TableHead>Request ID</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((session) => (
                <TableRow key={session.id}>
                  <TableCell>{formatDate(session.createdAt)}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {session.id}
                  </TableCell>
                  <TableCell>
                    <StateBadge session={session} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onView(session)}
                    >
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </TabsContent>
  )
}
