import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  getHolderPresentations,
  getHolderProofs,
  requireHolderSession,
} from '@/lib/server/holder'
import {
  mergeProofHistory,
  normalizeHolderPresentations,
  normalizeHolderProofs,
} from '@/features/holder/normalize'
import { ProofsPanel } from './proofs-panel'

export const metadata = {
  title: 'Proof Requests',
}

export default async function HolderProofsPage(): Promise<React.JSX.Element> {
  await requireHolderSession()

  // Either source may fail on its own; the history still shows the other one.
  const [didComm, oid4vp] = await Promise.allSettled([
    getHolderProofs(),
    getHolderPresentations(),
  ])
  const proofs = mergeProofHistory(
    didComm.status === 'fulfilled' ? normalizeHolderProofs(didComm.value) : [],
    oid4vp.status === 'fulfilled'
      ? normalizeHolderPresentations(oid4vp.value)
      : [],
  )
  const unavailable = [
    didComm.status === 'rejected' && 'DIDComm proof records',
    oid4vp.status === 'rejected' && 'OpenID4VP presentations',
  ].filter(Boolean)

  return (
    <div className="space-y-6">
      {unavailable.length > 0 && (
        <Alert variant="destructive">
          <AlertTitle>Proof history incomplete</AlertTitle>
          <AlertDescription>
            The wallet could not load {unavailable.join(' or ')}. New requests
            can still be submitted below.
          </AlertDescription>
        </Alert>
      )}
      <ProofsPanel proofs={proofs} />
    </div>
  )
}
