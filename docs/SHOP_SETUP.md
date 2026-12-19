# The shop's real equipment (for later phases)

Told to us by the owner on 2026-12-13. **Phase 1 connects to none of this** (AGENTS.md rule 1: no real phone, POS, payment or printer connections). It's written down so later phases can plan around it.

| What | Details | Why it matters later |
|---|---|---|
| Kitchen ticket printer | Epson TM-U220B (model label M188B), connected by **network cable** | The printer that kitchen tickets come out of today. It's an impact (dot-matrix) printer on paper rolls, so it prints plain text only. A later phase could print approved AI orders on it, so they look like every other ticket. |
| Point of sale (POS) | SpeedLine, a POS system made for pizza shops | Real orders and payments live here. A later phase would send approved orders into SpeedLine instead of a separate dashboard. That needs SpeedLine's (or the shop's POS dealer's) approval and their integration method. |
| Computers | Elo touchscreen computers (run SpeedLine) | The staff dashboard is built for touch (48px buttons), so it should suit these screens. Nothing gets installed on them in Phase 1. |
| Phone service | AT&T, account run by the company owners (the owner of this project knows them) | For real calls, a later phase would likely use call forwarding or overflow from the shop's AT&T line to an AI phone number. Not in Phase 1 (no telephony). |

## Open questions (also in VERIFICATION_CHECKLIST.md)

- Does SpeedLine send tickets to the Epson printer directly? What is the printer's network address? (It's on a network cable.)
- Which SpeedLine version does the shop run, and who is its support dealer?
- Is call forwarding ("forward when busy / no answer") available on the AT&T line? Ask the company owners, who run the account.

## What the demo does today

Approved orders have a **Print ticket** button on the dashboard. It opens the normal Windows print window with a plain-text ticket sized for the Epson's 76 mm paper. To print on the kitchen Epson, that computer needs the Epson set up as a Windows printer (Epson's TM-U220 driver, pointed at the printer's network address). On a laptop without it, you can pick "Microsoft Print to PDF" to see what the ticket would look like.
