# data/sources — raw restaurant material

Drop original files here: menu PDFs, menu photos, pricing sheets, employee manuals, policy documents.

Rules:
- The app **never reads these files directly**. They are evidence, not data.
- Each file gets an entry in `data/restaurant/menu.json` → `meta.sources` (id, description, date, status).
- Information is extracted into `data/restaurant/*.json` (by hand or AI-assisted), reviewed by a human, then marked `verified` only after the manager confirms it.
- Do not put customer data, payment info, or employee personal info here.

Current sources (copy the files in when convenient):
| id | file | notes |
|---|---|---|
| `menu_print_2019_01` | the-gourmet-pizza-shoppe-redlands-menu.pdf | Printed menu "Volume 6", January 2019. Likely outdated prices. |
| `online_menu_2026_12` | (web page, not saved) | Online ordering site, viewed 2026-12-12. Newer prices for some items; topping prices not shown. |
| `online_menu_2026_12_13` | online-menu-2026-12-13/ | Full download of the online ordering site's 16 menu pages (136 items) with `extracted.json` and `COMPARISON.md`. Topping prices not collected. |
