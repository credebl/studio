---
'next-shadcn-dashboard-starter': minor
---

One Docker image now serves every environment:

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
