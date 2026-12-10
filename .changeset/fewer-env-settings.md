---
'next-shadcn-dashboard-starter': patch
---

Need fewer environment settings to run Studio:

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
