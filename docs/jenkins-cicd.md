# Jenkins CI/CD reference for Studio

This document describes how Jenkins should build, publish, and deploy the Studio
container image. It complements, rather than replaces, the GitHub Actions
workflows already in the repository.

## 1. Source of truth

| Concern                         | Owner                                 | File                                |
| ------------------------------- | ------------------------------------- | ----------------------------------- |
| Versioning, changelog, git tags | GitHub Actions (Changesets)           | `.github/workflows/release.yml`     |
| Production image on release     | GitHub Actions (Docker Buildx / GHCR) | `.github/workflows/build-image.yml` |
| Ad-hoc image builds             | Jenkins, or Jenkins triggering GitHub | This document                       |
| Deployment to runtime hosts     | Jenkins                               | Jenkins job / pipeline              |

A published GitHub Release already triggers the image build. The image is the
same for every environment, so Jenkins does **not** need to build per
environment: it deploys the released image to DEV, QA and PROD with different
container settings.

## 2. End-to-end flow

```text
Developer PR
   |
   v
merge to main
   |
   +--> release.yml (Changesets) --> version PR --> merge --> vX.Y.Z tag + GitHub Release
   |                                                      |
   |                                                      v
   |                                              build-image.yml
   |                                                      |
   |                                                      v
   |                                     ghcr.io/credebl/studio:<tag>, :latest
   |                                                      |
   +--> Jenkins (optional ad-hoc build) ------------------+
                                                          |
                                                          v
                                 Jenkins deploy stage: same image, settings
                                 per environment via `docker run -e`
```

## 3. Configuration is given at run time

Studio reads every setting when the container starts, including the
browser-visible `NEXT_PUBLIC_*` ones: the root layout writes an allowlist of
them into the page (`src/config/publicConfig.ts`). Therefore:

- Build an image once and promote the same digest from DEV to QA to PROD.
- Pass all settings with `docker run -e`, a Compose/Kubernetes environment, or
  your platform's secret mechanism.
- No build args are needed. `NEXT_PUBLIC_CURRENT_RELEASE` is stamped from the
  release tag by CI and can still be overridden at run time.
- A `.env` file is never copied into the image (`.dockerignore`).

## 4. Choose a Jenkins build strategy

### Option A — Jenkins triggers the existing GitHub workflow (recommended)

Use this when you want a single build definition and a single place to manage
environment variables.

Pros:

- One source of truth: `.github/workflows/build-image.yml`.
- No build definition duplicated in Jenkins.

Cons:

- Jenkins agent needs the `gh` CLI and a token with `actions: write`.
- Jenkins waits on GitHub Actions rather than building locally.

### Option B — Jenkins builds and pushes directly

Use this when Jenkins agents own the Docker daemon and GHCR credentials, or
when GitHub Actions minutes are not available.

Pros:

- No dependency on GitHub Actions for ad-hoc images.
- Jenkins controls the full lifecycle.

Cons:

- Jenkins needs Docker Buildx and GHCR credentials.

## 5. Jenkins credentials and parameters

Configure these in **Manage Jenkins → Credentials**.

| Credential ID          | Type              | Used by  | Purpose                                        |
| ---------------------- | ----------------- | -------- | ---------------------------------------------- |
| `github-actions-token` | Secret text       | Option A | PAT with `actions: write` and `contents: read` |
| `ghcr-creds`           | Username/password | Option B | GHCR username and PAT with `write:packages`    |
| `nextauth-secret`      | Secret text       | Runtime  | `NEXTAUTH_SECRET`                              |
| `crypto-private-key`   | Secret text       | Runtime  | `CRYPTO_PRIVATE_KEY`                           |

`NEXT_PUBLIC_*` values are public by design because the browser sees them.
Store them as per-environment Jenkins variables or job parameters for the
deploy stage — but never put secrets in them.

Recommended job parameters:

| Parameter     | Type   | Default | Purpose                                    |
| ------------- | ------ | ------- | ------------------------------------------ |
| `ENVIRONMENT` | Choice | `dev`   | Where to deploy: `dev`, `qa`, or `prod`    |
| `IMAGE_TAG`   | String | empty   | Optional additional tag, e.g. `rc-2026-11` |
| `GIT_REF`     | String | `main`  | Branch/tag/commit to build                 |

