# Releasing Studio

Studio uses [Changesets](https://changesets.dev) for versioning, changelogs,
git tags and GitHub Releases. The package is private: nothing is published to
npm. A release bumps the version in `package.json`, prepends `CHANGELOG.md`,
creates a `vX.Y.Z` tag and opens a GitHub Release.

## Day to day: add a changeset with your PR

Every pull request that changes behaviour should include a changeset:

```bash
pnpm changeset
```

- choose the bump: `patch` for a fix, `minor` for a feature, `major` for a
  breaking change
- write a short, user-facing summary
- commit the generated `.changeset/<name>.md` with the rest of the PR

Docs-only, test-only and CI-only changes do not need a changeset.
`pnpm changeset:status` lists what is pending.

## Release PR

`.github/workflows/release.yml` runs on every push to `main`:

1. **Pending changesets exist** — the action runs `pnpm changeset:version`,
   which applies the bumps, updates `CHANGELOG.md`, deletes the consumed
   changesets and opens or updates the
   **chore(release): version packages** pull request.
2. **No changesets remain** — this is the state after the version PR merges, so
   the action runs `pnpm changeset:publish`. For this private package that
   creates the `vX.Y.Z` tag and the GitHub Release from the changelog entry.
   Nothing is sent to npm.

Merging the version PR is the release. Do not run `changeset version` on `main`
by hand unless you are recovering from a failed workflow run.

Publishing the GitHub Release also triggers the container image build in
`.github/workflows/build-image.yml`. See [jenkins-cicd.md](jenkins-cicd.md) for
the Jenkins-side build and deployment process.

## Manual commands

| Command                  | Purpose                                      |
| ------------------------ | -------------------------------------------- |
| `pnpm changeset`         | Add a changeset interactively                |
| `pnpm changeset:status`  | Show pending changesets                      |
| `pnpm changeset:version` | Apply pending changesets locally             |
| `pnpm changeset:publish` | Tag the current version (and publish to npm) |
| `pnpm changeset:tag`     | Create git tags only                         |

## Repository settings

- In **Settings → Actions → General**, enable
  **Allow GitHub Actions to create and approve pull requests** so the action can
  open the version PR.
- The workflow needs only the repository `GITHUB_TOKEN`; it declares
  `contents: write` and `pull-requests: write`.
- Version commits are created through the GitHub API, so GitHub signs them, and
  the commit message carries a DCO `Signed-off-by` trailer.

## Configuration

`.changeset/config.json`:

- `baseBranch: main`
- `privatePackages.version` and `privatePackages.tag` are enabled, so the
  private app is versioned and tagged like a published package.
- the changelog uses the default Changesets CLI generator.

## Keep `package.json` on the last released version

Changesets bumps from the version in `package.json`, so it must equal the latest
tag before the release PR is generated. If it lags (it stayed on `2.1.2` after
`v2.2.0` was tagged), the version PR proposes a version that already exists.
Set it to the last tag in a PR before cutting the release.

## Platform compatibility

Run the platform migrations and the agent controller first, then deploy Studio.

| Studio | Platform        | Agent controller | Notes                                                                                |
| ------ | --------------- | ---------------- | ------------------------------------------------------------------------------------ |
| v2.3.0 | v2.3.0          | v2.3.3           | Wallet DID actions, did:x509 import, KMS backend, OID4VC issuer management           |
| v2.3.1 | v2.3.1 or later | v2.3.4           | Adds the service health report on `/admin/status` and readable holder binding errors |

Against platform v2.3.0 the admin status page falls back to reachability
checks, and the holder wallet shows no primary DID suggestion, because those
platform endpoints are not there yet. The other differences are not verified.
