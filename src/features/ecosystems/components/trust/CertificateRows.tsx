'use client'

import { Plus, Trash2 } from 'lucide-react'
import {
  TrustCertificate,
  TrustStatus,
  TrustedEntity,
} from '@/app/api/trustService'
import { formatDay, summarizeCertificate } from '../../utils/trustCertificates'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ReactElement } from 'react'

/** When the certificate expires: the service's record, or the certificate's own date. */
export const expiryOf = (certificate: TrustCertificate): Date | null => {
  if (certificate.expiresAt) {
    return new Date(certificate.expiresAt)
  }
  return summarizeCertificate(certificate.certificateData)?.notAfter ?? null
}

export const isExpired = (certificate: TrustCertificate): boolean => {
  const expiry = expiryOf(certificate)
  return expiry !== null && expiry.getTime() < Date.now()
}

/** Whether agents read this certificate from the trust list now. */
export const isServed = (
  certificate: TrustCertificate,
  entity: TrustedEntity,
): boolean =>
  certificate.status === 'active' &&
  entity.status === 'active' &&
  !isExpired(certificate)

const badgeText = (
  certificate: TrustCertificate,
  served: boolean,
  expired: boolean,
): string => {
  if (served) {
    return 'In trust list'
  }
  if (expired) {
    return 'Expired'
  }
  return certificate.status === 'active' ? 'Entity not active' : 'Inactive'
}

interface CertificateRowsProps {
  entity: TrustedEntity
  certificates: TrustCertificate[]
  onAdd: () => void
  onStatus: (certificate: TrustCertificate, status: TrustStatus) => void
  onDelete: (certificate: TrustCertificate) => void
}

export function CertificateRows({
  entity,
  certificates,
  onAdd,
  onStatus,
  onDelete,
}: CertificateRowsProps): ReactElement {
  if (certificates.length === 0) {
    return (
      <div className="text-muted-foreground flex items-center gap-3 text-sm">
        No certificates, so agents do not trust anything {entity.name} signs.
        <Button variant="outline" size="sm" onClick={onAdd}>
          <Plus />
          Add certificate
        </Button>
      </div>
    )
  }
  return (
    <ul className="divide-y text-sm">
      {certificates.map((certificate) => {
        const summary = summarizeCertificate(certificate.certificateData)
        const expired = isExpired(certificate)
        const expiry = expiryOf(certificate)
        const served = isServed(certificate, entity)
        return (
          <li
            key={certificate.id}
            className="flex flex-wrap items-center justify-between gap-3 py-2"
          >
            <div className="min-w-0">
              <div className="font-medium break-words whitespace-normal">
                {summary?.commonName ??
                  summary?.subject ??
                  'Unreadable certificate'}
                {summary?.isCa && (
                  <Badge variant="outline" className="ml-2">
                    CA
                  </Badge>
                )}
              </div>
              <div className="text-muted-foreground text-xs break-words whitespace-normal">
                {summary && summary.issuer !== summary.subject && (
                  <>Issued by {summary.issuer} · </>
                )}
                {summary && summary.issuer === summary.subject && (
                  <>Self-signed · </>
                )}
                {expiry
                  ? `${expired ? 'Expired' : 'Expires'} ${formatDay(expiry)}`
                  : 'Expiry unknown'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={served ? 'default' : 'secondary'}>
                {badgeText(certificate, served, expired)}
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  onStatus(
                    certificate,
                    certificate.status === 'active' ? 'inactive' : 'active',
                  )
                }
              >
                {certificate.status === 'active' ? 'Deactivate' : 'Activate'}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive"
                aria-label="Delete certificate"
                onClick={() => onDelete(certificate)}
              >
                <Trash2 />
              </Button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
