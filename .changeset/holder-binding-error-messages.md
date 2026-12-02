---
'next-shadcn-dashboard-starter': patch
---

Show a readable message when the gateway rejects a holder credential request
because of its binding options (platform v2.3.1 and later). The codes arrive in
the validation error list, not in `errorCode`, so the wallet showed only a
generic "Check the details" message before.
