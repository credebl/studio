---
'studio': patch
---

Show the holder email in the verification list from the value the platform returns, and drop the browser-side
decryption, which had no key to work with. Against a platform that still returns the address encrypted, the list
shows the connection label instead.
