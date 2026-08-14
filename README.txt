365 DAYS OF KABERI — WEBSITE

HOW TO OPEN
1. Open this folder in VS Code.
2. Right-click index.html.
3. Choose “Open with Live Server”.

HOW TO ADD LINKS LATER
In index.html, find the four surprise cards.
Replace href="#" with the final link, for example:
  href="game/index.html"
  href="constellation/index.html"
  href="365-days-of-kaberi.pdf"

Then remove data-placeholder-link from that same card.

COUNTDOWN START TIME
Open script.js and edit:
const RELATIONSHIP_START = new Date("2025-08-15T00:00:00+05:30");

The current time is set to 15 August 2025 at 12:00 AM India time.
