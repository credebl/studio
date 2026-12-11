import {
  claimLinesOf,
  claimOptionsOf,
  credentialQueryOf,
  disclosedCredentials,
  failureText,
  parseClaimLines,
  queryIdOf,
  selectionFromTemplate,
  selectionProblem,
  selectionsOf,
  templateJsonOf,
  w3cTypeOf,
} from '@/features/oid4vp/utils/dcql'
import { describe, expect, it } from 'vitest'
import { ITemplate } from '@/app/oid4vc/interface/interface'
import { IVerificationTemplate } from '@/features/oid4vp/types'
import { errorMessageOf } from '@/services/apiRequests'

/* eslint-disable camelcase */

const sdJwtTemplate: ITemplate = {
  id: 't1',
  name: 'Employee badge',
  format: 'dc+sd-jwt',
  attributes: {
    vct: 'https://example.test/EmployeeBadge',
    attributes: [
      { key: 'name', value_type: 'string', mandatory: true },
      { key: 'role', value_type: 'string' },
      {
        key: 'address',
        value_type: 'object',
        children: [{ key: 'city', value_type: 'string', mandatory: true }],
      },
    ],
  },
}

const mdocTemplate: ITemplate = {
  id: 't2',
  name: 'Driving licence',
  format: 'mso_mdoc',
  attributes: {
    doctype: 'org.iso.18013.5.1.mDL',
    namespaces: [
      {
        namespace: 'org.iso.18013.5.1',
        attributes: [
          { key: 'family_name', value_type: 'string', mandatory: true },
          { key: 'portrait', value_type: 'image' },
        ],
      },
    ],
  },
}

const w3cTemplate: ITemplate = {
  id: 't3',
  name: 'Degree',
  format: 'jwt_vc_json-ld',
  attributes: {
    vct: 'https://example.test/credentials/UniversityDegree',
    attributes: [{ key: 'degree', value_type: 'string', mandatory: true }],
  },
}

