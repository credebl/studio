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

### GHCR workflow

`.github/workflows/build-image.yml` builds and pushes the image to `ghcr.io/credebl/studio`. It needs no per-environment variables.

- On a published GitHub release it pushes `latest`, the release tag, and `sha-<short>` tags.
- On manual dispatch it pushes `sha-<short>` plus any optional custom tag.

Jenkins users: see [docs/jenkins-cicd.md](docs/jenkins-cicd.md) for pipeline options, credential setup, and a verification checklist.

## Contributing

Pull requests are welcome! Please read our [contributions guide](https://github.com/credebl/platform/blob/main/CONTRIBUTING.md) and submit your PRs. We enforce [developer certificate of origin](https://developercertificate.org/) (DCO) commit signing — [guidance](https://github.com/apps/dco) on this is available. We also welcome issues submitted about problems you encounter in using CREDEBL.

## License

[Apache License Version 2.0](https://github.com/credebl/platform/blob/main/LICENSE)
