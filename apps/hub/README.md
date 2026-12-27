# TheOpenAir Hub
by Timidlly

One home for all TheOpenAir apps, your files and your AI models.

![TheOpenAir Hub](docs/screenshots/computer.webp)

## What you can use it for

**It's for** anyone who uses more than one TheOpenAir app.

- **Open everything from one place:** find an app or a file by typing a few letters.
- **Add your AI once:** put in your Claude, Gemini or OpenAI key, or a model on your own computer, and every app can use it.
- **Pass a file from app to app:** save a poster in Draw, then open it in PDF. All apps share one folder.
- **Let your assistant work for you:** connect your own AI agent, and it can open apps, tap and type for you. **Stop** ends it at once.

## Pictures

| Your AI models, and which app uses which | In a window the size of a phone |
|---|---|
| <img src="docs/screenshots/ai-models.webp" alt="Your AI models, and which app uses which" width="400"> | <img src="docs/screenshots/hub-phone.webp" alt="In a window the size of a phone" width="200"> |

Taken from the app itself on Linux, with made-up names and data. The Hub comes with PDF. You add the other apps to it.

## Try it on Windows
1. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
2. Open the folder `apps`, then `hub`, and double-click **start-windows.bat**. The first time it may download about 150 MB.

There is no setup file to download yet. Windows may say "Windows protected your PC", because the file isn't signed: choose **More info**, then **Run anyway**. It has been tested on Linux only, not on a real Windows computer yet. TheOpenAir PDF comes with it.

**Linux and Mac:** install [Node.js](https://nodejs.org), then type `node hub.mjs` in the folder.

To add another app, put its folder in `apps`.

## What it is
One home for the family's apps, and the one door through which the TheOpenAir assistant, or another AI agent, uses them.

```
node hub.mjs        # Node 20 or later, nothing to install. Then open http://127.0.0.1:8770
```

- **Apps:** each folder in `apps/` (or `~/.config/openair-hub/apps/`) with an `openair.app.json`. Web apps are served from here; desktop programs are started.
- **Files:** `~/TheOpenAir` is shared by all apps. Nothing in it is replaced: a second `a.pdf` becomes `a 2.pdf`.
- **AI models:** add a model once and every app can use it. A model on your own computer (Ollama, LM Studio), Claude, Gemini, OpenAI, OpenRouter, any server that speaks the OpenAI format, or your own agent over MCP with no key. Pick a default, and another one for any app.
- **Connect my AI:** gives the address and the key. With them an agent can list and open apps, look at an app's screen, tap, type, choose and scroll, and use each app's own tools.
- **Stop:** ends what the agent is doing in every app.

It listens on this computer only. The key is in `~/.config/openair-hub/key`, readable by you alone. Web pages of other sites are refused.

**Your AI keys** are encrypted on this computer (AES-256-GCM). The key that opens them is in the system's own password store: Windows' data protection, the Mac's Keychain, or the Secret Service on Linux (it needs `secret-tool`). A computer without one keeps it in a file that only you can read, and the Hub says so. Apps never get a key: they ask the Hub, and the Hub asks the model. Keys are never in the code, the log or this repo.

An app's own server can use the OpenAI format: `http://127.0.0.1:8770/v1`, the key in `~/.config/openair-hub/ai-key` (it opens the models and nothing else), and the app's short name as `model`.

Settings (environment): `OPENAIR_HOME` (shared folder), `OPENAIR_CONFIG`, `OPENAIR_APPS` (app folders), `OPENAIR_PORT`, `OPENAIR_OPEN` (command that opens a web app).

Tests: `CHROME=<chromium> PW=<folder with playwright-core> npm test`

This is our own code. `vendor/anthropic.mjs` is Anthropic's library for Claude (Apache-2.0, see the license beside it). `apps/pdf` is a copy of TheOpenAir PDF, with its own list of what is in it. The fonts Inter and Space Grotesk are under the SIL Open Font License.

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
