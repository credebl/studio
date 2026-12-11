'use client'

import {
  IVerificationSession,
  IVerificationTemplate,
  IVerificationTemplatePayload,
  IVerifierPayload,
} from '@/features/oid4vp/types'
import { JSX, useState } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  createVerificationTemplate,
  createVerifier,
  deleteVerificationTemplate,
  deleteVerifier,
  updateVerificationTemplate,
  updateVerifier,
} from '@/app/api/oid4vp'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import ConfirmDialog from '@/features/oid4vc/components/ConfirmDialog'
import Loader from '@/components/Loader'
import PresentationDetailsDialog from './PresentationDetailsDialog'
import PresentationRequestsPanel from './PresentationRequestsPanel'
import RequestPresentationDialog from './RequestPresentationDialog'
import VerificationTemplateDialog from './VerificationTemplateDialog'
import VerificationTemplatesPanel from './VerificationTemplatesPanel'
import VerifierCard from './VerifierCard'
import VerifierFormDialog from './VerifierFormDialog'
import { getErrorMessage } from '@/features/oid4vc/utils/lifecycle'
import { toast } from 'sonner'
import { useAppSelector } from '@/lib/hooks'
import { useVerificationData } from './useVerificationData'

interface Confirmation {
  title: string
  description: string
  done: string
  action: () => Promise<unknown>
}

type Editing<T> = { item?: T } | null

export default function VerificationLifecycle(): JSX.Element {
  const orgId = useAppSelector((state) => state.organization.orgId)
  const orgName = useAppSelector((state) => state.organization.orgInfo?.name)
  const data = useVerificationData(orgId)
  const { verifier } = data

  const [verifierOpen, setVerifierOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] =
    useState<Editing<IVerificationTemplate>>(null)
  const [requesting, setRequesting] = useState<IVerificationTemplate>()
  const [viewing, setViewing] = useState<IVerificationSession>()
  const [confirm, setConfirm] = useState<Confirmation | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string>()

  const run = async (
    action: () => Promise<unknown>,
    done: string,
    close: () => void,
  ): Promise<void> => {
    setBusy(true)
    setFormError(undefined)
    try {
      await action()
      toast.success(done)
      close()
      await data.reload()
    } catch (caught) {
      setFormError(getErrorMessage(caught, 'Something went wrong'))
    } finally {
      setBusy(false)
    }
  }

  const saveVerifier = (payload: IVerifierPayload): void => {
    run(
      async () => {
        if (verifier) {
          return updateVerifier(orgId, verifier.id, payload)
        }
        return createVerifier(orgId, payload)
      },
      verifier ? 'Verifier updated' : 'Verifier created',
      () => setVerifierOpen(false),
    )
  }

  const saveTemplate = (payload: IVerificationTemplatePayload): void => {
    const current = editingTemplate?.item
    run(
      async () => {
        if (current) {
          return updateVerificationTemplate(orgId, current.id, payload)
        }
        return createVerificationTemplate(orgId, payload)
      },
      current ? 'Template saved' : 'Template created',
      () => setEditingTemplate(null),
    )
  }

  const confirmAction = async (): Promise<void> => {
    if (!confirm) {
      return
    }
    setBusy(true)
    try {
      await confirm.action()
      toast.success(confirm.done)
      setConfirm(null)
      await data.reload()
    } catch (caught) {
      toast.error(getErrorMessage(caught, 'Something went wrong'))
    } finally {
      setBusy(false)
    }
  }

  const askDeleteVerifier = (): void => {
    if (!verifier) {
      return
    }
    setConfirm({
      title: 'Delete this verifier?',
      description: `${verifier.publicVerifierId} stops answering wallets, so open requests can no longer be completed. You can set up a new verifier afterwards.`,
      done: 'Verifier deleted',
      action: () => deleteVerifier(orgId, verifier.id),
    })
  }

  const askDeleteTemplate = (template: IVerificationTemplate): void =>
    setConfirm({
      title: 'Delete this template?',
      description: `${template.name} is deleted. Requests already sent with it are not affected.`,
      done: 'Template deleted',
      action: () => deleteVerificationTemplate(orgId, template.id),
    })

  return (
    <div className="animate-fade-in-up mx-8 space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            OID4VC verification
          </h2>
          <p className="text-muted-foreground">
            Ask holders to present credentials with OpenID4VP, and see what they
            disclosed.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="gap-1.5"
          disabled={data.loading}
          onClick={() => data.reload()}
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {data.error && <p className="text-destructive text-sm">{data.error}</p>}

      {data.loading && (
        <div className="flex justify-center py-12">
          <Loader size={28} />
        </div>
      )}

      {!data.loading && !verifier && (
        <Card className="p-10 text-center">
          <p className="text-lg font-medium">No verifier yet</p>
          <p className="text-muted-foreground mt-1 text-sm">
            Set up your organization&apos;s verifier to request presentations.
          </p>
          <Button
            type="button"
            className="mx-auto mt-5 w-fit gap-1.5"
            onClick={() => {
              setFormError(undefined)
              setVerifierOpen(true)
            }}
          >
            <Plus className="h-4 w-4" />
            Set up verifier
          </Button>
        </Card>
      )}

      {!data.loading && verifier && (
        <VerifierCard
          verifier={verifier}
          onEdit={() => {
            setFormError(undefined)
            setVerifierOpen(true)
          }}
          onDelete={askDeleteVerifier}
        />
      )}

      {!data.loading && (
        <Tabs defaultValue="templates">
          <TabsList>
            <TabsTrigger value="templates">
              Templates ({data.templates.length})
            </TabsTrigger>
            <TabsTrigger value="requests" disabled={!verifier}>
              Requests ({data.sessions.length})
            </TabsTrigger>
          </TabsList>
          <VerificationTemplatesPanel
            loading={false}
            templates={data.templates}
            canRequest={Boolean(verifier)}
            onNew={() => {
              setFormError(undefined)
              setEditingTemplate({})
            }}
            onRequest={setRequesting}
            onEdit={(item) => {
              setFormError(undefined)
              setEditingTemplate({ item })
            }}
            onDelete={askDeleteTemplate}
          />
          <PresentationRequestsPanel
            loading={data.sessionsLoading}
            sessions={data.sessions}
            onRefresh={() => data.reloadSessions()}
            onView={setViewing}
          />
        </Tabs>
      )}

      <VerifierFormDialog
        open={verifierOpen}
        verifier={verifier}
        defaultName={orgName}
        busy={busy}
        error={formError}
        onOpenChange={setVerifierOpen}
        onSubmit={saveVerifier}
      />
      <VerificationTemplateDialog
        open={editingTemplate !== null}
        template={editingTemplate?.item}
        issuanceTemplates={data.issuanceTemplates}
        busy={busy}
        error={formError}
        onOpenChange={(open) => !open && setEditingTemplate(null)}
        onSubmit={saveTemplate}
      />
      <RequestPresentationDialog
        open={Boolean(requesting)}
        orgId={orgId}
        verifier={verifier}
        template={requesting}
        onOpenChange={(open) => {
          if (!open) {
            setRequesting(undefined)
            data.reloadSessions()
          }
        }}
        onCreated={() => data.reloadSessions()}
      />
      <PresentationDetailsDialog
        orgId={orgId}
        session={viewing}
        onClose={() => setViewing(undefined)}
      />
      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title ?? ''}
        description={confirm?.description ?? ''}
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={confirmAction}
        onCancel={() => setConfirm(null)}
      />
    </div>
  )
}
