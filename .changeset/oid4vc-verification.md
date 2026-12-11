---
'next-shadcn-dashboard-starter': minor
---

Verify credentials with OpenID4VP from Studio.

- an "OID4VC verification" page under Credentials, next to OID4VC issuance
- create, edit and delete the organization's verifier (ID, name and logo)
- presentation templates: pick credentials from your issuance templates, or
  describe another issuer's credential, then choose the claims to request;
  templates can also be edited as DCQL JSON
- works for SD-JWT VC, mdoc, JWT VC and Data Integrity (`ldp_vc`) credentials
- request a presentation with a DID or X.509 signed request: show the QR code
  and link, follow the status live, and see the claims the holder disclosed
- list past requests with their status and disclosed claims
- show the agent's error message instead of "Rpc Exception"
