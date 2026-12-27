# TheOpenAir Player
by Timidlly

Plays the videos and music on your own device. Nothing is uploaded.

![TheOpenAir Player](docs/screenshots/computer.webp)

## What you can use it for

**It's for** anyone who keeps videos and songs on their own device.

- **Watch a film with subtitles:** load your subtitle file, make it bigger, or shift it when it is late.
- **Read them in your language:** your own AI model translates the lines.
- **Learn from a lesson:** slow it down, repeat one part, or save a picture of the screen.
- **Fall asleep to music:** the sleep timer stops it for you.
- **Go on where you stopped:** it remembers the place.

## Pictures

| Speed, repeat a part, picture and sleep timer | In a window the size of a phone | A song |
|---|---|---|
| <img src="docs/screenshots/player-more.webp" alt="Speed, repeat a part, picture and sleep timer" width="400"> | <img src="docs/screenshots/player-phone.webp" alt="In a window the size of a phone" width="200"> | <img src="docs/screenshots/song.webp" alt="A song" width="400"> |

Taken from the app itself on Linux, with made-up names and data. The film is a drawn sample.

## Try it on Windows

There is no setup file to download yet, so the app starts from its code:

1. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
2. Open the folder `apps`, then `player`, and double-click **start-windows.bat**. If Windows asks, choose **More info**, then **Run anyway**: the file isn't signed.
3. The first start downloads the window the app runs in (about 230 MB) from its makers' own pages. Then the app opens.
4. Press **Open files**, or drop a video on the window.

It needs Windows 10 or 11 on a normal (Intel or AMD) computer. To remove it, delete the folder. It was made and tested on Linux, and has not been tried on a real Windows computer yet. To make a setup file yourself, run `sh installer.sh out` on Linux with `nsis`.

## What it does

Plays the videos and music on your own device: phone, tablet or computer. Nothing is uploaded.

- **Everywhere:** MP4, WebM, MOV and most MKV files, songs, a list with repeat and mixing, .srt/.vtt/.ass subtitles with size and delay, speed 0.25x to 4x, sound up to 200%, repeat a part, brightness and color, turn the picture, sleep timer, and it goes on where you stopped.
- **On a computer also:** AVI, WMV, FLV and older MKV files (changed on the fly), subtitles inside the video, and a choice of sound tracks.
- **Your own AI model:** translates the subtitles, from the Subtitles panel. Add the model once in TheOpenAir Hub, under AI models, and open the player from the Hub. It says when an online model gets the lines, and nothing is sent before you pick a language.
- **For the assistant:** 24 actions such as `open_video`, `seek` and `set_subtitles`, plus look, tap, type and scroll. Every button in the app uses the same list, in `web/actions.js`.

## Run it

```
node build.mjs                      # makes dist/, the finished web app. Nothing to install.
```

- **In the Hub:** copy `dist/` to the Hub's `apps/player/`.
- **As a desktop program:** `sh pack.sh out`, then run Electron on `out/`. `sh windows.sh out` makes the Windows zip from any computer.
- **One page:** `node single.mjs player.html`

## Tests

`test/desktop.mjs` and `test/phone.mjs` start the desktop app and use it the way the assistant does, over MCP. They need `ELECTRON`, `APP` (from pack.sh), `MEDIA` (test files), `SHOTS` (folder for pictures) and `OPENAIR_FFMPEG` (folder with ffmpeg and ffprobe).

## Where things are

`web/brand.js` holds the name, in one place. `web/player.js` is the player, `web/subs.js` reads subtitles. `desktop/` is the window for computers: it answers only its own page and an agent with the key. `openair/` is a copy of [`apps/shared`](../shared): change it there, then run `sh openair/update.sh`.

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
