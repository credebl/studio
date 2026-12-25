# credebl-studio

## 2.4.0

### Minor Changes

- afc05d4: Issuers can choose how a credential looks in wallets.
  
  - the OID4VC template form has 13 card designs and a preview
  - issuers can make their own: colors, a fade, and security lines, waves, rays,
    shapes, a grid or dots with adjustable density, curve, strength and position
  - Studio can read the logo and colors of the issuer's website and suggest card
    designs from them. Only signed-in users can do this, and `/api/branding` only
    loads public HTTPS addresses
  - the choice is sent as the OpenID4VCI `background_color`, `text_color` and
    `background_image`. The image is drawn by `/api/card-design` from the settings
    in its link, which wallets load without signing in; it is only sent when Studio
    is served over HTTPS
  - editing a template no longer removes colors or an image that were set through
    the API
- 94dad41: Manage DIDs in an ecosystem's trust list.
  
  - add DIDs to a trusted entity, deactivate, reactivate or delete them, next to
    its certificates
  - show the public DID check URL (`/api/dids/check`) with the certificate trust
    list URL, and how many DIDs it trusts now
  - show each entity's DID count in the trust list table
- ddb8707: Manage an ecosystem's trust list from Studio.
  
  - a Trust list tab on the ecosystem page, for the ecosystem lead, backed by the
    trust service (github.com/sovio-id/trust-service)
  - add, edit, deactivate and remove trusted entities: member organizations or
    external entities, with roles, a code and a service endpoint
  - add certificates to an entity by pasting PEM or base64 DER, or uploading a
    file; deactivate or delete them
  - show the public trust list URL agents read (`TRUST_LIST_URL`)
  - new setting `NEXT_PUBLIC_TRUST_SERVICE_URL`, read at run time; the tab is
    hidden when it is not set
- b10b940: Verify credentials with OpenID4VP from Studio.
  
  - an "OID4VC verification" page under Credentials, next to OID4VC issuance
  - create, edit and delete the organization's verifier (ID, name and logo)
  - presentation templates: pick credentials from your issuance templates, or
    describe another issuer's credential, then choose the claims to request;
    templates can also be edited as DCQL JSON
  - works for SD-JWT VC, mdoc, JWT VC and Data Integrity (`ldp_vc`) credentials
  - request a presentation with a DID or X.509 signed request: show the QR code
    and link, follow the status live, and see the claims the holder disclosed
  - list past requests with their status and disclosed claims
  - show the agent's error message instead of "Rpc Exception"
- 769aa15: One Docker image now serves every environment:
  
  - browser settings (`NEXT_PUBLIC_*`) are read when the container starts and
    rendered into the page from an allowlist, so
    `docker run -e NEXT_PUBLIC_BASE_URL=...` takes effect without a rebuild;
    server settings never reach the page
  - values built in by `next build` still apply when a setting is not given at
    run time
  - the image workflow builds once with no per-environment variables, and only
    stamps `NEXT_PUBLIC_CURRENT_RELEASE` from the release tag
  - `.env` files are kept out of the Docker build context
  - surrounding quotes in `NEXT_PUBLIC_*` values (as Docker `--env-file` and ECS
    environment files keep them) are dropped
  - ESLint now rejects direct `process.env.NEXT_PUBLIC_*` reads outside
    `src/config/publicConfig.ts`

### Patch Changes

- 65ec8e8: Load the dashboard's ecosystem invitation notice from the platform API.
  
  - read pending invitations from `GET /ecosystem/invitations` on the gateway
    once an organization is selected and the ecosystem feature is on, and link
    the notice to the Ecosystem invitations page
  - remove the separate ecosystem API client: it read `PUBLIC_ECOSYSTEM_BASE_URL`,
    which Next.js never sends to the browser, so its requests went to the Studio
    host and returned 404
- b0593ca: Move linting to ESLint 9 with a single `eslint.config.mjs` flat config, and upgrade `eslint-config-next` and `@next/eslint-plugin-next` to 16.5.1 to match Next.js. `pnpm lint` now runs `eslint src`, because Next.js 16 removed `next lint`.
- 65ec8e8: Need fewer environment settings to run Studio:
  
  - only `NEXT_PUBLIC_BASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET` and
    `CRYPTO_PRIVATE_KEY` are required; `.env.demo` lists the optional settings
    with their defaults
  - the Polygon RPC URLs default to the public Amoy and Polygon endpoints, and
    client logos to `/logos/`
  - session cookies follow the scheme of `NEXTAUTH_URL`; `NEXTAUTH_PROTOCOL` is
    now only an override
  - remove `OPENSSL_HEADER` (a fixed value, now in code), `PUBLIC_ALLOW_DOMAIN`,
    `PUBLIC_PLATFORM_DOCS_URL`, `MODE`, `NEXT_PUBLIC_ECOSYSTEM_FRONT_END_URL`,
    `NEXT_PUBLIC_PLATFORM_NAME`, `NEXT_PUBLIC_ENABLE_BILLING_OPTION`,
    `NEXT_PUBLIC_ADMIN_PORTAL_CLIENT_ID` and `NEXT_PUBLIC_LANDINGPAGE_URL`, which
    were unused or never reached the browser
  - the Dockerfile accepts the `NEXT_PUBLIC_*` build args again, so images built
    by the GitHub workflow get their environment's values
- b10b940: My Wallet can redeem mdoc credential offers.
  
  - read the issuer metadata from the agent's resolved offer, so the offer form
    offers the binding methods and algorithms the issuer supports
  - send plain JWK binding without a DID method, as mdoc requires
- b191cc4: Run on Node.js 26 LTS and Next.js 16.5.1.
  
  - build and run the Docker image on `node:26-alpine` (was `node:22-alpine`)
  - install pnpm 10.3.0 with npm in the image, because Node.js 25 and later no
    longer bundle corepack
  - use Node.js 26 in the release workflow
  - upgrade Next.js from 16.4.5 to 16.5.1
- b10b940: OID4VC page fixes.
  
  - after "Reissue offer", the open offer dialog shows the new offer's URI and
    PIN instead of the old ones
  - the OID4VC verification page has a "Credentials / OID4VC verification"
    breadcrumb, and `/oid4vc` redirects to OID4VC issuance instead of a 404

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
