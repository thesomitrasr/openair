# What this app is built on

Read on 26 December 2026, from each project's own license files on GitHub.

This is Timidlly's own code. It uses these free engines, whose licenses allow that. Their notices are in `dist/licenses.txt` and on the "About and licenses" page.

| Part | License | What it does |
|---|---|---|
| pdf.js (Mozilla) 6.5.438 | Apache-2.0 | shows pages |
| @cantoo/pdf-lib 2.11.1 (from pdf-lib by Andrew Dillon) | MIT | writes PDFs |
| Electron 45.8.2, with Chromium and Node.js inside | MIT, and the free licenses listed in `LICENSES.chromium.html` next to the installed app | the window of the installed app |
| Dancing Script, Caveat, Inter, Space Grotesk | OFL-1.1 | fonts |

The signature and seal code (`src/core/der.js`, `src/core/seal.js`) is ours and uses the browser's own cryptography.

## The apps we did not copy, and why

| App | License | What it would mean for us |
|---|---|---|
| Stirling PDF | MIT for part of it. The desktop, cloud, "proprietary" and engine folders have a paid license | Those folders may not be changed, given out or used in production without a paid plan |
| BentoPDF | AGPL-3.0, or a paid license (US$79 once for one product, on its page that day) | Free only if we publish our full code to everyone who uses it |
| Documenso | AGPL-3.0, and a paid license for its enterprise folder | Same duty to publish |
| DocuSeal | AGPL-3.0 with an added term | Same duty, and "DocuSeal" must stay visible in the app, so a full rebrand is not allowed |
| LibreSign | AGPL-3.0 | Same duty, and it is a part for Nextcloud, not an app by itself |

No code, name, logo or picture of these projects is in here.
