# What TheOpenAir Meet is made from

TheOpenAir Meet is based on LaSuite Meet. It is not made or endorsed by the LaSuite Meet project.

- **Source:** https://github.com/suitenumerique/meet, commit `8a2709446f80b9e9c6cf310bbf2de64d29a6b948` (23 December 2026), taken without its `.github` folder.
- **Code license:** MIT, copyright DINUM/Etalab (`LICENSE.md`, read 26 December 2026). We may change it and share it. We must keep the copyright and license text: the app shows it on **About and licenses**.
- **Documentation:** Etalab 2.0. We removed the `docs` folder and wrote our own.
- **Name and logo:** the project has no page with name rules that we could find. We use neither its name nor its logo, except to credit it.
- **Call engine:** LiveKit server 1.14.1, Apache-2.0, used as it is.
- **Captions:** LiveKit Agents (Apache-2.0) with the Silero voice detector (MIT). Whisper and whisper.cpp are MIT, code and models. They are downloaded only when somebody picks them.

## What we took out, and why

| Out | Why |
|---|---|
| `@libreaudio/la-call`, the extra noise filter | GPL-3.0-or-later. It is sent to every guest's browser, which would oblige us to publish the source of the web pages. The browser's own noise filter stays on. |
| French state logos, the Marianne font, ProConnect, legal pages of the Visio service | They belong to the French state |
| PostHog usage reports | No usage data leaves this app |
| Kubernetes, Outlook and Thunderbird parts | Not used, and full of the original's names |

`openair/prepare.mjs` runs before every build and stops it if a GPL, AGPL or non-commercial package gets into the pages.

The small icons are Remix Icon (Remix Icon License 1.0, January 2026): free in commercial apps, but not as a logo. Our app icon is the original OpenAir icon.

## What we added

Our look and name, sign-in with email and password (`src/backend/core/openair.py`), one front door for pages, server and calls (`openair/gateway.mjs`), assistant control (`openair/bridge.mjs`, `src/frontend/src/features/openair`), translation of captions and chat (`openair/translate.mjs`, `src/frontend/src/features/translation`), captions through any service with OpenAI's transcription format (`src/agents/openai_stt.py`), a notice to everyone while captions are on, a call layout for phones, a Windows app that needs no Docker (`openair/desktop`, what is inside: `LICENSES-windows.txt`), and start scripts.

## Getting a newer LaSuite Meet

Commit the new source on a branch from the first commit of this one, then merge it here. Read its license and `package.json` again first.

## Known gaps, 26 December 2026

- The Windows app ran with its Windows programs under Wine 9 on Linux, and calls worked, also from a second browser over https. Three things differed from the real app: PostgreSQL 15 stood in for 16, LiveKit was the Linux build of the same version, and the captions helper could not run there. It has never run on a real Windows computer.
- The Docker start, on Windows and on a server, has not been run yet: only its settings and the build of the pages were checked. `openair/run.sh` has been run.
- 20 of the original's 2,273 server tests fail without a file storage service, both before and after our changes.
- Captions and translation were tested with a pretend speech service and a pretend AI model, not yet with real ones. How well mixed Hindi and English comes out is not measured.
- Recording and written transcripts are off. They need a storage service.
- Pages other than the call have only a light look.
