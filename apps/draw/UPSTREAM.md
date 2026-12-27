# Where this comes from

- **Base:** Graphite, https://github.com/GraphiteEditor/Graphite, commit 51449e5 (25 Dec 2026).
- **License:** its code is under the MIT or the Apache 2.0 license, whichever you pick. We use Apache 2.0. Our changes are under the same two licenses. The license texts stay in `LICENSE-APACHE`, `LICENSE-MIT` and in the app under Help, About, Licenses.
- **Name and logo rules:** read in Graphite's `website/content/license.md` on 26 Dec 2026. The Graphite name, logo, icons and look are not open. A changed version has to have its own name and all its own icons. So none of them are here.

## What we changed

- **Name and logo:** TheOpenAir Draw, with the original OpenAir logo. The name is in `frontend/src/openair/brand.ts`, `editor/build.rs` and the menu and About texts in `editor/src/messages/`.
- **All 551 icons** are drawn from Lucide (ISC license) by `branding/make-icons.py`. Graphite's own icon files were never downloaded.
- **Taken out:** the donate, Discord, volunteer and website links, the demo artwork, the crash report to GitHub, the service worker, live sessions from the menu (they used Graphite's server), and Graphite's own font server.
- **Added:** 15 fonts that come with the app (all SIL Open Font License, four of them with Hindi letters), the TheOpenAir look (`frontend/src/openair/theme.css`), and 23 actions for the assistant (`editor/src/openair.rs`, `frontend/src/openair/`).
- `website/`, `demo-artwork/` and the GitHub workflows of the original are not included.

It is not made or endorsed by the Graphite project.
