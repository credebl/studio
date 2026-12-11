## 🚀 Quick start

1. Clone this repository or download the ZIP file
2. Make sure that you have **Node.js 26 LTS** and NPM, PNPM or Yarn installed
3. Install the project dependencies from the `package.json` file:

```sh
pnpm install
# or
npm install
# or
yarn
```

_PNPM is the package manager of choice for illustration, but you can use what you want._

1. Launch the Next.js local development server on `localhost:3000` by running the following command:

```sh
pnpm run dev
```

You can also build the project and get the distribution files inside the `.next/` folder by running:

```sh
pnpm run build
```

## Container image

One image serves every environment. Studio reads its settings, including the browser-visible `NEXT_PUBLIC_*` ones, when the container starts, so build once and configure each deployment with `docker run -e` (or your platform's environment and secrets):

```sh
docker build -t studio:local .

docker run --rm -p 3000:3000 \
  -e NEXT_PUBLIC_BASE_URL=https://api.example.com \
  -e NEXTAUTH_URL=https://studio.example.com \
  -e NEXTAUTH_SECRET=... \
  -e CRYPTO_PRIVATE_KEY=... \
  studio:local
```

See `.env.demo` for which settings are required and the defaults of the rest. A `.env` file can be passed with `docker run --env-file .env` (write values without quotes); on Amazon ECS, use the task definition's `environmentFiles`. Upgrading an existing deployment: see [docs/jenkins-cicd.md](docs/jenkins-cicd.md#migrating-an-existing-deployment). The root layout writes only an allowlist of browser settings into the page (`src/config/publicConfig.ts`); server settings never reach the browser. A `NEXT_PUBLIC_*` value present at build time still works as a fallback, but is no longer needed.

### Ecosystem trust list

Set `NEXT_PUBLIC_TRUST_SERVICE_URL` to the base URL of a [trust service](https://github.com/sovio-id/trust-service) (for example `https://trust.example.com`, without `/api`) to show a **Trust list** tab on the ecosystem page. When it is not set, the tab is hidden.

In that tab the ecosystem lead manages which issuers, verifiers and other entities the ecosystem trusts, with their X.509 certificates and DIDs. The tab also shows two public URLs, which need no sign-in:

- **Certificate trust list:** `<trust service>/api/x509-certificates/trust-list?ecosystemId=<id>`, which agents and wallets read as their `TRUST_LIST_URL`. It lists the active, unexpired certificates of active entities.
- **DID check:** `<trust service>/api/dids/check?ecosystemId=<id>&did=<DID>`, which answers `{ "exists": true }` when the DID is active and its entity is active. The trust service has no list of trusted DIDs, so DIDs are checked one at a time.

A DID must have the form `did:method:identifier` and be registered only once in the trust service. The trust service does not accept percent-encoded DIDs, such as a `did:web` with a port (`did:web:host%3A8443`).

The browser calls the trust service directly with the user's platform token, so the trust service must:

- use the platform's Keycloak realm (`KEYCLOAK_URL` and `KEYCLOAK_REALM`), so it accepts the same tokens;
- read the platform database, where it finds ecosystems and their member organizations;
- allow Studio's origin in `CORS_ORIGIN`.

Lead or member access comes from the token's `ecosystem_access` claim, which the platform adds when an organization creates or joins an ecosystem. Today only the ecosystem lead can open the ecosystem's Manage page, so only the lead sees the tab.

Each entity has a **code** and an optional **service endpoint**. Neither affects trust: agents read only certificates. Any ecosystem member can look an entity up by its code (`GET /api/trusted-entities/code/{code}?ecosystemId=<id>`) to find its service endpoint, so workflows can refer to a participant by code rather than by URL. Codes must be unique across all ecosystems in the trust service, not only within one.

### GHCR workflow

`.github/workflows/build-image.yml` builds and pushes the image to `ghcr.io/credebl/studio`. It needs no per-environment variables.

- On a published GitHub release it pushes `latest`, the release tag, and `sha-<short>` tags.
- On manual dispatch it pushes `sha-<short>` plus any optional custom tag.

Jenkins users: see [docs/jenkins-cicd.md](docs/jenkins-cicd.md) for pipeline options, credential setup, and a verification checklist.

## Contributing

Pull requests are welcome! Please read our [contributions guide](https://github.com/credebl/platform/blob/main/CONTRIBUTING.md) and submit your PRs. We enforce [developer certificate of origin](https://developercertificate.org/) (DCO) commit signing — [guidance](https://github.com/apps/dco) on this is available. We also welcome issues submitted about problems you encounter in using CREDEBL.

## License

[Apache License Version 2.0](https://github.com/credebl/platform/blob/main/LICENSE)
