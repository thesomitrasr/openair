# Licences

**Timidlly's own code is under the [MIT License](LICENSE).** You may use it, change it and share it, also in things you sell, as long as the licence text stays with it.

Some folders are built on other projects. Each keeps its own licence, and the names of the original projects are used only to say where the code comes from. None of those projects made or endorsed TheOpenAir.

| Folder | Built on | Licence of the folder |
|---|---|---|
| `android/` | Our own code, with ideas and parts listed in [THIRD_PARTY_NOTICES.txt](android/THIRD_PARTY_NOTICES.txt) | MIT |
| `desktop/` | [Freefall](https://github.com/walidboulanouar/freefall) | MIT |
| `apps/hub`, `apps/browser`, `apps/office`, `apps/accounts`, `apps/pdf`, `apps/photo`, `apps/design`, `apps/motion`, `apps/3d`, `apps/player`, `apps/social`, `apps/shared` | Our own code | MIT |
| `apps/code` | Our own code that changes [VS Code's open source](https://github.com/microsoft/vscode) while it is built. That source isn't in here. | MIT, and Microsoft's MIT for VS Code |
| `apps/voice` | Our own app, with [Chatterbox](https://github.com/resemble-ai/chatterbox) by Resemble AI in `engine/chatterbox` | MIT, both |
| `apps/video` | [OpenCut Classic](https://github.com/OpenCut-app/opencut-classic) | MIT |
| `apps/meet` | [LaSuite Meet](https://github.com/suitenumerique/meet) by DINUM/Etalab | MIT |
| `apps/draw` | [Graphite](https://github.com/GraphiteEditor/Graphite) | MIT or Apache-2.0, as you choose |
| `apps/server` | [Dokploy](https://github.com/Dokploy/dokploy), without its paid parts | Apache-2.0 |
| `apps/os` | Our own scripts. The system they put together comes from Ubuntu or Debian, each program with its own licence. | MIT for the scripts |

`UPSTREAM.md` in a folder says which version it started from and what was changed.

## Parts with rules of their own

- **`apps/browser/lists/`**: EasyList and EasyPrivacy, by [the EasyList authors](https://easylist.to), under GPL-3.0 or CC BY-SA 3.0. They are separate data files, not part of the program.
- **`soundtouchjs`** in `apps/video` is under LGPL-2.1 and stays in a file of its own. **Mediabunny** in `apps/video`, `apps/motion` and `apps/3d` is under MPL-2.0 and unchanged.
- **Fonts** (Inter, Space Grotesk, Hind and others) are under the SIL Open Font License. The licence is beside them or in the app's `licenses.txt`.
- The finished web pages in `dist` folders hold more small parts. Each has its list in `licenses.txt`.

## Names and logos

The OpenAir, TheOpenAir and Timidlly names and logos are not covered by any of these licences. If you publish a changed version, give it your own name and logo.

This is our reading of the licences, not a lawyer's advice.
