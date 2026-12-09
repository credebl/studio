/* eslint-disable camelcase -- OID4VC wire metadata uses snake_case field names */
import {
  type ResolvedHolderOffer,
  getAllowedProofAlgorithms,
  toResolvedHolderOffer,
} from '@/lib/holderBinding'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createHolderDid, getHolderSession } from '@/lib/server/holder'
import { createDidAction } from '@/app/holder/actions'
import { isAllowedHolderDidKeyType } from '@/config/pqcPreview'
import { makeSession } from './helpers'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

vi.mock('@/lib/server/holder', () => ({
  createHolderDid: vi.fn(),
  createHolderDidImportSession: vi.fn(),
  getHolderSession: vi.fn(),
}))

const mlDsaOffer: ResolvedHolderOffer = {
  credentialOfferUri: 'openid-credential-offer://?credential_offer=abc',
  credentialsToRequest: ['badge-sdjwt'],
  issuerMetadata: {
    credentialConfigurationsSupported: {
      'badge-sdjwt': {
        format: 'dc+sd-jwt',
        cryptographic_binding_methods_supported: ['did:jwk', 'did:key'],
        proof_types_supported: {
          jwt: {
            proof_signing_alg_values_supported: [
              'ES256',
              'EdDSA',
              'ML-DSA-44',
              'ML-DSA-65',
              'ML-DSA-87',
            ],
          },
        },
      },
    },
  },
}

// Shape of the platform's resolve-credential-offer response (agent on Credo 0.7).
const badgeConfiguration = {
  format: 'dc+sd-jwt',
  cryptographic_binding_methods_supported: ['did:key', 'did:jwk'],
  credential_signing_alg_values_supported: ['ML-DSA-65'],
  proof_types_supported: {
    jwt: {
      proof_signing_alg_values_supported: [
        'ES256',
        'EdDSA',
        'RS256',
        'ML-DSA-44',
        'ML-DSA-65',
        'ML-DSA-87',
      ],
    },
  },
}

const resolveResponse = (
  where: 'offered' | 'known' | 'issuer',
): Record<string, unknown> => ({
  metadata: {
    credentialIssuer: {
      credential_issuer: 'https://issuer.example',
      ...(where === 'issuer'
        ? {
            credential_configurations_supported: {
              'badge-sdjwt': badgeConfiguration,
            },
          }
        : {}),
    },
    ...(where === 'known'
      ? { knownCredentialConfigurations: { 'badge-sdjwt': badgeConfiguration } }
      : {}),
  },
  ...(where === 'offered'
    ? { offeredCredentialConfigurations: { 'badge-sdjwt': badgeConfiguration } }
    : {}),
  credentialOfferPayload: { credential_configuration_ids: ['badge-sdjwt'] },
})

const formData = (values: Record<string, string>): FormData => {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value)
  }
  return data
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getHolderSession).mockResolvedValue(makeSession())
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('ML-DSA (post-quantum) preview in the holder wallet', () => {
  it('offers advertised ML-DSA proof algorithms after the classical ones when the preview is on', () => {
    vi.stubEnv('NEXT_PUBLIC_PQC_PREVIEW_ENABLED', 'true')

    expect(getAllowedProofAlgorithms(mlDsaOffer)).toEqual([
      'EdDSA',
      'ES256',
      'ML-DSA-44',
      'ML-DSA-65',
      'ML-DSA-87',
    ])
  })

  it('hides ML-DSA proof algorithms while the preview is off', () => {
    vi.stubEnv('NEXT_PUBLIC_PQC_PREVIEW_ENABLED', '')

    expect(getAllowedProofAlgorithms(mlDsaOffer)).toEqual(['EdDSA', 'ES256'])
  })

  it('allows ML-DSA holder DID keys only for a generated did:key or did:web', () => {
    vi.stubEnv('NEXT_PUBLIC_PQC_PREVIEW_ENABLED', 'true')

    expect(isAllowedHolderDidKeyType('ml-dsa-65', 'key', false)).toBe(true)
    expect(isAllowedHolderDidKeyType('ml-dsa-44', 'web', false)).toBe(true)
    expect(isAllowedHolderDidKeyType('ml-dsa-65', 'polygon', false)).toBe(false)
    expect(isAllowedHolderDidKeyType('ml-dsa-65', 'key', true)).toBe(false)
    expect(isAllowedHolderDidKeyType('ed25519', 'polygon', true)).toBe(true)
  })

  it('creates an ML-DSA holder did:key when the preview is on', async () => {
    vi.stubEnv('NEXT_PUBLIC_PQC_PREVIEW_ENABLED', 'true')
    vi.mocked(createHolderDid).mockResolvedValue({ did: 'did:key:u...' })

    const result = await createDidAction(
      null,
      formData({ method: 'key', keyType: 'ml-dsa-65' }),
    )

    expect(result).toMatchObject({ status: 'success' })
    expect(vi.mocked(createHolderDid).mock.calls[0][0]).toMatchObject({
      method: 'key',
      keyType: 'ml-dsa-65',
    })
  })

  it('refuses an ML-DSA holder DID while the preview is off', async () => {
    vi.stubEnv('NEXT_PUBLIC_PQC_PREVIEW_ENABLED', 'false')

    const result = await createDidAction(
      null,
      formData({ method: 'key', keyType: 'ml-dsa-65' }),
    )

    expect(result).toMatchObject({ status: 'error' })
    expect(createHolderDid).not.toHaveBeenCalled()
  })

  it.each(['offered', 'known', 'issuer'] as const)(
    'reads the proof algorithms from the platform resolve response (%s configurations)',
    (where) => {
      vi.stubEnv('NEXT_PUBLIC_PQC_PREVIEW_ENABLED', 'true')
      const offer = toResolvedHolderOffer(resolveResponse(where))

      expect(offer.credentialsToRequest).toEqual(['badge-sdjwt'])
      expect(getAllowedProofAlgorithms(offer)).toEqual([
        'EdDSA',
        'ES256',
        'RS256',
        'ML-DSA-44',
        'ML-DSA-65',
        'ML-DSA-87',
      ])
    },
  )
})
