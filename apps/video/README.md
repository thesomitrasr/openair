# TheOpenAir Video
by Timidlly

A video editor for your own computer and phone. Nothing you make is uploaded.

![TheOpenAir Video](docs/screenshots/computer.webp)

## What you can use it for

**It's for** people who make reels, lessons and family films.

- **Make a reel:** pick the tall shape, cut the best parts and put words on them.
- **Join your holiday clips:** put them one after another, with music under them, and save one MP4.
- **Add subtitles:** open a subtitle file, and translate it with your own AI model.
- **Put photos in a film:** give each photo a few seconds between the clips.

## Pictures

| A tall video, in a window the size of a phone |
|---|
| <img src="docs/screenshots/video-phone.webp" alt="A tall video, in a window the size of a phone" width="200"> |

Taken from the app itself on Linux, with made-up names and data. The film is a drawn sample.

## Try it on Windows

There is no setup file to download yet, so the app starts from its code:

1. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
2. Open the folder `apps`, then `video`, and double-click **start-windows.bat**. If Windows asks, choose **More info**, then **Run anyway**: the file isn't signed.
3. The first start downloads the window the app runs in (about 150 MB) from its makers' own pages. Then the app opens.
4. Press **New project**, then add your videos. **Export** saves an MP4.

It needs Windows 10 or 11 on a normal (Intel or AMD) computer. To remove it, delete the folder. It was made and tested on Linux, and has not been tried on a real Windows computer yet. To make a setup file yourself, run `sh installer.sh out` on Linux with `nsis`.

## What it does

Cut, join, add words, music and subtitles, and export an MP4 or WebM, all on your own device. It is based on OpenCut Classic (MIT). It is not made or endorsed by the OpenCut project.

- **On a phone and a computer:** the phone gets its own layout, with the panels in a sheet from below.
- **Our own changes:** no server, no account, no tracking; the TheOpenAir look; AAC sound in every MP4; a shape you pick stays; Undo works for the assistant's changes too.
- **Your own AI model:** translates every title and caption, from the Captions panel. Add the model once in TheOpenAir Hub, under AI models, and open the editor from the Hub. It says when an online model gets the words.
- **For the assistant:** 19 actions such as `add_media`, `split`, `add_text` and `export_video`, in `apps/web/src/openair/`, plus look, tap, type and scroll.

```
bun install && node build.mjs     # makes dist/, the finished web app
sh pack.sh out                     # the desktop program's folder, for Electron
```

In the Hub: copy `dist/` to the Hub's `apps/video/`. It needs `"isolated": true`, which is set.

**What uses the internet:** picking a Google font, and making automatic captions (it downloads a Whisper model once from Hugging Face). Nothing you make is sent anywhere.

**Not shown yet:** Sounds (needs a Freesound key), Transitions and Adjustment (unfinished in OpenCut).

Tests: `test/video.mjs` makes a real video through the assistant's actions and checks the exported file; `test/look.mjs` checks the phone and dark views. The variables are in the files.

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
