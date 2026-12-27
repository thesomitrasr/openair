# TheOpenAir Draw
by Timidlly

Draw logos, posters and pictures on your own device. It is based on Graphite. It is not made or endorsed by the Graphite project.

![TheOpenAir Draw](docs/screenshots/computer.webp)

## What you can use it for

**It's for** people who need a logo, a poster or a picture that stays sharp at any size.

- **Make a logo:** draw it from shapes and save it as SVG, sharp on a card and on a wall.
- **Make a poster:** words, photos and gradients in layers, saved as PDF for the printer.
- **Start from a sentence:** say what you want, and your own AI model draws it as layers you can change.
- **Change an old step:** go back to any shape or color later, without starting again.

## Pictures

| In a window the size of a phone | Draw with AI: write what you want |
|---|---|
| <img src="docs/screenshots/phone.webp" alt="In a window the size of a phone" width="200"> | <img src="docs/screenshots/draw-with-ai.webp" alt="Draw with AI: write what you want" width="200"> |

Taken from the app itself on Linux, with made-up names and data. The small bar with **Stop** shows the assistant working in the app.

## Try it on Windows

There is no setup file to download yet, so the app starts from its code:

1. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
2. Open the folder `apps`, then `draw`, and double-click **start-windows.bat**. If Windows asks, choose **More info**, then **Run anyway**: the file isn't signed.
3. The first start downloads the window the app runs in (about 150 MB) from its makers' own pages. Then the app opens.

It needs Windows 10 or 11 on a normal (Intel or AMD) computer. To remove it, delete the folder. It was made and tested on Linux, and has not been tried on a real Windows computer yet. To make a setup file yourself, run `sh installer.sh out` on Linux with `nsis`.

## What it does

- **Draw:** shapes, pen, pencil, words, gradients, photos, layers and groups. Every step can be changed later.
- **Save as** PNG, JPG, WebP, SVG or PDF. 15 fonts come with it, some with Hindi letters.
- **Without internet:** nothing you draw leaves the device.
- **For the assistant:** 23 actions such as `new_drawing`, `add_shape`, `add_text`, `add_svg` and `export`, plus look, tap, type and scroll.
- **Draw with AI:** say what you want and your own AI model draws it as layers. Add the model once in TheOpenAir Hub, under AI models, and open Draw from the Hub. The window says when an online model gets your words.

## Build it

```
cd frontend && npm ci --ignore-scripts && cd ..
sh engine.sh          # the drawing engine, Rust to WebAssembly: about 10 minutes
node build.mjs        # makes dist/, the finished web app
sh pack.sh out        # the desktop program's folder, for Electron
sh installer.sh out   # the Windows installer, made on Linux with nsis
```

In the Hub: copy `dist/` to the Hub's `apps/draw/`. `test/draw.mjs` makes a poster through the assistant's actions and checks the exported files.

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
