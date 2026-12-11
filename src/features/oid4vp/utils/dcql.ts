import {
  CredentialFormat,
  ITemplate,
  ITemplateAttribute,
} from '@/app/oid4vc/interface/interface'
import {
  DcqlFormat,
  IDcqlClaim,
  IDcqlCredentialQuery,
  IPresentation,
  IVerificationTemplate,
  IVerificationTemplateJson,
  PresentationState,
} from '@/features/oid4vp/types'

/* eslint-disable camelcase */

export type ClaimPath = string[]

export interface ClaimOption {
  label: string
  path: ClaimPath
  mandatory?: boolean
}

export interface CredentialSelection {
  id: string
  format: DcqlFormat
  type: string
  claims: ClaimPath[]
}

export interface DisclosedCredential {
  title: string
  claims: [string, unknown][]
}

export const DCQL_FORMATS: { value: DcqlFormat; label: string }[] = [
  { value: 'dc+sd-jwt', label: 'SD-JWT VC (dc+sd-jwt)' },
  { value: 'mso_mdoc', label: 'ISO mdoc (mso_mdoc)' },
  { value: 'jwt_vc_json', label: 'W3C VC as JWT (jwt_vc_json)' },
  { value: 'ldp_vc', label: 'W3C VC with Data Integrity proof (ldp_vc)' },
]

const W3C_SUBJECT = 'credentialSubject'

// DCQL matches ldp_vc credentials on their expanded JSON-LD types. The
// platform issues them with only the W3C credentials context, which gives a
// custom type such as "Membership" no IRI, so Studio matches on the
// VerifiableCredential IRI and the requested claims, and adds a type only
// when it is given as a full IRI.
export const VC_TYPE_IRI =
  'https://www.w3.org/2018/credentials#VerifiableCredential'

const ABSOLUTE_IRI = /^[a-z][a-z0-9+.-]*:/i

export const dcqlFormatOf = (format: CredentialFormat): DcqlFormat => {
  if (format === 'jwt_vc_json-ld') {
    return 'jwt_vc_json'
  }
  return format
}

const isW3c = (format: DcqlFormat): boolean =>
  format === 'jwt_vc_json' || format === 'ldp_vc'

// The platform issues W3C credentials with the type named by the last segment
// of the template's vct, after "VerifiableCredential".
export const w3cTypeOf = (vct: string): string => {
  const trimmed = vct.trim()
  return trimmed.substring(trimmed.lastIndexOf('/') + 1)
}

