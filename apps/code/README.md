# TheOpenAir Code
by Timidlly

A full code editor with a green glass look: files, search, terminal, Git changes, previews, your own AI model, and thousands of extensions from Open VSX. No tracking and no sign-in.

![TheOpenAir Code](docs/screenshots/computer.webp)

## What you can use it for

**It's for** people who write programs or websites, and people who are learning to.

- **Build a website or an app:** files, search, colors, previews and thousands of extensions in one window.
- **Understand code you didn't write:** ask your AI what it does, where the mistakes are, and put its answer in the file.
- **Run it right there:** the terminal is part of the window.
- **See what changed:** Git changes are marked beside your files.
- **Fix something from your phone:** the Android app edits, saves and searches files, and asks your AI.

## Pictures

| The terminal and the files of a practice project | The Android layout, at phone size in a browser |
|---|---|
| <img src="docs/screenshots/code-terminal.webp" alt="The terminal and the files of a practice project" width="400"> | <img src="docs/screenshots/code-android.webp" alt="The Android layout, at phone size in a browser" width="400"> |

Taken from the app itself on Linux, with made-up names and data. The AI's answer comes from a stand-in model.

## Get it

There is no setup file to download yet. You build it from VS Code's own source, on Linux: see [how this is built](#how-this-is-built). It takes about 12 GB of disk and a while.

**Tested:** on Linux the window, folders, saving, search, terminal, Git, previews and AI. In Wine, a stand-in for Windows, the setup file goes in and out cleanly and the editor opens a folder, saves and searches. **Not tested:** the Windows window and terminal, which Wine can't show, and a real Windows computer.

## Mac

There is no Mac app yet: that has to be built on a Mac. The page edition works in Chrome on a Mac: build it with `build.sh`, then `node serve.mjs`.

## Android

The project is in [`android`](android). A test app was tried on an Android 15 emulator, not on a real phone, and isn't here to download. On the phone you can edit, save, search, preview Markdown and ask your AI model. A phone can't do these, so the Android app doesn't have them: a terminal, running or debugging programs, and Git.

## Ask AI

Press the speech bubble with the star on the left. It explains your code, finds mistakes, makes it simpler or writes tests, and puts the answer in your file when you press **Put in the file**.

On a computer you add your model once in TheOpenAir Hub: Claude, Gemini, OpenAI, one on your own computer, and others. On Android you add it in the app. The panel says when what you send leaves your device. Without a model everything else works.

## What the assistant can do

- With TheOpenAir Hub running, it sees and uses the whole editor the way it uses a phone.
- It also has its own tools: list, open, read, search, create and change files, see what changed, and run a command in the terminal, over MCP at `http://127.0.0.1:8795/mcp`. The key is in `.openair-code/assistant.key` in your home folder. It stays inside the open folder, and it can't run or change anything until you trust that folder.

## What it asks the internet for

Nothing about you. On start, and when you search for extensions, it asks open-vsx.org which extensions there are. Extensions that you add may contact their own makers. Ask AI contacts the model that you picked.

## How this is built

VS Code's own source is large, so it isn't copied here. `build.sh` gets it from Microsoft's public repo at a fixed version, and `apply.mjs` turns it into this app.

| | |
|---|---|
| `brand/` | Name, original OpenAir logo, colors, glass |
| `apply.mjs` | Every change to VS Code's source |
| `extension/` | Our built-in extensions: the look, Ask AI, and the assistant's tools |
| `desktop/` | The window for Windows and Linux, and `pack.mjs` that makes the programs |
| `android/` | The Android app |
| `web/`, `run/`, `page/` | The page edition, the starter without a window, and what joins them to the Hub |
| `pack.mjs`, `pack-web.mjs` | Finish each edition after the build |
| `build.sh` | Does it all: `sh build.sh <empty work folder>` |

The setup file is made with the family's `openair/installer/build-windows.sh` from [`apps/shared`](../shared).

Where it comes from and what we changed: [UPSTREAM.md](UPSTREAM.md).

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
