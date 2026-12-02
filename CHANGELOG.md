# credebl-studio

## 2.3.1

### Patch Changes

- f0d7ec9: Extend the platform admin console:
  
  - a richer `/admin` dashboard with organizations, schemas, credential
    definitions, ledgers, an invitation breakdown, recent organizations and a
    platform status strip; each card loads on its own and shows "Unavailable"
    when its source fails
  - a "Known to Studio" card listing the agents Studio can find
  - a view-only `/admin/platform-settings` page (the email API key is shown only
    as configured or not set)
  - a `/admin/status` page with the platform's own health report (NATS ping and
    readiness checks per service) when the platform provides `/platform/health`,
    and reachability checks with a list of what cannot be checked otherwise
  - the admin sidebar is grouped into Overview, Platform and Ecosystem, and
    "Settings" is now "Ecosystem settings"
- 70c9fa7: Show a readable message when the gateway rejects a holder credential request
  because of its binding options (platform v2.3.1 and later). The codes arrive in
  the validation error list, not in `errorCode`, so the wallet showed only a
  generic "Check the details" message before.
- 70c9fa7: Add the holder cloud wallet experience under `/holder` (dashboard, credentials,
  DIDs, offers with a per-offer binding choice, proofs, connections, profile and
  onboarding) and platform-admin configuration of the shared cloud base wallet at
  `/admin/cloud-wallet`.
- fb76ae9: Fix the sign-in logo requesting a missing theme logo in an endless loop. A missing logo or favicon now falls back to the CREDEBL one once, and a theme name that does not ship with Studio (from `NEXT_PUBLIC_ACTIVE_THEME` or an old `active_theme` cookie) resolves to the CREDEBL theme.
- 70c9fa7: The admin service status page now shows the health the platform reports at
  `GET /platform/health` (platform v2.3.1 and later): per-service state, NATS
  latency, uptime and the database, NATS and Redis checks, with a degraded state
  for a service that answers but fails its readiness probe. On an older platform
  it falls back to the reachability checks and says so.
- f9b7918: The W3C "Issue via DIDComm" form now has an optional Holder DID field per connection. When filled, the DID becomes `credentialSubject.id`, which the holder needs to present the credential later. Without it, proof requests for the credential fail on the holder. did:peer is rejected because the agent cannot sign a presentation with it; use a did:key or did:web.

## 2.3.0

### Minor Changes

- a0e35e3: Add the platform admin console at `/admin` for platform-wide operations:
  
  - overview metrics, ecosystem-owner invitations, and the ecosystem feature
    toggle
  - server-side `platform_admin` authorization on the layout, every server action
    and the invitations API route
  - server-only access-token exchange; backend tokens never reach the browser
  - hardened `no-store`/`noindex` headers and a negative Vitest security suite
- 46d39f3: Polish the dark theme and the shared navigation:
  
  - deepen the dark background, card and sidebar surfaces and replace the heavy
    shadows with restrained elevation
  - give active navigation a quiet accent fill, a 2px cyan rail and a single soft
    glow instead of a solid primary block
  - remove the hard-coded table border and use muted uppercase header labels
  - flatten cards and make the platform admin header sticky and translucent
  - move the light/dark toggle next to the user menu in both the organization and
    platform admin headers
  
  Light mode keeps the existing solid primary navigation and is materially
  unchanged.
- 15ed90b: Add the organization wallet page, browser-encrypted key import and X.509
  certificate details:
  
  - a `/wallet` page with the wallet details, a did:web DID document panel and
    per-DID actions: details, resolve, set as primary, archive, restore and delete
  - import an existing private key when creating a did:key, did:web or
    did:polygon DID; the key is encrypted in the browser to a single-use import
    session and never leaves it in plaintext
  - create a DID with any supported method, with API errors shown on the page
  - did:web DIDs can be hosted under a folder path on the domain
  - light, dark and system themes built on the CREDEBL colours
  - X.509 certificate details, the common name and key type in the table, and
    the KMS backend (Askar, NodeKMS or OpenBao) of each certificate
  - import a did:x509 from a reviewed certificate chain and key, and import an
    X.509 certificate together with its chain; the private keys are encrypted in
    the browser before they are sent
  - enable OID4VC SD-JWT and mDoc in the wallet setup, and show the KMS backend of
    each DID
  - OID4VC issuer management at `/oid4vc`: create and edit issuers, credential
    templates and offers, with offer details and lifecycle actions
  - Next.js 16 with the CVE-2026-44578 fix and refreshed dependencies

### Patch Changes

- a0e35e3: Harden the platform admin console:
  
  - re-validate the live `platform_admin` role on every guarded request so a
    revoked admin loses access immediately instead of keeping the stale JWT claim
  - apply the hardened `no-store`/`noindex`/`nosniff` headers to `/api/admin/*`
