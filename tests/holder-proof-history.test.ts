import { describe, expect, it } from 'vitest'
import {
  mergeProofHistory,
  normalizeHolderPresentations,
  normalizeHolderProofs,
  verifierFromClientId,
} from '@/features/holder/normalize'
import { shortenIdentifier } from '@/features/holder/credential-details'

const mlDsaDid = `did:key:u${'A'.repeat(3460)}`

describe('holder proof history', () => {
  it('normalizes DIDComm proof records', () => {
    expect(
      normalizeHolderProofs([
        {
          id: 'proof-1',
          state: 'request-received',
          connectionId: 'conn-1',
          createdAt: '2026-12-01T10:00:00.000Z',
        },
      ]),
    ).toMatchObject([
      {
        id: 'proof-1',
        protocol: 'didcomm',
        state: 'request-received',
        verifier: 'conn-1',
        createdAt: '2026-12-01T10:00:00.000Z',
      },
    ])
  })

  it('normalizes OpenID4VP presentations and drops the client_id prefix', () => {
    expect(
      normalizeHolderPresentations([
        {
          id: 'pres-1',
          verifierClientId: `decentralized_identifier:${mlDsaDid}`,
          status: 'shared',
          verifierStatus: 200,
          credentialQueryIds: ['membership', 7],
          createDateTime: '2026-12-09T10:00:00.000Z',
        },
      ]),
    ).toMatchObject([
      {
        id: 'pres-1',
        protocol: 'oid4vp',
        state: 'shared',
        verifier: mlDsaDid,
        credentialQueryIds: ['membership'],
        createdAt: '2026-12-09T10:00:00.000Z',
      },
    ])
    expect(verifierFromClientId('x509_san_dns:verifier.example')).toBe(
      'verifier.example',
    )
    expect(verifierFromClientId('https://verifier.example')).toBe(
      'https://verifier.example',
    )
  })

  it('merges both protocols newest first', () => {
    const merged = mergeProofHistory(
      normalizeHolderProofs([
        { id: 'old', createdAt: '2026-11-01T00:00:00.000Z' },
        { id: 'undated' },
      ]),
      normalizeHolderPresentations([
        { id: 'new', status: 'shared', createDateTime: '2026-12-09T00:00:00Z' },
      ]),
    )

    expect(merged.map((proof) => proof.id)).toEqual(['new', 'old', 'undated'])
  })
})

describe('shortenIdentifier', () => {
  it('keeps short identifiers whole', () => {
    expect(shortenIdentifier('did:web:issuer.example')).toBe(
      'did:web:issuer.example',
    )
  })

  it('shortens an ML-DSA did:key to about 23 characters', () => {
    const short = shortenIdentifier(mlDsaDid)
    expect(short).toBe('did:key:uAAAAAAA…AAAAAA')
    expect(short.length).toBeLessThanOrEqual(25)
  })
})
