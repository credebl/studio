---
'next-shadcn-dashboard-starter': patch
---

The W3C "Issue via DIDComm" form now has an optional Holder DID field per connection. When filled, the DID becomes `credentialSubject.id`, which the holder needs to present the credential later. Without it, proof requests for the credential fail on the holder. did:peer is rejected because the agent cannot sign a presentation with it; use a did:key or did:web.
