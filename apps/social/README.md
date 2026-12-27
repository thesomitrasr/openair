# TheOpenAir Social
by Timidlly

Write a post once. Share it to all your social accounts, now or at a time you pick.

![TheOpenAir Social](docs/screenshots/computer.webp)

## What you can use it for

**It's for** shops, makers and small teams that post on several networks.

- **Post an offer everywhere:** write it once and see how it looks on each network before it goes.
- **Plan the week on Sunday:** put each post on the calendar and it goes out by itself while the app runs.
- **Say it differently on each network:** short for Bluesky, longer for Facebook.
- **Get unstuck:** your own AI model writes a post from your idea, or puts it in Hindi or English.

## Pictures

| The calendar | Help from AI, at phone size | Your accounts, at phone size |
|---|---|---|
| <img src="docs/screenshots/calendar.webp" alt="The calendar" width="400"> | <img src="docs/screenshots/ai.webp" alt="Help from AI, at phone size" width="200"> | <img src="docs/screenshots/phone.webp" alt="Your accounts, at phone size" width="200"> |

Taken from the app itself on Linux, with made-up names and data. Nothing was sent to a real network, and the AI's text comes from a stand-in model.

## Try it on Windows

There is no setup file to download yet, so it starts from its code:

1. Install Node.js (22.13 or later) from nodejs.org.
2. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
3. Open the folder `apps`, then `social`, and double-click **start.bat**. On a Mac or Linux, run `sh start.sh`.

Tested on Linux, and its engine in Wine, a stand-in for Windows. Nobody has run it on a real Windows computer yet.

## What it does

| Sent by the app, by itself | Made ready by the app, shared by you with one tap |
|---|---|
| Bluesky, Mastodon, Telegram channel, Discord channel, Facebook Page | Instagram, WhatsApp, X, LinkedIn, Threads, YouTube post |

- **Write:** one text for all, or a different one for each network. It shows how the post will look and says what doesn't fit before you send.
- **Pictures:** made small enough for every network. The place where a photo was taken is left out.
- **Calendar:** posts go out at their time while the app is running. If the app was off for more than an hour past that time, nothing is sent late: the post is marked "Missed" and waits for you.
- **Never twice:** if the connection breaks while sending and the post may have arrived, the app says so and waits for you.
- **AI help:** with your own AI model it writes a post from an idea, shortens it, fixes mistakes or translates it. You add the model once in TheOpenAir Hub: Claude, Gemini, OpenAI, one on your own computer, and others. The screen says when what you write leaves your device, and nothing is used until you press "Use this". Without a model everything else works.
- **Assistant:** TheOpenAir, or any AI agent with your key, can write drafts, plan and send posts, over MCP at `http://127.0.0.1:8781/mcp`. The key is under Accounts, "Connect my assistant", and in `~/.openair-social/assistant.key`.

## On your own server, to use it from your phone

1. Open it on the server's own screen or through an SSH tunnel (`ssh -L 8781:127.0.0.1:8781 you@server`) and set a password under Accounts.
2. Put a web server with https in front that passes everything on to `127.0.0.1:8781` and keeps the host name.
3. Start it with `OPENAIR_SOCIAL_SITE=https://social.example.com node server.mjs`.

Without a password it answers this computer only.

Settings (environment): `PORT`, `HOST`, `OPENAIR_SOCIAL_DATA` (folder, `~/.openair-social` if left out), `OPENAIR_SOCIAL_SITE`.

Your accounts' keys are encrypted in the data folder with `secret.key` beside them. Back up the whole folder, and share it with nobody.

`npm test` checks everything against stand-ins for the networks. Nothing real is sent.

The name is in `name.mjs`, in `public/index.html`, `public/app.webmanifest` and `openair.app.json`.

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
