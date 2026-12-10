---
'next-shadcn-dashboard-starter': patch
---

Move linting to ESLint 9 with a single `eslint.config.mjs` flat config, and upgrade `eslint-config-next` and `@next/eslint-plugin-next` to 16.5.1 to match Next.js. `pnpm lint` now runs `eslint src`, because Next.js 16 removed `next lint`.