## 6. Option A — Jenkins triggers GitHub Actions

Prerequisites:

- `gh` CLI installed on the Jenkins agent.
- Credential `github-actions-token`.

Example declarative pipeline:

```groovy
pipeline {
  agent { label 'docker' }

  parameters {
    choice(name: 'ENVIRONMENT', choices: ['dev', 'qa', 'prod'],
           description: 'Target environment')
    string(name: 'IMAGE_TAG', defaultValue: '',
           description: 'Optional extra image tag')
    string(name: 'GIT_REF', defaultValue: 'main',
           description: 'GitHub ref to build')
  }

  environment {
    GH_REPO   = 'credebl/studio'
    WORKFLOW  = 'build-image.yml'
    GH_TOKEN  = credentials('github-actions-token')
    TARGET_ENV = "${params.ENVIRONMENT}"
    EXTRA_TAG  = "${params.IMAGE_TAG}"
    BUILD_REF  = "${params.GIT_REF}"
  }

  stages {
    stage('Trigger image build') {
      steps {
        sh '''
          set -eu

          TAG_ARGS=""
          if [ -n "${EXTRA_TAG}" ]; then
            TAG_ARGS="-f tag=${EXTRA_TAG}"
          fi

          gh workflow run "${WORKFLOW}" \
            --repo "${GH_REPO}" \
            --ref "${BUILD_REF}" \
            ${TAG_ARGS}
        '''
      }
    }

    stage('Wait for image build') {
      steps {
        sh '''
          set -eu

          # The most recent workflow_dispatch run is the one started above.
          # If concurrent dispatch runs are possible, capture the run URL from
          # the GitHub API instead and pass that explicit run ID here.
          RUN_ID=$(gh run list \
            --repo "${GH_REPO}" \
            --workflow "${WORKFLOW}" \
            --event workflow_dispatch \
            --limit 1 \
            --json databaseId \
            --jq '.[0].databaseId')

          test -n "${RUN_ID}"
          gh run watch "${RUN_ID}" --repo "${GH_REPO}" --exit-status
        '''
      }
    }

    stage('Deploy') {
      steps {
        echo "Deploy ghcr.io/credebl/studio:<tag> to ${TARGET_ENV} with that environment's settings (section 8)."
      }
    }
  }
}
```

## 7. Option B — Jenkins builds and pushes directly

Prerequisites:

- Docker Engine and Buildx on the Jenkins agent.
- Credential `ghcr-creds`.

Example declarative pipeline:

```groovy
pipeline {
  agent { label 'docker' }

  parameters {
    choice(name: 'ENVIRONMENT', choices: ['dev', 'qa', 'prod'],
           description: 'Target environment')
    string(name: 'IMAGE_TAG', defaultValue: '',
           description: 'Optional extra image tag')
    string(name: 'GIT_REF', defaultValue: 'main',
           description: 'Git ref to build')
  }

  environment {
    IMAGE      = 'ghcr.io/credebl/studio'
    TARGET_ENV = "${params.ENVIRONMENT}"
    EXTRA_TAG  = "${params.IMAGE_TAG}"
    BUILD_REF  = "${params.GIT_REF}"
  }

  stages {
    stage('Checkout') {
      steps {
        git url: 'https://github.com/credebl/studio.git', branch: "${BUILD_REF}"
      }
    }

    stage('Build and push') {
      steps {
        withCredentials([
          usernamePassword(credentialsId: 'ghcr-creds',
                           usernameVariable: 'GHCR_USER',
                           passwordVariable: 'GHCR_TOKEN')
        ]) {
          sh '''
            #!/usr/bin/env bash
            set -eu

            SHORT_SHA=$(git rev-parse --short HEAD)
            PRIMARY_TAG="${IMAGE}:sha-${SHORT_SHA}"

            TAGS=(--tag "${PRIMARY_TAG}")
            if [ -n "${EXTRA_TAG}" ]; then
              TAGS+=(--tag "${IMAGE}:${EXTRA_TAG}")
            fi

            echo "${GHCR_TOKEN}" | docker login ghcr.io \
              -u "${GHCR_USER}" --password-stdin

            docker build \
              --target production \
              "${TAGS[@]}" \
              --build-arg NEXT_PUBLIC_CURRENT_RELEASE="${NEXT_PUBLIC_CURRENT_RELEASE:-${BUILD_REF}}" \
              .

            docker push "${PRIMARY_TAG}"
            if [ -n "${EXTRA_TAG}" ]; then
              docker push "${IMAGE}:${EXTRA_TAG}"
            fi
          '''
        }
      }
    }

    stage('Deploy') {
      steps {
        echo "Deploy ghcr.io/credebl/studio:<tag> to ${TARGET_ENV} with that environment's settings (section 8)."
      }
    }
  }
}
```

