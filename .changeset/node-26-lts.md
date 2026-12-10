---
'next-shadcn-dashboard-starter': patch
---

Run on Node.js 26 LTS and Next.js 16.5.1.

- build and run the Docker image on `node:26-alpine` (was `node:22-alpine`)
- install pnpm 10.3.0 with npm in the image, because Node.js 25 and later no
  longer bundle corepack
- use Node.js 26 in the release workflow
- upgrade Next.js from 16.4.5 to 16.5.1
