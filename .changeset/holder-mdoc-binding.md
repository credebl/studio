---
'next-shadcn-dashboard-starter': patch
---

My Wallet can redeem mdoc credential offers.

- read the issuer metadata from the agent's resolved offer, so the offer form
  offers the binding methods and algorithms the issuer supports
- send plain JWK binding without a DID method, as mdoc requires
