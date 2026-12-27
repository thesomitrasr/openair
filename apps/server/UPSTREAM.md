# Where this comes from

- **Base:** Dokploy 0.32.0, https://github.com/Dokploy/dokploy, commit `e4e60cf64ed7c7c4081783ca843e387a4854be1b`.
- **License:** Apache License 2.0, copyright 2026-present Dokploy Technology, Inc. See `LICENSE.MD` and `LICENSE-APACHE-2.0.txt`. The Apache license gives no right to the Dokploy name or logo, so neither is used as ours.
- **Left out:** the three folders named `proprietary` (39 files) and everything they did. They are under Dokploy's paid license, never entered this repo, and must not be added. Our own small stand-ins are in the folders named `community`: they say that the feature isn't there.

TheOpenAir Server is based on Dokploy. It is not made or endorsed by the Dokploy project.

## Not in this edition

Single sign-on with a company account, custom roles, the audit log, sign-in walls in front of apps, resource limit profiles, the paid cloud and its billing.

## What we changed

- Name, logo, colors, glass look, sign-in page, emails, and an "About and licenses" page.
- Usage tracking, license server, chat widget and the update check are gone.
- Updates and the monitoring agent use images built from this code, never the original's.
- It refuses to start without its own database password and sign-in key. The original falls back to ones written in its code.
- The public address lookup gives up after a few seconds, so sign-up can't hang.
- It listens on this computer only, unless `HOST` says otherwise.
- `/api/openair/tools` and `public/openair/page.js` connect it to TheOpenAir's assistant.
- `install.sh`, `start.bat`, `start.sh` and `compose.yaml` are our own.

We started from Dokploy without those folders and without its own project files (workflows, guides, terms). Our changes are under the same Apache license.
