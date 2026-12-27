# What this app is built from

The player is our own code. It is not based on VLC, mpv or IINA. Read on 26 Dec 2026, in each project's repository:

| Project | License | Why it isn't the base |
|---|---|---|
| VLC, VLC for Android | GPL-2.0 or later | Whoever gets the app must be offered its whole source |
| IINA | GPL-3.0 | The same, and Mac only |
| mpv | GPL-2.0 or later; LGPL-2.1 or later in a special build | The LGPL build leaves out parts, and its authors advise against it for the full program |

What the desktop program carries, unchanged:

| Part | License | Duty when we hand the program out |
|---|---|---|
| Electron 45.8.2 | MIT, with Chromium's notices | Keep `LICENSE` and `LICENSES.chromium.html` beside the program |
| FFmpeg, build by BtbN (`lgpl-shared`) | LGPL-3.0 | Keep its license, say where its source is, and let people swap its files. It is a separate program in `resources/ffmpeg`, so they can |
| Inter, Space Grotesk | SIL Open Font License 1.1 | Keep the notice |

Some video formats (H.264, AAC) are covered by patents in some countries. That is worth a lawyer's look before selling the program.
