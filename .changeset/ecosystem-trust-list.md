---
'next-shadcn-dashboard-starter': minor
---

Manage an ecosystem's trust list from Studio.

- a Trust list tab on the ecosystem page, for the ecosystem lead, backed by the
  trust service (github.com/sovio-id/trust-service)
- add, edit, deactivate and remove trusted entities: member organizations or
  external entities, with roles, a code and a service endpoint
- add certificates to an entity by pasting PEM or base64 DER, or uploading a
  file; deactivate or delete them
- show the public trust list URL agents read (`TRUST_LIST_URL`)
- new setting `NEXT_PUBLIC_TRUST_SERVICE_URL`, read at run time; the tab is
  hidden when it is not set
