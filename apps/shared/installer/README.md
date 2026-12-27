# Installers

One recipe for every app, so they all install, update and leave the same way. The person double-clicks one file.

## Windows
`build-windows.sh` turns a finished app folder into one setup file. It runs on Linux: `apt install nsis`, and Python with Pillow for the icon.

```
npx electron-builder --win dir --x64          # leaves dist/win-unpacked; the full "nsis" target needs wine and fails here
NAME="TheOpenAir Player" SLUG=player VERSION=0.1.0 FOLDER=dist/win-unpacked EXE="TheOpenAir Player.exe" \
OUT=dist/TheOpenAir-Player-0.1.0-windows-setup.exe bash openair/installer/build-windows.sh
```

- Installs for the person only, in `%LOCALAPPDATA%\Programs\TheOpenAir\<slug>`. No administrator.
- Start menu and desktop shortcuts, an entry under Installed apps, and an uninstaller. A newer setup file replaces the older version. Files and settings stay.
- The icon is `icons/png/<slug>-512.png`, the original logo.
- `EXTRA=file.nsh` adds steps, with the macros `EXTRA_INSTALL` and `EXTRA_REMOVE`. The Browser uses it to be listed under Default apps.
- Name the file `TheOpenAir-<App>-<version>-windows-setup.exe`.
- A web app without its own window doesn't need one: put it in the Hub's `apps` folder and it comes with the Hub. If it should install by itself, `hub/desktop/main.cjs` shows a small window for it.

**Not signed.** Windows shows "Windows protected your PC": More info, Run anyway. Only a code signing certificate in the company's name ends that. Say so in the README, and never tell people to turn the protection off.

**Not tried on Windows yet.** The setup files were tried in Wine, a stand-in for Windows. Say so until someone has tried yours on a real one.

## In the Hub
An installed app shows itself in the Hub by writing `~/.config/openair-hub/apps/<slug>/openair.app.json` with its icon beside it, each time it starts. `joinHub()` in the Browser's `src/main.mjs` does that. The uninstaller removes that folder.

## Linux
`electron-builder --linux` with the targets `AppImage` and `deb`, named `TheOpenAir-<App>-<version>-linux-<arch>`.

## Mac
`electron-builder --mac` on a Mac only.
