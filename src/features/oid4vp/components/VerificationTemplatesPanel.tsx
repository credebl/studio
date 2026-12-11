'use client'

import { Pencil, Plus, Send, Trash2 } from 'lucide-react'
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
import { IVerificationTemplate } from '@/features/oid4vp/types'
import { JSX } from 'react'
import Loader from '@/components/Loader'
import { SIGNER_OPTIONS } from './VerificationTemplateDialog'
import { TabsContent } from '@/components/ui/tabs'
import { formatDate } from '@/features/oid4vc/utils/lifecycle'

interface VerificationTemplatesPanelProps {
  loading: boolean
  templates: IVerificationTemplate[]
  canRequest: boolean
  onNew: () => void
  onRequest: (template: IVerificationTemplate) => void
  onEdit: (template: IVerificationTemplate) => void
  onDelete: (template: IVerificationTemplate) => void
}

const credentialsOf = (template: IVerificationTemplate): string =>
  (template.templateJson?.dcql?.query?.credentials ?? [])
    .map((credential) => credential.format)
    .join(', ') || '—'

const signerLabel = (template: IVerificationTemplate): string =>
  SIGNER_OPTIONS.find((option) => option.value === template.signerOption)
    ?.label ?? template.signerOption

export default function VerificationTemplatesPanel({
  loading,
  templates,
  canRequest,
  onNew,
  onRequest,
  onEdit,
  onDelete,
}: VerificationTemplatesPanelProps): JSX.Element {
  return (
    <TabsContent value="templates" className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h4 className="text-lg font-semibold">Verification templates</h4>
          <p className="text-muted-foreground text-sm">
            The credentials and claims you ask holders to present.
          </p>
        </div>
        <Button type="button" size="sm" className="gap-1.5" onClick={onNew}>
          <Plus className="h-3.5 w-3.5" />
          New template
        </Button>
      </div>

      {loading && (
        <div className="flex justify-center py-8">
          <Loader size={22} />
        </div>
      )}
      {!loading && templates.length === 0 && (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground text-sm">
            No verification templates yet.
          </p>
        </Card>
      )}
      {!loading && templates.length > 0 && (
        <Card className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Credential formats</TableHead>
                <TableHead>Signer</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {templates.map((template) => (
                <TableRow key={template.id}>
                  <TableCell className="font-medium">{template.name}</TableCell>
                  <TableCell>{credentialsOf(template)}</TableCell>
                  <TableCell>{signerLabel(template)}</TableCell>
                  <TableCell>
                    {formatDate(
                      template.lastChangedDateTime ?? template.createDateTime,
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="gap-1.5"
                        disabled={!canRequest}
                        title={
                          canRequest ? undefined : 'Set up the verifier first'
                        }
                        onClick={() => onRequest(template)}
                      >
                        <Send className="h-3.5 w-3.5" />
                        Request
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${template.name}`}
                        onClick={() => onEdit(template)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        aria-label={`Delete ${template.name}`}
                        onClick={() => onDelete(template)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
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
