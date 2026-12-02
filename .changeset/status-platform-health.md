---
'next-shadcn-dashboard-starter': patch
---

The admin service status page now shows the health the platform reports at
`GET /platform/health` (platform v2.3.1 and later): per-service state, NATS
latency, uptime and the database, NATS and Redis checks, with a degraded state
for a service that answers but fails its readiness probe. On an older platform
it falls back to the reachability checks and says so.
