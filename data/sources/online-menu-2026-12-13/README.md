# Shop website menu, saved 2026-12-13

Source: https://gourmetpizzashoppe-redlands.brygid.online/zgrid/proc/site/sitep.jsp (the shop's own online ordering site).
Read-only download of the 16 public menu pages and the Specials, About, Contact and home pages. Each page was fetched once, with a pause between requests.

- `menu-*.html`: the raw pages, kept as evidence. `menu-*.txt`: the same pages as plain text.
- `extracted.json`: all 136 items with descriptions, sizes, prices and options. Status `online_menu_unverified`.
- `COMPARISON.md`: our `data/restaurant/menu.json` prices next to the website's.

Not collected:
- Topping and add-on prices. They sit behind each item's "Customize" button, which starts a real order on the live ordering system.
- The downloadable PDF menu on Google Drive.

Known parsing slips in `extracted.json`: "Classic Salads" is a section heading, not an item, and the pasta item read as "Parmesan" may be cut short. Check the raw page.

The app never reads this folder. On 2026-12-13 the owner approved copying these item prices into `menu.json` (DECISIONS #33).

## Re-check, 2026-12-13 (late evening)

The whole public site was scraped again with CrawlForge: 20 pages (the 16 menu pages plus Specials, About, Contact and home), plus a map of all its links. Nothing changed. Every menu item, description and price matched the copy above, so no second copy was kept. Pages skipped on purpose: login, create account and order history.

The PDF menu link on the site is dead. Opened in a normal browser, Google Drive says "the file you have requested does not exist" (404). The shop may have deleted it or made it private.

Late at night the site adds a "WE ARE CURRENTLY CLOSED FOR BUSINESS" banner. That's only the time of day, not a menu change.
