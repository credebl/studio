---
'next-shadcn-dashboard-starter': patch
---

Load the dashboard's ecosystem invitation notice from the platform API.

- read pending invitations from `GET /ecosystem/invitations` on the gateway
  once an organization is selected and the ecosystem feature is on, and link
  the notice to the Ecosystem invitations page
- remove the separate ecosystem API client: it read `PUBLIC_ECOSYSTEM_BASE_URL`,
  which Next.js never sends to the browser, so its requests went to the Studio
  host and returned 404
