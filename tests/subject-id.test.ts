import { describe, expect, it } from 'vitest'
import {
  holderDidError,
  withSubjectId,
} from '@/features/organization/connectionIssuance/utils/subjectId'

describe('holderDidError', () => {
  it('accepts an empty value, because the field is optional', () => {
    expect(holderDidError(undefined)).toBeUndefined()
    expect(holderDidError('')).toBeUndefined()
    expect(holderDidError('   ')).toBeUndefined()
  })

  it('accepts did:key and did:web', () => {
    expect(
      holderDidError(
        'did:key:z6MkrGkNop7xdUhkkoVzWP2gTMJZQto3x3AXCV2z8GbQYkR7',
      ),
    ).toBeUndefined()
    expect(holderDidError(' did:web:example.com ')).toBeUndefined()
  })

  it('rejects text that is not a DID', () => {
    expect(holderDidError('z6Mk123')).toMatch(/valid DID/)
    expect(holderDidError('did:key')).toMatch(/valid DID/)
    expect(holderDidError('did:key:abc def')).toMatch(/valid DID/)
  })

  it('rejects did:peer, which the agent cannot sign a presentation with', () => {
    expect(holderDidError('did:peer:1zQmP8MPuPT4')).toMatch(/did:peer/)
    expect(holderDidError('did:peer:2.Vz6Mk')).toMatch(/did:peer/)
  })
})

describe('withSubjectId', () => {
  const did = 'did:key:z6MkrGkNop7xdUhkkoVzWP2gTMJZQto3x3AXCV2z8GbQYkR7'

  it('puts the DID first and keeps the attributes', () => {
    expect(withSubjectId({ name: 'Ada' }, did)).toEqual({
      id: did,
      name: 'Ada',
    })
    expect(Object.keys(withSubjectId({ name: 'Ada' }, did))[0]).toBe('id')
  })

  it('trims the DID', () => {
    expect(withSubjectId({ name: 'Ada' }, `  ${did} `)).toEqual({
      id: did,
      name: 'Ada',
    })
  })

  it('leaves the subject untouched without a DID', () => {
    const subject = { name: 'Ada' }

    expect(withSubjectId(subject, undefined)).toBe(subject)
    expect(withSubjectId(subject, '  ')).toBe(subject)
  })

  it('copes with a missing attribute list', () => {
    expect(withSubjectId(undefined, did)).toEqual({ id: did })
    expect(withSubjectId(undefined, undefined)).toEqual({})
  })

  it('does not let an attribute named id lose to the field', () => {
    expect(withSubjectId({ id: 'custom', name: 'Ada' }, did)).toEqual({
      id: 'custom',
      name: 'Ada',
    })
  })
})
