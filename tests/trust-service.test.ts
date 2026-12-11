import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import {
  BasicConstraintsExtension,
  X509CertificateGenerator,
} from '@peculiar/x509'
import {
  TrustServiceError,
  addCertificate,
  createTrustedEntity,
  isTrustServiceConfigured,
  listEcosystemOrganizations,
  listTrustedEntities,
  trustListUrl,
} from '@/app/api/trustService'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  certificatesFromText,
  certificatesFromUpload,
  summarizeCertificate,
} from '@/features/ecosystems/utils/trustCertificates'
import { instance } from '@/services/axiosIntercepter'

const ECOSYSTEM = '1b997500-392b-4689-91e6-d54352b0ee7f'
const originalAdapter = instance.defaults.adapter
const requests: InternalAxiosRequestConfig[] = []

function respond(status: number, data: unknown): void {
  instance.defaults.adapter = async (
    config: InternalAxiosRequestConfig,
  ): Promise<AxiosResponse> => {
    requests.push(config)
    const response: AxiosResponse = {
      data,
      status,
      statusText: '',
      headers: {},
      config,
    }
    if (status >= 400) {
      const error = Object.assign(new Error(`status ${status}`), {
        isAxiosError: true,
        response,
        config,
      })
      throw error
    }
    return response
  }
}

afterEach(() => {
  instance.defaults.adapter = originalAdapter
  requests.length = 0
  vi.unstubAllEnvs()
})

describe('trust service client', () => {
  it('is off until a URL is configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_TRUST_SERVICE_URL', '')
    expect(isTrustServiceConfigured()).toBe(false)
    await expect(listTrustedEntities(ECOSYSTEM)).rejects.toThrow(
      'The trust service is not configured',
    )
  })

  it('calls the trust service, not the platform, scoped to the ecosystem', async () => {
    vi.stubEnv('NEXT_PUBLIC_TRUST_SERVICE_URL', 'https://trust.test/')
    respond(200, [])
    await listTrustedEntities(ECOSYSTEM)
    expect(requests[0].method).toBe('get')
    expect(requests[0].url).toBe(
      `https://trust.test/api/trusted-entities?ecosystemId=${ECOSYSTEM}`,
    )
  })

  it('sends the entity and certificate bodies the service expects', async () => {
    vi.stubEnv('NEXT_PUBLIC_TRUST_SERVICE_URL', 'https://trust.test')
    respond(201, {})
    await createTrustedEntity(ECOSYSTEM, {
      name: 'Animo',
      code: 'ANIMO001',
      roles: ['verifier'],
      status: 'active',
      isExternal: true,
    })
    await addCertificate(ECOSYSTEM, 'entity-1', 'MIIB')
    expect(JSON.parse(requests[0].data)).toEqual({
      name: 'Animo',
      code: 'ANIMO001',
      roles: ['verifier'],
      status: 'active',
      isExternal: true,
    })
    expect(JSON.parse(requests[1].data)).toEqual({
      certificateData: 'MIIB',
      status: 'active',
      entityId: 'entity-1',
    })
  })

  it("shows the service's own error message", async () => {
    vi.stubEnv('NEXT_PUBLIC_TRUST_SERVICE_URL', 'https://trust.test')
    respond(409, { error: "A trusted entity with code 'X' already exists" })
    await expect(listTrustedEntities(ECOSYSTEM)).rejects.toEqual(
      new TrustServiceError(
        "A trusted entity with code 'X' already exists",
        409,
      ),
    )
  })

  it('joins request check issues into one message', async () => {
    vi.stubEnv('NEXT_PUBLIC_TRUST_SERVICE_URL', 'https://trust.test')
    respond(400, {
      success: false,
      error: {
        name: 'ZodError',
        issues: [
          { message: 'Code is required' },
          { message: 'At least one role is required' },
        ],
      },
    })
    await expect(listTrustedEntities(ECOSYSTEM)).rejects.toThrow(
      'Code is required. At least one role is required',
    )
  })

  it('explains a 403 without a body as lead-only', async () => {
    vi.stubEnv('NEXT_PUBLIC_TRUST_SERVICE_URL', 'https://trust.test')
    respond(403, undefined)
    await expect(listTrustedEntities(ECOSYSTEM)).rejects.toThrow(
      'Only the ecosystem lead can change the trust list',
    )
  })

  it('reads the ecosystem organizations array', async () => {
    vi.stubEnv('NEXT_PUBLIC_TRUST_SERVICE_URL', 'https://trust.test')
    respond(200, [{ id: 'org-1', name: 'Org', role: 'Ecosystem Lead' }])
    await expect(listEcosystemOrganizations(ECOSYSTEM)).resolves.toEqual([
      { id: 'org-1', name: 'Org', role: 'Ecosystem Lead' },
    ])
    expect(requests[0].url).toBe(
      `https://trust.test/api/users/ecosystem/${ECOSYSTEM}/orgs`,
    )
  })

  it('builds the public trust list URL', () => {
    vi.stubEnv('NEXT_PUBLIC_TRUST_SERVICE_URL', 'https://trust.test')
    expect(trustListUrl(ECOSYSTEM)).toBe(
      `https://trust.test/api/x509-certificates/trust-list?ecosystemId=${ECOSYSTEM}`,
    )
  })
})

