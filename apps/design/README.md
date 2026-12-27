# TheOpenAir Design
by Timidlly

Design apps, websites and posts on your own device, and try them with working links. Our own code, not based on another app.

![TheOpenAir Design on a computer](docs/computer.png)

## What you can use it for

**It's for** people with an idea for an app, a website or a post who want to show it before it's built.

- **Show your app idea:** put ready blocks on phone screens, link the buttons, and press **Play** to try it.
- **Plan a website:** save the design as one web page with working links and send it to a client.
- **Make posts and visiting cards:** boards in the right size are ready.
- **Change the look in one go:** one new main color changes every block.

## Pictures

| In a window the size of a phone |
|---|
| <img src="docs/phone.png" alt="In a window the size of a phone" width="200"> |

Taken from the app itself on Linux, with made-up names and data. The small bar with **Stop** shows the assistant working in the app.

## Try it on Windows

There is no setup file to download yet, so the app starts from its code:

1. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
2. Open the folder `apps`, then `design`, and double-click **start-windows.bat**. If Windows asks, choose **More info**, then **Run anyway**: the file isn't signed.
3. The first start downloads the window the app runs in (about 150 MB) from its makers' own pages. Then the app opens.

It needs Windows 10 or 11 on a normal (Intel or AMD) computer. To remove it, delete the folder. It was made and tested on Linux, and has not been tried on a real Windows computer yet. To make a setup file yourself, run `sh installer.sh out` on Linux with `nsis`.

## What it does

- **Boards** for a phone, tablet, computer, website, post, story, slide, visiting card or A4 page, as many as you like, side by side.
- **Things on them:** text, boxes, ovals, lines, photos and 130 icons. They line up with each other by themselves.
- **13 ready blocks:** buttons, text field, search, top and bottom bar, big start, card, list, price, person, switch and messages. They use your main color, and one change of the main color changes it everywhere.
- **Play:** link a button to another board and try the design like a real app.
- **Save** a board as PNG, JPG or SVG, the whole design as one web page with working links, or the design itself (.oadesign) to go on later.
- **8 fonts,** Hindi too. **Without internet:** nothing leaves the device.
- **Design with AI:** say what you want and your own AI model makes the screens, which you can change like any other. Add the model once in TheOpenAir Hub, under AI models, and open Design from the Hub. Only your words are sent.
- **For the assistant:** 24 actions such as `new_design`, `add_block`, `link_item`, `play` and `export`, plus look, tap, type and scroll. Every button uses the same list, in `web/actions.js`.

It is for one person at a time: working on one design together, as in Penpot or Figma, is not in it. It does not open Figma or Penpot files.

## Run it

```
node build.mjs        # makes dist/, the finished web app. Nothing to install.
sh pack.sh out        # the desktop program's folder, for Electron
sh installer.sh out   # the Windows installer, made on Linux with nsis
```

In the Hub: copy `dist/` to the Hub's `apps/design/`.

## Tests

With `ELECTRON`, `APP` (from pack.sh), `MEDIA` and `SHOTS` set: `test/design.mjs` (the assistant's actions and the saved files), `test/hands.mjs` (mouse, fingers and keys), `test/phone.mjs` (phone size) and `test/ai.mjs` (through the Hub, with a pretend model).

## Where things are

`web/brand.js` holds the name, in one place. `web/model.js` draws the boards and writes SVG and web pages, `web/design.js` is the screen, `web/kit.js` has the small parts. `shell/` is the window for computers. `openair/` is a copy of [`apps/shared`](../shared): change it there, then run `sh openair/update.sh`.

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
