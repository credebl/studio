export const apiRoutes = {
  auth: {
    sendMail: '/auth/verification-mail',
    sinIn: '/auth/signin',
    signOut: '/auth/signout',
    verifyEmail: '/auth/verify',
    addDetails: '/auth/signup',
    passkeyUserDetails: '/users/password/',
    profile: '/profile',
    generateRegistration: 'auth/passkey/generate-registration',
    verifyRegistration: 'auth/passkey/verify-registration/',
    getDeviceList: 'auth/passkey/',
    updateDeviceName: 'auth/passkey',
    userUpdate: 'auth/passkey/user-details',
    fidoDevice: 'auth/passkey',
    fidoAuthentication: 'auth/passkey/authentication-options',
    fidoVerifyAuthentication: 'auth/passkey/verify-authentication/',
    resetPasswordEndpoint: 'auth/reset-password', // NOSONAR
    forgotPasswordEndpoint: 'auth/forgot-password', // NOSONAR
    resetPasswordPath: 'auth/password-reset', // NOSONAR
    refreshToken: '/auth/refresh-token',
    fetchSessionDetails: '/auth/sessionDetails',
    userSessions: '/auth/userId:/sessions',
    deleteSession: '/auth/sessionId:/sessions',
  },

  intents: {
    root: '/intent',
  },

  users: {
    userProfile: '/users/profile',
    // Holder accounts are refused by /users/profile; this returns their own profile.
    holderProfile: '/holder/profile',
    checkUser: '/users/',
    invitations: '/users/org-invitations',
    fetchUsers: '/users',
    update: '/users',
    recentActivity: '/users/activity',
    platformSettings: '/users/platform-settings',
  },

  Ecosystem: {
    ecosystems: '/ecosystem',
    ecosystemInvitationStatus: '/ecosystem/invitation/status',
    memberInvitations: '/ecosystem/invitations',
    inviteMember: '/ecosystem/invitation',
    ecosystemMembers: '/ecosystem/members',
    updateMemberStatus: '/ecosystem/member/status',
    deleteMember: '/ecosystem/member',
    ecosystemEnableStatus: '/ecosystem/status',
    root: '/ecosystem',
    usersInvitation: '/users/invitations',
    endorsements: {
      list: '/endorsement-transactions',
      createSchemaRequest: '/transaction/schema',
    },
  },

  geolocation: {
    root: '/geolocation',
    countries: '/countries',
    state: '/states',
    cities: '/cities',
  },

  schema: {
    create: '/schemas',
    getAll: '/schemas',
    getSchemaById: '/schemas',
    createCredentialDefinition: '/cred-defs',
    getCredDefBySchemaId: '/schemas',
  },
  Verification: {
    getAllRequestList: '/credentials/proofs',
    verifyCredential: '/proofs',
    oobProofRequest: '/proofs/oob',
    presentationVerification: '/proofs',
    proofRequestAttributesVerification: '/verified-proofs',
    verificationCredDef: '/verifiation/cred-defs',
  },

  organizations: {
    root: '/orgs',
    create: '/orgs',
    update: '/orgs',
    getAll: '/orgs',
    getById: '/orgs',
    getOrgDashboard: '/orgs/dashboard',
    invitations: '/invitations',
    orgRoles: '/orgs/roles',
    editUserROle: '/user-roles',
    didList: '/dids',
    createDid: '/agents/did',
    didImportSession: '/agents/did/import/session',
    importDidX509: '/agents/did/x509/import',
    primaryDid: '/primary-did',
    getOrgReferences: '/activity-count',
    deleteOrganization: '/deleteorganizations',
    deleteVerifications: '/verification-records',
    deleteIssaunce: '/issuance-records',
    deleteConnections: '/connections',
    getAllPlatformOrgs: '/orgs/:orgId/get-all-platform-organisations',
  },
  connection: {
    create: '/connections',
  },

  Issuance: {
    getIssuedCredentials: '/credentials',
    getAllConnections: '/connections',
    issueCredential: '/credentials/offer',
    issueOobEmailCredential: '/credentials/oob/email',
    bulk: {
      credefList: '/credentials/bulk/template',
      uploadCsv: '/bulk/upload',
      preview: '/preview',
      bulk: '/bulk',
      files: '/bulk/files',
      filesData: '/bulk/file-data',
      retry: '/retry/bulk',
    },
    download: '/credentials/bulk/template',
  },

  Platform: {
    getAllSchemaFromPlatform: '/platform/schemas',
    getLedgers: '/platform/ledgers',
    getLedgerPlatformUrl: '/platform/network/url/',
  },
  Public: {
    organizations: '/orgs/public-profile',
    organizationDetails: '/orgs/public-profiles',
  },
  Agent: {
    checkAgentHealth: '/agents/health',
    agentDedicatedSpinup: '/agents/spinup',
    agentSharedSpinup: '/agents/wallet',
    getLedgerConfig: '/agents/ledgerConfig',
    createPolygonKeys: '/agents/polygon/create-keys',
    setAgentConfig: '/agents/configure',
    deleteWallet: '/agents/wallet',
  },

  oid4vc: {
    createIssuer: '/oid4vc/issuers',
    issuers: '/oid4vc/issuers',
    issuerTemplates: '/oid4vc',
    credentialOffers: '/oid4vc/credential-offer',
    createOffer: '/oid4vc',
    deleteOffer: '/oid4vc',
    revokeCredential: '/openid4vc/issuance-sessions',
  },

  setting: {
    setting: '/client_credentials',
  },

  // Holder cloud-wallet endpoints shipped in platform v2.3.0. They are
  // user-scoped and must never be called with an orgId.
  cloudWallet: {
    createWallet: '/create-wallet',
    did: '/did',
    didImportSession: '/did/import/session',
    connectionInvitation: '/connections/invitation',
    connection: '/connection',
    connections: '/connections',
    receiveInvitation: '/receive-invitation-url',
    acceptOffer: '/accept-offer',
    proofs: '/proofs',
    proof: '/proofs',
    acceptProof: '/proofs/accept-request',
    credentials: '/credential',
    credential: '/credential',
    sdJwtCredentials: '/holder/sd-jwt-vcs',
    mdocCredentials: '/holder/mdoc-vcs',
    w3cCredentials: '/holder/w3c-vcs',
    decodeMdoc: '/holder/mdoc-vcs/decode',
    decodeSdJwt: '/holder/decode-sdjwt',
    deleteCredential: '/holder/credential',
    resolveCredentialOffer: '/oid4vc/holder/resolve-credential-offer',
    authorizationRequest: '/oid4vc/holder/authorization-request',
    requestCredential: '/oid4vc/holder/request-credential',
    holderPrimaryDid: '/oid4vc/holder/primary-did',
    resolveProofRequest: '/oid4vc/holder/resolve-proof-request',
    acceptProofRequest: '/oid4vc/holder/accept-proof-request',
    oid4vpPresentations: '/oid4vc/holder/presentations',
  },

  // Platform-admin (operator) endpoints. All of these are protected by the
  // platform backend with the PLATFORM_ADMIN role.
  platformAdmin: {
    dashboardSummary: '/ecosystem/dashboard/summary',
    ecosystemStatus: '/ecosystem/status',
    updateEcosystemConfig: '/config/ecosystem',
    invitations: '/invitations',
    configureCloudBaseWallet: '/configure/base-wallet',
    organisations: '/orgs',
    schemas: '/platform/schemas',
    credentialDefinitions: '/platform/cred-defs',
    ledgers: '/platform/ledgers',
    platformSettings: '/users/platform-settings',
    agentLedgerConfig: '/orgs/agents/ledgerConfig',
    platformHealth: '/platform/health',
  },
}
