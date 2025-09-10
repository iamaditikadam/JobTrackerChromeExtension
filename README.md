# Job Logger (Chrome Extension)

Log job applications to a Google Sheet in one click.

## Features
- Popup form with Date, Company, Role, Source, Status, URL, Contact, Notes
- Auto-fill Role/Company on LinkedIn, Seek, Greenhouse, Workday, Lever
- Saves to your Google Sheet via a Google Apps Script Web App

## Setup (dev)
1. Create a Google Sheet and a Web App (Apps Script) that appends rows.
2. In `popup.js`, set `const WEBHOOK = "<YOUR_EXEC_URL_WITH_TOKEN>";`
3. Load `chrome://extensions` → Developer Mode → **Load unpacked** → select this folder.

## Files
- `manifest.json` – MV3 config
- `popup.html` / `popup.js` – UI + submit to Sheets
- `content.js` – auto-detect Company/Role/URL on job pages