describe('trust list certificates', () => {
  let der = new Uint8Array()
  let base64 = ''
  let pem = ''

  beforeAll(async () => {
    const keys = await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify'],
    )
    const certificate = await X509CertificateGenerator.createSelfSigned({
      serialNumber: '01',
      name: 'CN=Trust Test Issuer,C=IN',
      notBefore: new Date('2026-01-01T00:00:00Z'),
      notAfter: new Date('2029-12-31T00:00:00Z'),
      signingAlgorithm: { name: 'ECDSA', hash: 'SHA-256' },
      keys,
      extensions: [new BasicConstraintsExtension(true, undefined, true)],
    })
    der = new Uint8Array(certificate.rawData)
    base64 = Buffer.from(der).toString('base64')
    pem = certificate.toString('pem')
  })

  it('reads a pasted PEM block as base64 DER', () => {
    expect(certificatesFromText(`\n${pem}\n`)).toEqual([base64])
  })

  it('reads several PEM blocks', () => {
    expect(certificatesFromText(`${pem}\n${pem}`)).toEqual([base64, base64])
  })

  it('reads pasted base64 DER, even wrapped', () => {
    const wrapped = base64.match(/.{1,64}/g)?.join('\n') ?? ''
    expect(certificatesFromText(wrapped)).toEqual([base64])
  })

  it('rejects private keys and text that is not a certificate', () => {
    expect(() =>
      certificatesFromText(
        '-----BEGIN PRIVATE KEY-----\nMIIB\n-----END PRIVATE KEY-----',
      ),
    ).toThrow('This is a private key')
    expect(() => certificatesFromText('hello')).toThrow('Paste a PEM')
    expect(() => certificatesFromText('QUJDRA==')).toThrow(
      'not a valid X.509 certificate',
    )
    expect(() => certificatesFromText('  ')).toThrow('Paste a certificate')
  })

  it('reads uploaded DER and PEM files', () => {
    expect(certificatesFromUpload('issuer.der', der)).toEqual([base64])
    expect(
      certificatesFromUpload('issuer.pem', new TextEncoder().encode(pem)),
    ).toEqual([base64])
  })

  it('summarizes a stored certificate', () => {
    expect(summarizeCertificate(base64)).toMatchObject({
      commonName: 'Trust Test Issuer',
      notAfter: new Date('2029-12-31T00:00:00Z'),
      isCa: true,
    })
    expect(summarizeCertificate('not a certificate')).toBeNull()
  })
})