## 8. Container settings

Set these per environment on the deploy stage (or in your Compose/Kubernetes
manifests). Only the first four are required; the rest have working defaults,
listed in `.env.demo`.

| Variable                          | Example                                | Notes                                    |
| --------------------------------- | -------------------------------------- | ---------------------------------------- |
| `NEXT_PUBLIC_BASE_URL`            | `https://api.credebl.id`               | Required. Platform API gateway           |
| `NEXTAUTH_URL`                    | `https://studio.example.com`           | Required. Public URL of Studio           |
| `NEXTAUTH_SECRET`                 | secret                                 | Required. Session signing secret         |
| `CRYPTO_PRIVATE_KEY`              | secret                                 | Required. Must match the platform        |
| `NEXT_PUBLIC_MODE`                | `DEV`, `QA`, `PROD`                    | App mode                                 |
| `NEXT_PUBLIC_ACTIVE_THEME`        | `credebl`                              | Branding theme                           |
| `NEXT_PUBLIC_APP_NAME`            | `CREDEBL Studio`                       | App launcher name                        |
| `NEXT_PUBLIC_APP_TITLE`           | `CREDEBL Studio`                       | Document title                           |
| `NEXT_PUBLIC_FOOTER_TEXT`         | `© CREDEBL`                            | Footer text                              |
| `NEXT_PUBLIC_LOGO_BASE_URL`       | `https://cdn.example.com/logos/`       | Logo base URL                            |
| `NEXT_PUBLIC_CURRENT_RELEASE`     | `v2.3.1`                               | Defaults to the image's release tag      |
| `NEXT_PUBLIC_ENABLE_APP_LAUNCHER` | `true` / `false`                       | App launcher toggle                      |
| `NEXT_PUBLIC_ENABLE_SOCIAL_LOGIN` | `true` / `false`                       | Social login toggle                      |
| `NEXT_PUBLIC_POLYGON_TESTNET_URL` | `https://rpc-amoy.polygon.technology/` | Wallet testnet RPC                       |
| `NEXT_PUBLIC_POLYGON_MAINNET_URL` | `https://polygon-rpc.com/`             | Wallet mainnet RPC                       |
| `NEXT_PUBLIC_TRUST_SERVICE_URL`   | `https://trust.example.com`            | Shows the ecosystem Trust list tab       |
| `NEXTAUTH_COOKIE_DOMAIN`          | `example.com`                          | Share the session across subdomains      |
| `NEXTAUTH_PROTOCOL`               | `http` / `https`                       | Overrides the scheme of `NEXTAUTH_URL`   |
| `STUDIO_KNOWN_AGENTS`             | JSON                                   | See [admin-console.md](admin-console.md) |

## 9. Examples

### Docker

```sh
docker run --rm -p 3000:3000 \
  -e NEXT_PUBLIC_BASE_URL=https://api.example.com \
  -e NEXT_PUBLIC_MODE=QA \
  -e NEXTAUTH_URL=https://studio.example.com \
  -e NEXTAUTH_SECRET=... \
  -e NEXTAUTH_COOKIE_DOMAIN=example.com \
  -e CRYPTO_PRIVATE_KEY=... \
  ghcr.io/credebl/studio:<tag>
```

