# TheOpenAir Browser
by Timidlly

A web browser that doesn't let anyone follow you until you allow it. It opens normal sites, web3 sites and .onion sites, and has AI and a security test lab built in.

![TheOpenAir Browser](docs/screenshots/computer.webp)

## What you can use it for

**It's for** people who don't want to be followed on the web, and people who build or test websites.

- **Read without being followed:** trackers and ads are stopped, and 11 switches let you decide the rest.
- **Ask about a page:** "What is this page about?", or have it translated, with your own AI model.
- **Open web3 and .onion sites:** `ipfs://`, `.eth` and .onion addresses open like any other. .onion needs Tor running on your computer.
- **Check your own website:** the Test lab shows weak settings and lets you change and resend requests. Only for sites that are yours or that you may test.
- **Keep work and home apart:** separate people, tab groups and private windows.

## Pictures

| The menu: everything in one place | The Test lab finds weak spots in a practice shop |
|---|---|
| <img src="docs/screenshots/menu.webp" alt="The menu: everything in one place" width="400"> | <img src="docs/screenshots/test-lab.webp" alt="The Test lab finds weak spots in a practice shop" width="400"> |

Taken from the app itself on Linux, with practice websites. The AI's answer comes from a stand-in model.

## Try it on Windows
There is no setup file to download yet, so it starts from its code:

1. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
2. Open the folder `apps`, then `browser`, and double-click **start-windows.bat**. The first time it may download about 150 MB.

Windows may say "Windows protected your PC", because the file isn't signed: choose **More info**, then **Run anyway**. It has been tested on Linux only, not on a real Windows computer yet.

**Linux:** install [Node.js](https://nodejs.org), then type `npm install` and `npm start` in the folder.
**Mac:** on a Mac, run the steps under "Build it" and then `npm run mac`. No Mac version has been built yet.
**Android:** the code is in [android/](android/README.md). A first, simpler version ran on an emulator. Version 0.2 is written and not built yet.

## What it does
- **One menu for everything:** windows, private windows, people, passwords and autofill, history, downloads, bookmarks, tab groups, extensions, delete browsing data, zoom, print, translate, find, save, developer tools, task list, settings and help.
- **11 tracking switches** and one that turns off all of them: trackers and ads, background reports, other companies' cookies, tags on links, the page you came from, device fingerprint, your network address in calls, the signal not to track, other companies' programs, site data after the last tab, and the browser's own list updates. The shield also lists what the browser itself sent.
- **Web3:** `ipfs://`, `ipns://` and names ending in `.eth`. Every file is checked against its address. It uses IPFS on your computer if it runs there, and otherwise asks before it uses a public service. No crypto wallet.
- **.onion:** opens in a Tor tab, using the Tor that runs on your computer. Install [Tor Browser](https://www.torproject.org), open it, connect, and leave it open. Any other site can be opened through Tor too.
- **Test lab** (Menu, More tools): see, stop, change and resend requests, try many values, decode, compare, and find weak settings. Only for sites that are yours or that you may test: it is off at first and works only on the sites you put on its list.
- **Ask AI:** ask about the page, tell it what to do there, or translate it. Use a model on your own computer, or Claude, Gemini, OpenAI or OpenRouter with your key. An online AI sees a page only after you say yes. It always asks before a button that may cost money, and never types passwords.
- **Your own AI agent** (OpenAir, or any other that speaks MCP) can use it like a phone. **Stop** and **Take control** always work. The address is `http://127.0.0.1:8785/mcp` and the key is in `~/.config/theopenair-browser/key`. It never sees private windows.
- Asks before a site gets your location, camera, microphone or notifications. Downloads go to the `TheOpenAir` folder that all the apps share.

## What it can't do
- **Be as anonymous as Tor Browser.** A Tor tab hides your internet address, but this browser looks different from Tor Browser, so a site can tell you apart. If being found out would put you in danger, use Tor Browser.
- Hide your internet address in normal tabs, or what you do on a site you're signed in to. Only part of fingerprinting is stopped. The full list is in the app: Menu, Help.
- Prove that an `.eth` name is right: for that it trusts the name service you picked in Settings.
- Install from the Chrome Web Store. Extensions come from a folder on your computer, and not all of them work.
- Warn you about dangerous sites, or play films that need Widevine, such as Netflix.
- Update itself. **A browser needs each security update of Chromium**, so before other people use it, it needs an updater and a new build for every Electron security release.

## Features
Each feature is one file in `src/features/`, and `editions/personal.json` lists the ones in this version. See [editions/](editions/README.md).

## Build it
Node 22 or later.
```
npm install
npm test          # 33 checks in the real browser. On Linux without a screen: xvfb-run npm test
npm start
npm run windows   # or linux, mac
```

| Where | What |
|---|---|
| `src/main.mjs` | Windows, tabs, people, permissions, downloads, the door for your AI agent |
| `src/shield.mjs` | Tracking protection |
| `src/features/` | One file for each feature: privacy, vault (passwords), groups, translate, extensions, web3, onion, lab |
| `src/ai.mjs` | The AI panel |
| `ui/` | The browser's own screens |
| `shared/` | TheOpenAir UI and control, from [`apps/shared`](../shared) |

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