// DCQL query ids allow only letters, digits, "_" and "-".
export const queryIdOf = (name: string, taken: string[] = []): string => {
  const base =
    name
      .trim()
      .replace(/[^A-Za-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .toLowerCase() || 'credential'
  let candidate = base
  for (let index = 2; taken.includes(candidate); index += 1) {
    candidate = `${base}_${index}`
  }
  return candidate
}

const attributeOptions = (
  attributes: ITemplateAttribute[] = [],
  prefix: ClaimPath = [],
): ClaimOption[] =>
  attributes.flatMap((attribute) => {
    const path = [...prefix, attribute.key]
    const label = attribute.display?.[0]?.name ?? attribute.key
    if (attribute.children?.length) {
      return attributeOptions(attribute.children, path)
    }
    return [{ label, path, mandatory: attribute.mandatory }]
  })

export const typeOfTemplate = (template: ITemplate): string => {
  const definition = template.attributes ?? {}
  if (template.format === 'mso_mdoc') {
    return definition.doctype ?? ''
  }
  if (template.format === 'dc+sd-jwt') {
    return definition.vct ?? ''
  }
  if (template.format === 'ldp_vc') {
    return ''
  }
  return w3cTypeOf(definition.vct ?? '')
}

export const claimOptionsOf = (template: ITemplate): ClaimOption[] => {
  const definition = template.attributes ?? {}
  if (template.format === 'mso_mdoc') {
    return (definition.namespaces ?? []).flatMap((namespace) =>
      attributeOptions(namespace.attributes).map((option) => ({
        ...option,
        path: [namespace.namespace, ...option.path],
      })),
    )
  }
  const prefix = isW3c(dcqlFormatOf(template.format)) ? [W3C_SUBJECT] : []
  return attributeOptions(definition.attributes, prefix)
}

export const selectionFromTemplate = (
  template: ITemplate,
  taken: string[] = [],
): CredentialSelection => ({
  id: queryIdOf(template.name, taken),
  format: dcqlFormatOf(template.format),
  type: typeOfTemplate(template),
  claims: claimOptionsOf(template)
    .filter((option) => option.mandatory)
    .map((option) => option.path),
})

const metaOf = (format: DcqlFormat, type: string): Record<string, unknown> => {
  if (format === 'mso_mdoc') {
    return { doctype_value: type }
  }
  if (format === 'dc+sd-jwt') {
    return { vct_values: [type] }
  }
  if (format === 'ldp_vc') {
    return {
      type_values: [
        ABSOLUTE_IRI.test(type) ? [VC_TYPE_IRI, type] : [VC_TYPE_IRI],
      ],
    }
  }
  return { type_values: [['VerifiableCredential', type]] }
}

const claimOf = (path: ClaimPath, format: DcqlFormat): IDcqlClaim => {
  if (format === 'mso_mdoc') {
    return { path, intent_to_retain: false }
  }
  return { path }
}

export const credentialQueryOf = (
  selection: CredentialSelection,
): IDcqlCredentialQuery => ({
  id: selection.id,
  format: selection.format,
  meta: metaOf(selection.format, selection.type.trim()),
  require_cryptographic_holder_binding: true,
  claims: selection.claims.map((path) => claimOf(path, selection.format)),
})

export const templateJsonOf = (
  selections: CredentialSelection[],
): IVerificationTemplateJson => ({
  dcql: { query: { credentials: selections.map(credentialQueryOf) } },
})

const typeOfQuery = (query: IDcqlCredentialQuery): string => {
  const meta = query.meta ?? {}
  if (typeof meta.doctype_value === 'string') {
    return meta.doctype_value
  }
  const vct = meta.vct_values
  if (Array.isArray(vct) && typeof vct[0] === 'string') {
    return vct[0]
  }
  const types = meta.type_values
  if (Array.isArray(types) && Array.isArray(types[0])) {
    const last = String((types[0] as unknown[]).at(-1) ?? '')
    return last === VC_TYPE_IRI ? '' : last
  }
  return ''
}

// Reads a template back into the form, or returns null when its query uses
// DCQL features the form cannot show (claim values, credential sets...).
export const selectionsOf = (
  template: IVerificationTemplate,
): CredentialSelection[] | null => {
  const query = template.templateJson?.dcql?.query
  if (!query?.credentials?.length || query.credential_sets) {
    return null
  }
  const selections = query.credentials.map((credential) => ({
    id: credential.id,
    format: credential.format,
    type: typeOfQuery(credential),
    claims: (credential.claims ?? []).map((claim) =>
      claim.path.map((segment) => String(segment)),
    ),
  }))
  const simple = query.credentials.every((credential) =>
    (credential.claims ?? []).every(
      (claim) =>
        !claim.values && claim.path.every((part) => typeof part === 'string'),
    ),
  )
  return simple ? selections : null
}

export const pathKey = (path: ClaimPath): string => JSON.stringify(path)

export const pathLabel = (path: ClaimPath, format: DcqlFormat): string => {
  if (format === 'mso_mdoc') {
    return path.slice(1).join('.')
  }
  const shown = isW3c(format) && path[0] === W3C_SUBJECT ? path.slice(1) : path
  return shown.join('.')
}

// Custom claims are typed one per line: "address.street" for SD-JWT and W3C,
// "namespace:element" for mdoc.
export const parseClaimLines = (
  text: string,
  format: DcqlFormat,
): ClaimPath[] =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      if (format === 'mso_mdoc') {
        const split = line.lastIndexOf(':')
        return split > 0
          ? [line.slice(0, split).trim(), line.slice(split + 1).trim()]
          : [line]
      }
      const parts = line.split('.').map((part) => part.trim())
      return isW3c(format) && parts[0] !== W3C_SUBJECT
        ? [W3C_SUBJECT, ...parts]
        : parts
    })

const claimLineOf = (path: ClaimPath, format: DcqlFormat): string => {
  if (format === 'mso_mdoc') {
    return path.join(':')
  }
  return pathLabel(path, format)
}

export const claimLinesOf = (claims: ClaimPath[], format: DcqlFormat): string =>
  claims.map((path) => claimLineOf(path, format)).join('\n')