describe('OID4VP DCQL helpers', () => {
  it('lists the claims of each kind of credential template', () => {
    expect(claimOptionsOf(sdJwtTemplate).map((option) => option.path)).toEqual([
      ['name'],
      ['role'],
      ['address', 'city'],
    ])
    expect(claimOptionsOf(mdocTemplate).map((option) => option.path)).toEqual([
      ['org.iso.18013.5.1', 'family_name'],
      ['org.iso.18013.5.1', 'portrait'],
    ])
    expect(claimOptionsOf(w3cTemplate).map((option) => option.path)).toEqual([
      ['credentialSubject', 'degree'],
    ])
  })

  it('builds DCQL credential queries that match what the platform issues', () => {
    const sdJwt = selectionFromTemplate(sdJwtTemplate)
    expect(credentialQueryOf(sdJwt)).toEqual({
      id: 'employee_badge',
      format: 'dc+sd-jwt',
      meta: { vct_values: ['https://example.test/EmployeeBadge'] },
      require_cryptographic_holder_binding: true,
      claims: [{ path: ['name'] }, { path: ['address', 'city'] }],
    })

    expect(credentialQueryOf(selectionFromTemplate(mdocTemplate))).toEqual({
      id: 'driving_licence',
      format: 'mso_mdoc',
      meta: { doctype_value: 'org.iso.18013.5.1.mDL' },
      require_cryptographic_holder_binding: true,
      claims: [
        { path: ['org.iso.18013.5.1', 'family_name'], intent_to_retain: false },
      ],
    })

    expect(credentialQueryOf(selectionFromTemplate(w3cTemplate))).toEqual({
      id: 'degree',
      format: 'jwt_vc_json',
      meta: { type_values: [['VerifiableCredential', 'UniversityDegree']] },
      require_cryptographic_holder_binding: true,
      claims: [{ path: ['credentialSubject', 'degree'] }],
    })
  })

  it('matches Data Integrity credentials on expanded type IRIs', () => {
    const ldpTemplate: ITemplate = { ...w3cTemplate, format: 'ldp_vc' }
    const selection = selectionFromTemplate(ldpTemplate)
    expect(selection.type).toBe('')
    expect(selectionProblem(selection)).toBeNull()
    expect(credentialQueryOf(selection).meta).toEqual({
      type_values: [
        ['https://www.w3.org/2018/credentials#VerifiableCredential'],
      ],
    })
    expect(
      credentialQueryOf({ ...selection, type: 'https://example.test#Degree' })
        .meta,
    ).toEqual({
      type_values: [
        [
          'https://www.w3.org/2018/credentials#VerifiableCredential',
          'https://example.test#Degree',
        ],
      ],
    })
    const template: IVerificationTemplate = {
      id: 'v2',
      name: 'Member',
      signerOption: 'DID',
      templateJson: templateJsonOf([selection]),
    }
    expect(selectionsOf(template)).toEqual([selection])
  })

  it('makes unique DCQL ids and reads the W3C type from the vct', () => {
    expect(queryIdOf('Employee badge (v2)')).toBe('employee_badge_v2')
    expect(queryIdOf('Badge', ['badge', 'badge_2'])).toBe('badge_3')
    expect(queryIdOf('***')).toBe('credential')
    expect(w3cTypeOf('https://example.test/a/Degree')).toBe('Degree')
    expect(w3cTypeOf('Degree')).toBe('Degree')
  })

  it('parses custom claim lines per format and back', () => {
    expect(parseClaimLines('name\n address.city \n', 'dc+sd-jwt')).toEqual([
      ['name'],
      ['address', 'city'],
    ])
    expect(
      parseClaimLines('org.iso.18013.5.1:age_over_18', 'mso_mdoc'),
    ).toEqual([['org.iso.18013.5.1', 'age_over_18']])
    expect(parseClaimLines('degree', 'ldp_vc')).toEqual([
      ['credentialSubject', 'degree'],
    ])
    expect(
      claimLinesOf([['org.iso.18013.5.1', 'age_over_18']], 'mso_mdoc'),
    ).toBe('org.iso.18013.5.1:age_over_18')
    expect(claimLinesOf([['credentialSubject', 'degree']], 'ldp_vc')).toBe(
      'degree',
    )
  })

  it('explains incomplete selections', () => {
    const selection = selectionFromTemplate(mdocTemplate)
    expect(selectionProblem(selection)).toBeNull()
    expect(selectionProblem({ ...selection, type: ' ' })).toBe(
      'Enter the doctype',
    )
    expect(selectionProblem({ ...selection, claims: [] })).toBe(
      'Request at least one claim',
    )
    expect(
      selectionProblem({ ...selection, claims: [['given_name']] }),
    ).toMatch(/namespace:element/)
  })

  it('reads a saved template back into the form when it can', () => {
    const selections = [
      selectionFromTemplate(sdJwtTemplate),
      selectionFromTemplate(w3cTemplate),
    ]
    const template: IVerificationTemplate = {
      id: 'v1',
      name: 'Onboarding',
      signerOption: 'DID',
      templateJson: templateJsonOf(selections),
    }
    expect(selectionsOf(template)).toEqual(selections)

    const withValues = templateJsonOf(selections)
    withValues.dcql.query.credentials[0].claims = [
      { path: ['name'], values: ['Alice'] },
    ]
    expect(selectionsOf({ ...template, templateJson: withValues })).toBeNull()
  })

  it('shows the disclosed claims of SD-JWT, mdoc and W3C presentations', () => {
    expect(
      disclosedCredentials([
        {
          pretty: {
            prettyClaims: {
              vct: 'https://example.test/EmployeeBadge',
              iss: 'did:key:z6Mk',
              cnf: {},
              name: 'Alice',
            },
          },
        },
        {
          pretty: {
            documents: [
              {
                doctype: 'org.iso.18013.5.1.mDL',
                issuerSignedNamespaces: [
                  [
                    'org.iso.18013.5.1',
                    [
                      ['family_name', 'Doe'],
                      ['base64:portrait', 'data:image/jpeg;base64,AA'],
                    ],
                  ],
                ],
              },
            ],
          },
        },
        {
          pretty: {
            verifiableCredential: [
              {
                vc: {
                  type: ['VerifiableCredential', 'UniversityDegree'],
                  credentialSubject: { id: 'did:key:z6Mh', degree: 'BSc' },
                },
              },
            ],
          },
        },
      ]),
    ).toEqual([
      {
        title: 'https://example.test/EmployeeBadge',
        claims: [['name', 'Alice']],
      },
      {
        title: 'org.iso.18013.5.1.mDL',
        claims: [
          ['family_name', 'Doe'],
          ['portrait', 'data:image/jpeg;base64,AA'],
        ],
      },
      {
        title: 'UniversityDegree',
        claims: [
          ['id', 'did:key:z6Mh'],
          ['degree', 'BSc'],
        ],
      },
    ])
  })

  it('decodes a JWT VC that a presentation carries as a compact JWT', () => {
    const encode = (value: object): string =>
      btoa(JSON.stringify(value)).replace(/=+$/, '')
    const jwt = `${encode({ alg: 'EdDSA' })}.${encode({
      vc: {
        type: ['VerifiableCredential', 'UniversityDegree'],
        credentialSubject: { degree: 'BSc Computer Science' },
      },
    })}.signature`

    expect(
      disclosedCredentials([{ pretty: { verifiableCredential: [jwt] } }]),
    ).toEqual([
      {
        title: 'UniversityDegree',
        claims: [['degree', 'BSc Computer Science']],
      },
    ])
  })

  it('keeps the readable part of a failed presentation message', () => {
    expect(
      failureText(
        '\t- employee_badge[0]: Status is not valid\n{\n  "error": "invalid_request"\n}',
      ),
    ).toBe('employee_badge[0]: Status is not valid')
    expect(failureText(undefined)).toBe('The presentation failed.')
  })

  it('shows the agent error the platform wraps in an Rpc Exception', () => {
    expect(
      errorMessageOf({
        statusCode: 500,
        message: 'Rpc Exception',
        error: {
          message: {
            statusCode: 400,
            message: 'Request failed with status code 400',
            error: { message: 'meta.type_values for ldp_vc must be IRIs' },
          },
        },
      }),
    ).toBe('meta.type_values for ldp_vc must be IRIs')
    expect(errorMessageOf({ message: 'OID4VP verifier not found.' })).toBe(
      'OID4VP verifier not found.',
    )
    expect(errorMessageOf({ message: 'Rpc Exception' })).toBe('Rpc Exception')
    expect(errorMessageOf(undefined)).toBeUndefined()
  })
})