A `.env` file works too: `docker run --env-file .env ...`. Write values
without quotes. Docker keeps quotes as part of the value; Studio strips one
surrounding pair from `NEXT_PUBLIC_*` values, but not from server settings such
as `NEXTAUTH_URL`.

### Amazon ECS with an environment file in S3

Point the task definition's container at the file; ECS reads it each time a task
starts and sets every line as an environment variable:

```json
"environmentFiles": [
  { "type": "s3", "value": "arn:aws:s3:::my-config-bucket/studio/qa.env" }
]
```

- The task execution role needs `s3:GetObject` on the object (and
  `s3:GetBucketLocation` on the bucket).
- One `KEY=VALUE` per line, `#` for comments, no quotes, no `export`.
- Values in the task definition's `environment` block override the file.
- Prefer the `secrets` block (Secrets Manager or SSM Parameter Store) for
  `NEXTAUTH_SECRET` and `CRYPTO_PRIVATE_KEY` over a plain file.
- To apply a changed file, start new tasks:
  `aws ecs update-service --cluster <cluster> --service <service> --force-new-deployment`.
  No image rebuild is needed.

### Migrating an existing deployment

Before this change, `NEXT_PUBLIC_*` values were fixed when the image was built:
from build args, or from a `.env` in the Docker build context. Values given to
the container only reached server code. Now the container's values reach the
browser too, and `.env` files are no longer copied into the image. Before the
first deploy of a new image:

1. Make sure every environment gives the container all its settings (run-time
   environment, `--env-file`, or ECS `environmentFiles`). An image no longer
   carries a `.env` from its build, so a setting that only lived there is now
   unset.
2. Check each `NEXT_PUBLIC_*` value in those settings. They used to have no
   effect in the browser, so they may be stale. Compare them with what users
   see today, especially `NEXT_PUBLIC_BASE_URL` and `NEXT_PUBLIC_MODE`.
3. Deploy, then run the verification checklist below.

## 10. Verification checklist

Before promoting an image:

1. Confirm the tag exists in GHCR:

   ```sh
   docker pull ghcr.io/credebl/studio:<tag>
   ```

2. Confirm the running container serves the expected public configuration:

   ```sh
   curl -s https://studio.example.com/sign-in \
     | grep -o '<script id="studio-public-config"[^<]*'
   ```

   It lists only `NEXT_PUBLIC_*` settings, with the values for that
   environment.

3. Start the container with runtime secrets and smoke-test:
   - `/sign-in` loads.
   - API calls go to the expected `NEXT_PUBLIC_BASE_URL`.
   - OID4VC routes return `200`.

4. Record the image digest used by the deployment:

   ```sh
   docker inspect --format='{{index .RepoDigests 0}}' ghcr.io/credebl/studio:<tag>
   ```

## 11. Troubleshooting

| Symptom                                   | Likely cause                                    | Fix                                                         |
| ----------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------- |
| Browser calls the wrong API host          | Wrong `NEXT_PUBLIC_BASE_URL` on the container   | Fix the container setting and restart; no rebuild needed    |
| Wrong theme/logo                          | Wrong `NEXT_PUBLIC_ACTIVE_THEME` / logo URL     | Fix the container setting and restart                       |
| Sign-in fails after moving to an env file | Quoted server setting (`NEXTAUTH_URL="..."`)    | Remove the quotes; env files keep them as part of the value |
| `denied: denied` from GHCR                | Token lacks `write:packages`                    | Update PAT scopes and Jenkins credential                    |
| `gh workflow run` fails with 403          | Token lacks `actions: write`                    | Update `github-actions-token`                               |
| Workflow runs but Jenkins watches old run | Concurrent dispatch runs                        | Capture explicit run ID from GitHub API                     |
| App starts but has blank API URLs         | `NEXT_PUBLIC_BASE_URL` not set on the container | Add it to the deploy stage's environment                    |
| `images.domains` build warning            | Pre-existing Next.js deprecation                | Non-blocking; migrate to `images.remotePatterns` separately |

## 12. Related files

- `Dockerfile`
- `.dockerignore`
- `.github/workflows/build-image.yml`
- `.github/workflows/release.yml`
- `docs/releasing.md`
- `README.md`
