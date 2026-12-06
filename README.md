# Shamel by Vezeeta: employee healthcare benefit landing page

Static page (no build step). Open `index.html` in a browser, or host the folder on any static host.

- `plans.js`: pricing tiers, instant quote, Word contract and PDF quotation download
- `contract.js`: the contract template (.docx, base64) filled by `plans.js`
- `template-data.js` and `form.js`: the "Add your Employee" Excel template download
- `app.js`, `styles.css`, `logo-data.js`, `assets/`: page behaviour, styling and images

Note: downloads use the Claude artifact `downloads` capability when available and fall back to a normal browser download.
