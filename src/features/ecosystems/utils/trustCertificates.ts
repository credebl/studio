import { UploadedFileError, certificatesFromFile } from '@/utils/pemFiles'

import { X509Certificate } from '@peculiar/x509'

/**
 * Turns what a lead pastes or uploads into the base64 DER strings the trust
 * service stores, and describes stored certificates for the trust list table.
 */

export interface CertificateSummary {
  subject: string
  issuer: string
  commonName?: string
  notAfter: Date
  isCa: boolean
}

const PEM_BODY =
  /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/g

const pemToBase64 = (pem: string): string =>
  pem.replace(/-----(BEGIN|END) CERTIFICATE-----/g, '').replace(/\s+/g, '')

const isBase64 = (text: string): boolean =>
  /^[A-Za-z0-9+/]+={0,2}$/.test(text) && text.length % 4 === 0

/** Base64 DER of `text`, if it parses as a certificate. */
const checked = (base64: string): string => {
  try {
    // eslint-disable-next-line no-new
    new X509Certificate(base64)
  } catch {
    throw new UploadedFileError('This is not a valid X.509 certificate')
  }
  return base64
}

/**
 * Certificates in pasted text: one or more PEM blocks, or a single base64 DER
 * string.
 */
export function certificatesFromText(text: string): string[] {
  const trimmed = text.trim()
  if (!trimmed) {
    throw new UploadedFileError('Paste a certificate')
  }
  if (/PRIVATE KEY-----/.test(trimmed)) {
    throw new UploadedFileError(
      'This is a private key. Paste only the certificate.',
    )
  }
  const blocks = Array.from(trimmed.matchAll(PEM_BODY), (match) =>
    match[1].replace(/\s+/g, ''),
  )
  if (blocks.length > 0) {
    return blocks.map(checked)
  }
  const compact = trimmed.replace(/\s+/g, '')
  if (!isBase64(compact)) {
    throw new UploadedFileError(
      'Paste a PEM certificate (-----BEGIN CERTIFICATE-----) or its base64 DER',
    )
  }
  return [checked(compact)]
}

/** Certificates in an uploaded PEM or DER file, as base64 DER. */
export function certificatesFromUpload(
  name: string,
  bytes: Uint8Array,
): string[] {
  return certificatesFromFile(name, bytes).map((pem) =>
    checked(pemToBase64(pem)),
  )
}

const commonNameOf = (name: string): string | undefined =>
  /(?:^|,\s*)CN=([^,]+)/.exec(name)?.[1]?.trim()

/** What the table shows for a stored certificate; null if it does not parse. */
export function summarizeCertificate(
  base64: string,
): CertificateSummary | null {
  try {
    const certificate = new X509Certificate(base64.replace(/\s+/g, ''))
    const constraints = certificate.getExtension('2.5.29.19') as {
      ca?: boolean
    } | null
    return {
      subject: certificate.subject,
      issuer: certificate.issuer,
      commonName: commonNameOf(certificate.subject),
      notAfter: certificate.notAfter,
      isCa: Boolean(constraints?.ca),
    }
  } catch {
    return null
  }
}

/** A date as `11 Dec 2026`, the same for every viewer. */
export const formatDay = (date: Date | string): string =>
  new Date(date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
