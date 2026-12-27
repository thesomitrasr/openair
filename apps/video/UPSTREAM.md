# What this app is built from

- **Base:** OpenCut Classic, https://github.com/OpenCut-app/opencut-classic, commit `cf5e79e` (17 May 2026). Its makers have archived it and are writing a new version, so fixes are ours to make.
- **License:** MIT. Keep the copyright line and the license text (`LICENSE`, and in the app under "About and licenses"). Our changes are under MIT too.
- **Name rules**, from its brand page (`apps/web/src/app/brand/page.tsx` at that commit), read 26 Dec 2026: the name and logo are not covered by the license. We may say it is built on OpenCut. We may not use OpenCut in our name, change its logo, or suggest they made or endorse this.
- **Taken out:** their name and logos, website, blog, sign-in, database, feedback form, Databuddy tracking, bot check, sponsor links, and the company logos loaded from Brandfetch.
- **Changed:** Next.js replaced by Vite with small stand-ins in `src/shims/`; everything in `src/openair/`; `src/openair-theme.css`; labels for screen readers.

Parts with their own duties: `soundtouchjs` (LGPL-2.1) stays in a file of its own, `assets/soundtouch-*.js`, so it can be swapped. `mediabunny` and its AAC encoder (MPL-2.0) are unchanged. All license texts are put into `licenses.txt` by the build.
