# TheOpenAir Voice, by Timidlly

Read a short text aloud once. After that, type anything, and the app says it in your own voice. It speaks 23 languages, Hindi and English among them. Everything stays on your computer.

![TheOpenAir Voice](docs/screenshots/computer.webp)

## What you can use it for

**It's for** people who make videos or lessons, and people who want to rest their voice.

- **Speak over your videos:** type the text and get it in your own voice, without recording each line.
- **Say it in another language:** the same voice in 23 languages, Hindi and English among them.
- **Make a phone or shop message:** change the words later without recording again.
- **Check a sound:** find out if a clip was made here.

## Pictures

| Type what it should say | You agree by reading a fresh text aloud | Was this sound made here? |
|---|---|---|
| <img src="docs/screenshots/speak.webp" alt="Type what it should say" width="200"> | <img src="docs/screenshots/read-aloud.webp" alt="You agree by reading a fresh text aloud" width="200"> | <img src="docs/screenshots/voice-check.webp" alt="Was this sound made here?" width="400"> |

Taken from the app itself on Linux, with made-up names and data. The voice engine wasn't installed for these pictures. The tall ones are at phone size.

## Try it on Windows

1. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it, choose **Extract All**, open the folder `apps`, then `voice`, and double-click **start-windows.bat**. The first time it may download about 150 MB. If Windows asks, choose **More info**, then **Run anyway**: the file isn't signed. There is no setup file to download yet.
2. Press **Add my voice**, write your name and read the text aloud.
3. Press **Get the voice engine**. It downloads about 1 GB, or up to 3 GB with an NVIDIA graphics card, and up to 4 GB of voice models the first time a voice speaks. Until then you hear a humming test sound.
4. Go to **Speak**, type a text and press **Make the sound**.

You need Windows 10 or 11, 8 GB of memory (16 GB is better) and 10 GB of free disk. English is quick on a plain computer. Hindi and the other languages use a larger model: without a graphics card, expect to wait much longer than the speech itself lasts.

It has been tested on Linux with the test sound and a pretend engine. The real engine and a real Windows computer have not been tried yet.

**Linux and Mac:** install [Node.js](https://nodejs.org) 20 or later and [uv](https://docs.astral.sh/uv), run `node server.mjs` in the folder and open http://127.0.0.1:8784.

## Only your own voice

- A voice starts only from its owner reading a fresh text aloud in the app, in which they agree. A recording from a file or a video doesn't work, and an assistant can't do it for you. The recording is kept as proof.
- The app can't hear who is reading. Don't use it on someone who hasn't agreed.
- Every clip is marked as made with AI: in the file, and with Chatterbox's hidden mark in the sound. **Check a sound** looks for both.
- Delete a voice, and its recording and all its clips go too.
- It listens on this computer only. Voices, clips and the engine are in the folder `.openair\voice` of your user. Removing the app leaves that folder: delete it yourself if you want.

## Your assistant

It can use a voice only after you turn on **My assistant may use this voice**. It answers on `/mcp` with the key in `~/.openair/voice/key`, and `openair.app.json` lists what it can do: speak, play, list, save and delete clips.

## Your own trained voice

A voice that you trained yourself with [Piper](https://github.com/OHF-Voice/piper1-gpl) can speak here too. Piper is GPL, so it is not in this app: install it yourself in `~/.openair/voice/piper` (`python -m venv ~/.openair/voice/piper`, then its `pip install piper-tts`), and put `name.onnx` and `name.onnx.json` in `~/.openair/voice/trained`.

## Where things are

| | |
|---|---|
| `server.mjs`, `store.mjs`, `consent.mjs`, `wav.mjs`, `web/` | The app: our own code, with no packages |
| `engine.mjs`, `engine/engine.py`, `engine/install.mjs` | Our way in to Chatterbox. `engine/requirements.txt` has the exact version of every part |
| `engine/chatterbox` | Chatterbox, see [UPSTREAM.md](UPSTREAM.md) |
| `desktop/` | The Windows app and `build.sh`, which makes its setup file on Linux |
| `openair/` | The family's look and connection, from [`apps/shared`](../shared). Don't edit it here |

Check a change: `node --test test/test.mjs`.

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