export const selectionProblem = (
  selection: CredentialSelection,
): string | null => {
  if (!selection.type.trim() && selection.format !== 'ldp_vc') {
    return selection.format === 'mso_mdoc'
      ? 'Enter the doctype'
      : 'Enter the credential type'
  }
  if (selection.claims.length === 0) {
    return 'Request at least one claim'
  }
  if (
    selection.format === 'mso_mdoc' &&
    selection.claims.some((path) => path.length !== 2)
  ) {
    return 'mdoc claims need a namespace and an element, as namespace:element'
  }
  return null
}

export const STATE_INFO: Record<
  PresentationState,
  { label: string; tone: 'pending' | 'success' | 'failure' }
> = {
  RequestCreated: { label: 'Waiting for wallet', tone: 'pending' },
  RequestUriRetrieved: { label: 'Opened in wallet', tone: 'pending' },
  ResponseVerified: { label: 'Verified', tone: 'success' },
  Error: { label: 'Failed', tone: 'failure' },
}

export const isFinalState = (state?: PresentationState): boolean =>
  state === 'ResponseVerified' || state === 'Error'

const HIDDEN_CLAIMS = new Set([
  '_sd',
  '_sd_alg',
  'cnf',
  'iat',
  'nbf',
  'exp',
  'status',
])

const recordOf = (value: unknown): Record<string, unknown> => {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return {}
}

const visibleClaims = (claims: Record<string, unknown>): [string, unknown][] =>
  Object.entries(claims).filter(([key]) => !HIDDEN_CLAIMS.has(key))

const mdocCredentials = (
  pretty: Record<string, unknown>,
): DisclosedCredential[] =>
  (pretty.documents as unknown[]).map((document) => {
    const doc = recordOf(document)
    const namespaces = (doc.issuerSignedNamespaces ?? []) as [
      string,
      [string, unknown][],
    ][]
    return {
      title: String(doc.doctype ?? 'mdoc'),
      claims: namespaces.flatMap(([, entries]) =>
        entries.map(
          ([key, value]) =>
            [key.replace(/^base64:/, ''), value] as [string, unknown],
        ),
      ),
    }
  })

// A JWT VC arrives as a compact JWT; its payload holds the credential in `vc`.
const jwtPayloadOf = (jwt: string): Record<string, unknown> => {
  try {
    const part = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return recordOf(JSON.parse(atob(part)))
  } catch {
    return {}
  }
}

const w3cCredentials = (
  pretty: Record<string, unknown>,
): DisclosedCredential[] => {
  const credentials = pretty.verifiableCredential
  const list = Array.isArray(credentials) ? credentials : [credentials]
  return list.map((entry) => {
    const credential =
      typeof entry === 'string' ? jwtPayloadOf(entry) : recordOf(entry)
    const vc = recordOf(credential.vc ?? credential)
    const types = Array.isArray(vc.type) ? vc.type : []
    const subject = Array.isArray(vc.credentialSubject)
      ? vc.credentialSubject[0]
      : vc.credentialSubject
    return {
      title: String(types[types.length - 1] ?? 'Verifiable credential'),
      claims: visibleClaims(recordOf(subject)),
    }
  })
}

// Turns the agent's "pretty" presentations into claims to show: SD-JWT VCs
// (prettyClaims), mdoc device responses (documents) and W3C presentations
// (verifiableCredential).
export const disclosedCredentials = (
  presentations: IPresentation[] = [],
): DisclosedCredential[] =>
  presentations.flatMap((presentation) => {
    const pretty = recordOf(presentation.pretty)
    if (Array.isArray(pretty.documents)) {
      return mdocCredentials(pretty)
    }
    if (pretty.verifiableCredential) {
      return w3cCredentials(pretty)
    }
    const claims = recordOf(pretty.prettyClaims ?? recordOf(pretty.payload))
    return [
      {
        title: String(claims.vct ?? 'SD-JWT VC'),
        claims: visibleClaims(claims).filter(
          ([key]) => key !== 'vct' && key !== 'iss',
        ),
      },
    ]
  })

// The agent appends the raw OID4VP error object to its message; keep the
// readable part ("employee_badge[0]: … Status is not valid").
export const failureText = (message?: string): string => {
  const [readable] = (message ?? '').split(/\n\s*\{/)
  const text = readable.replace(/^[\s-]+/, '').trim()
  return text || 'The presentation failed.'
}

export const claimText = (value: unknown): string => {
  if (value === null || value === undefined) {
    return '—'
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}
