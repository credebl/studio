const DID_PATTERN = /^did:[a-z0-9]+:\S+$/

/**
 * Checks the holder DID typed on the issuance form. The field is optional, so
 * an empty value is fine.
 *
 * The holder needs this DID as `credentialSubject.id` to present the credential
 * later. did:peer is refused on purpose: its verification method ids are
 * relative (`#key-1`), and the agent cannot sign a presentation with them.
 */
export const holderDidError = (
  value: string | undefined,
): string | undefined => {
  const did = value?.trim() ?? ''
  if (did === '') {
    return undefined
  }
  if (!DID_PATTERN.test(did)) {
    return 'Enter a valid DID, for example did:key:z6Mk...'
  }
  if (did.startsWith('did:peer:')) {
    return 'did:peer cannot be used here. Use a did:key or did:web of the holder.'
  }

  return undefined
}

/** Puts the holder DID first in the credential subject, when one was given. */
export const withSubjectId = <T extends Record<string, unknown>>(
  subject: T | undefined,
  holderDid: string | undefined,
): T | (T & { id: string }) => {
  const attributes = subject ?? ({} as T)
  const did = holderDid?.trim()
  if (!did) {
    return attributes
  }

  return { id: did, ...attributes }
}
