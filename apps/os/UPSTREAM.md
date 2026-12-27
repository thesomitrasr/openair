# What TheOpenAir OS is made of

Our own work: `shell/`, `files/`, `build.sh`, `customize.sh`, the Hub, the Browser and the start-up screen. Everything else is taken from the base's own package servers, unchanged but for what `trim.sh` takes out.

| Base | For | Rule |
|---|---|---|
| Ubuntu 24.04 (`BASE=noble`) | our own tests | Canonical's policy allows a changed Ubuntu for your own use. To hand one out, it wants an approval, or its marks removed and the packages built again. |
| Debian 13 (`BASE=trixie`) | anything given to others | Free to change and share. We may say it is based on Debian, and may not use its name or logo as ours. Not built yet. |

- **Wine 9.0** (LGPL-2.1 or later) runs Windows programs. It comes from the base's own packages as a separate program. `trim.sh` takes the debugging data out of its `.dll` files and leaves out two parts for 32 bit programs (cameras, Wayland); nothing else in it is changed. Whoever gets an image has the right to its source and to put their own Wine in its place. No Microsoft file is in the image. Windows is a trademark of Microsoft, and TheOpenAir OS is not made or endorsed by Microsoft or by the Wine project.
- `trim.sh` also puts empty libraries in the place of speech and video encoders that the video player never calls. `/usr/share/theopenair/trimmed` lists every package it made smaller.
- The Linux kernel is GPL-2.0. Each program keeps its license in `/usr/share/doc/<program>/copyright` in the system.
- **Before giving an image to anyone else:** build it on Debian, and offer the source of its GPL and LGPL programs for as long as the image is offered. The simplest way is to keep Debian's source packages of the same day beside it.
- Electron (MIT) and Chromium (BSD-3 and others): their license files are in `/opt/theopenair/electron` and `/opt/theopenair/browser`.
- Linux is the registered trademark of Linus Torvalds. TheOpenAir OS is not made or endorsed by Canonical, Debian or any of these projects.
