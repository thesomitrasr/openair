# TheOpenAir Photo
by Timidlly

Makes your photos better on your own device. Our own code, not based on another app.

![TheOpenAir Photo on a computer](docs/computer.png)

## What you can use it for

**It's for** anyone with photos to put right or to share.

- **Fix a dark or dull photo:** press **Make it better**, or move the sliders yourself.
- **Make a greeting:** put *Happy Diwali* on a photo, in English or Hindi letters.
- **Hide a face or a number:** cover it with squares before you share the photo.
- **Clean up a product picture:** remove spots and clear a plain background.
- **Fit it for a post:** cut it to a ready shape.

## Pictures

| The filters | In a window the size of a phone |
|---|---|
| <img src="docs/screenshots/filters.webp" alt="The filters" width="400"> | <img src="docs/phone.png" alt="In a window the size of a phone" width="200"> |

Taken from the app itself on Linux, with made-up names and data. The small bar with **Stop** shows the assistant working in the app.

## Try it on Windows

There is no setup file to download yet, so the app starts from its code:

1. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
2. Open the folder `apps`, then `photo`, and double-click **start-windows.bat**. If Windows asks, choose **More info**, then **Run anyway**: the file isn't signed.
3. The first start downloads the window the app runs in (about 150 MB) from its makers' own pages. Then the app opens.

It needs Windows 10 or 11 on a normal (Intel or AMD) computer. To remove it, delete the folder. It was made and tested on Linux, and has not been tried on a real Windows computer yet. To make a setup file yourself, run `sh installer.sh out` on Linux with `nsis`.

## What it does

- **Light and colors:** 12 sliders, 12 filters, and "Make it better", which picks settings that suit the photo.
- **Crop:** ready shapes, turn, mirror, straighten and a new size.
- **Words, drawing, shapes and more photos,** each on its own layer. 8 fonts, Hindi too.
- **Retouch:** remove a spot, hide a face or a number with squares, blur, erase, and clear a plain background.
- **Save** as JPG, PNG or WebP, or as a project (.oaphoto) that keeps the layers. The original file is never changed, and place and camera details are left out.
- **Without internet:** nothing leaves the device.
- **Edit with AI:** say what you want and your own AI model picks the steps. Add the model once in TheOpenAir Hub, under AI models, and open Photo from the Hub. Only your words and the settings are sent. "Describe the photo" sends a small copy of the photo, and says so.
- **For the assistant:** 25 actions such as `open_picture`, `adjust`, `add_text`, `remove_spot` and `save_picture`, plus look, tap, type and scroll. Every button uses the same list, in `web/actions.js`.

It opens JPG, PNG, WebP, GIF, BMP, AVIF and SVG. It does not open camera RAW, PSD or HEIC files yet. Pictures over 50 megapixels are made smaller first.

## Run it

```
node build.mjs        # makes dist/, the finished web app. Nothing to install.
sh pack.sh out        # the desktop program's folder, for Electron
sh installer.sh out   # the Windows installer, made on Linux with nsis
```

In the Hub: copy `dist/` to the Hub's `apps/photo/`.

## Tests

`python3 test/make-media.py folder` makes the test pictures. Then, with `ELECTRON`, `APP` (from pack.sh), `MEDIA` and `SHOTS` set: `test/photo.mjs` (the assistant's actions, checked in the saved files), `test/hands.mjs` (mouse, fingers and keys), `test/phone.mjs` (phone size), `test/same.mjs` (same colors with and without a graphics card) and `test/ai.mjs` (through the Hub, with a pretend model).

## Where things are

`web/brand.js` holds the name, in one place. `web/engine.js` makes the picture, `web/photo.js` is the screen. `shell/` is the window for computers. `openair/` is a copy of [`apps/shared`](../shared): change it there, then run `sh openair/update.sh`.

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
