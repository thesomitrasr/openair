# TheOpenAir Motion
by Timidlly

Make moving titles, posts and stories on your own device, and save them as video. Our own code, not based on another app.

![TheOpenAir Motion on a computer](docs/computer.png)

## What you can use it for

**It's for** people who post stories, teach, or need a moving title for a video.

- **Make a moving title:** pick a ready part, change the words, and save it as MP4.
- **Make a story for your shop:** your photo, your offer and a song under it.
- **Bring your logo to life:** let it spring in at the start of every video.
- **Make a GIF:** save a short loop for a chat or a website.

## Pictures

| In a window the size of a phone |
|---|
| <img src="docs/phone.png" alt="In a window the size of a phone" width="200"> |

Taken from the app itself on Linux, with made-up names and data. The small bar with **Stop** shows the assistant working in the app.

## Try it on Windows

There is no setup file to download yet, so the app starts from its code:

1. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
2. Open the folder `apps`, then `motion`, and double-click **start-windows.bat**. If Windows asks, choose **More info**, then **Run anyway**: the file isn't signed.
3. The first start downloads the window the app runs in (about 150 MB) from its makers' own pages. Then the app opens.

It needs Windows 10 or 11 on a normal (Intel or AMD) computer. To remove it, delete the folder. It was made and tested on Linux, and has not been tried on a real Windows computer yet. To make a setup file yourself, run `sh installer.sh out` on Linux with `nsis`.

## What it does

- **Moves without work:** pick how a thing comes in, what it does while it is there, and how it goes: 12 ways in and out, 6 that go on all the time.
- **From place to place:** press **Key here**, go to another time and move it. It travels between the two by itself, in 8 ways such as smooth, bounce and spring.
- **7 ready parts:** title, name at the bottom, quote, 3-2-1, logo, list and thank you.
- **Things:** text, boxes, ovals, lines, photos and 130 icons. **Sound:** one song or voice under it.
- **Save** as MP4, WebM, GIF or a picture of one moment, or the animation itself (.oamotion) to go on later. Up to 5 minutes, up to 60 pictures a second.
- **8 fonts,** Hindi too. **Without internet:** nothing leaves the device.
- **Animate with AI:** say what you want and your own AI model makes the layers, which you can change like any other. Add the model once in TheOpenAir Hub, under AI models, and open Motion from the Hub. Only your words are sent.
- **For the assistant:** 23 actions such as `new_animation`, `add_scene_part`, `add_key` and `save_video`, plus look, tap, type and scroll. Every button uses the same list, in `web/actions.js`.

It is for titles, posts and stories. To cut and join filmed videos, use TheOpenAir Video. It has no bones for characters and no special effects from Natron.

## Run it

```
node build.mjs        # makes dist/, the finished web app. Nothing to install.
sh pack.sh out        # the desktop program's folder, for Electron
sh installer.sh out   # the Windows installer, made on Linux with nsis
```

In the Hub: copy `dist/` to the Hub's `apps/motion/`.

## Tests

With `ELECTRON`, `APP` (from pack.sh), `MEDIA`, `FFPROBE` and `SHOTS` set: `test/motion.mjs` (the assistant's actions, and the saved videos checked picture by picture), `test/hands.mjs` (mouse, fingers and keys), `test/phone.mjs` (phone size) and `test/ai.mjs` (through the Hub, with a pretend model).

## Where things are

`web/brand.js` holds the name, in one place. `web/anim.js` knows where everything is at a moment, `web/model.js` draws it (shared with TheOpenAir Design), `web/motion.js` is the screen, `web/kit.js` has the small parts. `web/vendor/mediabunny.js` writes the video files: it is Mediabunny, unchanged, under the Mozilla Public License 2.0. `shell/` is the window for computers. `openair/` is a copy of [`apps/shared`](../shared): change it there, then run `sh openair/update.sh`.

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
