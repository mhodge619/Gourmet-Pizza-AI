# Brand notes — The Gourmet Pizza Shoppe

Taken from the shop's own website, scanned 2026-12-13:
https://gourmetpizzashoppe-redlands.brygid.online/zgrid/themes/60/intro/
The site runs on Brygid's ordering platform. We reuse only the **shop's own** look (colours, logo, feel). We don't copy the Brygid page layout.

## Feeling
A classic, cozy family pizzeria with a "since 1998" heritage. The background is cream with a light speckled texture, like flour on a counter. The text is dark brown, with green and gold accents. Buttons are pill-shaped and fully rounded.

## Colours (from the live page)
| Role | Hex | Notes |
|---|---|---|
| Main text | `#413C35` | warm dark brown, most-used colour |
| Brand green | `#21604C` | headings and accents, matches the logo's green |
| Dark green | `#255646` | hover / pressed |
| Cream background | `#FEF7EB` | also used as text on dark buttons |
| Sage | `#94B2A8` | soft secondary accent |
| Brown button | `#5D5342` | main "View Menu" button |
| Gold button | `#A98F57` | secondary button. Don't put small cream text on it, the contrast is too low |
| Tan | `#B7AC9B` | lines and borders |
| Top bar | dark brown, close to `#372810` | address/phone strip |

The red and the deep green in the logo give us a natural alert colour for allergies and new orders. Pick a deep tomato red that meets WCAG AA contrast.

## Fonts (all free Google Fonts, SIL Open Font License)
- **Roboto Slab** for headings (400/700)
- **Lato** for body text (400/700)
- **Petit Formal Script**, a decorative script used only for small flourishes. Never use it for important text.

Load them through `next/font/google`. It downloads the fonts at build time and serves them from our own app, so the browser never calls Google.

## Logo
- The site's file: `https://storage.googleapis.com/bro-cdn1/zgrid/themes/60/images/logo.png` (487×102 PNG)
- It's an oval green-and-red badge with "the Gourmet Pizza SHOPPE" in cream script.
- **Not downloaded.** Only use it with the owner/manager's OK. If approved, save it to `public/brand/logo.png` with a note in `data/sources/README.md` saying where it came from.

## Photos
The site has `dishes.png`, `wings.png` and `restaurant.jpg` under the same theme folder. Same rule: only with the owner's OK. They're also large PNG files, so compress them to WebP first.

## Things noticed (not design)
- The homepage banner says "7 days a week 11AM-9PM", but the top bar says "Everyday: 11 AM - 8:30 PM". Our `policies.json` uses 8:30. Listed in `docs/VERIFICATION_CHECKLIST.md`.
- The homepage says "Celebrating 25 Years 1998-2023", so the shop has been open since 1998.
