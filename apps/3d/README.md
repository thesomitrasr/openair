# TheOpenAir 3D
by Timidlly

Build 3D scenes, 3D words and things to print on your own device. Our own code, not based on another app.

![TheOpenAir 3D on a computer](docs/computer.png)

## What you can use it for

**It's for** beginners in 3D, teachers, and people with a 3D printer.

- **Make 3D words:** your shop's name in English or Hindi, in metal, glass or clay.
- **Print something:** build a stand or a name plate and save it as STL in the size you say.
- **Show a room or a shop:** put houses, trees and tables together and save a picture or a video once around.
- **Make a part for a game or a website:** save it as GLB, which Blender opens too.

## Pictures

| In a window the size of a phone |
|---|
| <img src="docs/phone.png" alt="In a window the size of a phone" width="200"> |

Taken from the app itself on Linux, with made-up names and data. The small bar with **Stop** shows the assistant working in the app.

## Try it on Windows

There is no setup file to download yet, so the app starts from its code:

1. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
2. Open the folder `apps`, then `3d`, and double-click **start-windows.bat**. If Windows asks, choose **More info**, then **Run anyway**: the file isn't signed.
3. The first start downloads the window the app runs in (about 150 MB) from its makers' own pages. Then the app opens.

It needs Windows 10 or 11 on a normal (Intel or AMD) computer. To remove it, delete the folder. It was made and tested on Linux, and has not been tried on a real Windows computer yet. To make a setup file yourself, run `sh installer.sh out` on Linux with `nsis`.

## What it does

- **14 shapes:** box, ball, cylinder, cone, ring, pyramid, pill, half ball, roof, star, heart, gem, plate and words. Words work in every script your device can write, Hindi too, in 5 fonts.
- **10 ready things** made of those shapes: house, tree, table, chair, car, robot, snowman, mug, lamp and a stand. Change every part.
- **Move, turn and size** with the arrows, or push a thing over the floor with a finger or the mouse. **Put down** lets it stand on the floor or on what is under it. Copies in a row or a circle, groups, line up, undo.
- **Made of:** plain, soft clay, shiny, metal, glass or glowing, in any color, or with your photo on it.
- **Light:** soft, sunny, studio, evening and night, with real shadows.
- **Opens** 3D models: GLB, glTF in one file, OBJ and STL.
- **Saves** a picture (also with nothing behind it, up to 8192 pixels), a video once around, a 3D model as GLB for Blender, games and websites, STL for a 3D printer in the size you say, or OBJ, and the scene itself (.oa3d) to go on later.
- **Without internet:** nothing leaves the device.
- **Make with AI:** say what you want and your own AI model builds it from shapes, which you can change like any other. Add the model once in TheOpenAir Hub, under AI models, and open 3D from the Hub. Only your words are sent.
- **For the assistant:** 24 actions such as `add_shape`, `add_thing`, `copy_items`, `look_from` and `save_model`, plus look, tap, type and scroll. Every button uses the same list, in `web/actions.js`.

It is much simpler than Blender: it can't sculpt, bend a shape point by point, cut one shape out of another, or move characters. Blender itself stays free to use beside it, and opens what you save here.

## Run it

```
node build.mjs        # makes dist/, the finished web app. Nothing to install.
sh pack.sh out        # the desktop program's folder, for Electron
sh installer.sh out   # the Windows installer, made on Linux with nsis
```

In the Hub: copy `dist/` to the Hub's `apps/3d/`.

## Tests

With `ELECTRON`, `APP` (from pack.sh), `MEDIA`, `FFPROBE` and `SHOTS` set: `test/three.mjs` (the assistant's actions, and the saved models measured), `test/hands.mjs` (mouse, fingers and keys), `test/phone.mjs` (phone size) and `test/ai.mjs` (through the Hub, with a pretend model).

## Where things are

`web/brand.js` holds the name, in one place. `web/world.js` knows the shapes, looks, words and light, `web/editor.js` is the screen, `web/kit.js` has the small parts. `web/vendor/three.js` draws: it is three.js r188 with the parts named in `docs/three-entry.js`, under the MIT License. `web/vendor/mediabunny.js` writes the video files: it is Mediabunny, unchanged, under the Mozilla Public License 2.0. `shell/` is the window for computers. `openair/` is a copy of [`apps/shared`](../shared): change it there, then run `sh openair/update.sh`.

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
