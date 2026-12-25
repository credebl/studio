---
'next-shadcn-dashboard-starter': minor
---

Issuers can choose how a credential looks in wallets.

- the OID4VC template form has 13 card designs and a preview
- issuers can make their own: colors, a fade, and security lines, waves, rays,
  shapes, a grid or dots with adjustable density, curve, strength and position
- Studio can read the logo and colors of the issuer's website and suggest card
  designs from them. Only signed-in users can do this, and `/api/branding` only
  loads public HTTPS addresses
- the choice is sent as the OpenID4VCI `background_color`, `text_color` and
  `background_image`. The image is drawn by `/api/card-design` from the settings
  in its link, which wallets load without signing in; it is only sent when Studio
  is served over HTTPS
- editing a template no longer removes colors or an image that were set through
  the API
