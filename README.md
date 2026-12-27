<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/openair-logo-dark.svg">
    <img src="docs/brand/openair-logo-light.svg" alt="OpenAir, AI voice assistant and phone agent for Android, by Timidlly" width="380">
  </picture>
</p>

<p align="center">
  <b>Timidlly</b>: <a href="https://x.com/timidlly">X (Twitter)</a> · <a href="https://www.linkedin.com/company/timidlly/">LinkedIn</a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <b>SomitraSR</b>: <a href="https://x.com/TheSomitraSR">X (Twitter)</a> · <a href="https://www.linkedin.com/in/thesomitrasr">LinkedIn</a>
</p>

<p align="center">
  <a href="https://github.com/thesomitrasr/openair/raw/main/docs/video/openair-overview.mp4"><img src="docs/video/openair-overview.gif" alt="OpenAir on an Android phone: it hears a task, plans it, asks before it sends a message, and can be stopped" width="760"></a>
</p>

<p align="center">
  <b><a href="https://github.com/thesomitrasr/openair/raw/main/docs/video/openair-overview.mp4">Get the full video with sound</a></b> (91 seconds, 8 MB, MP4). It downloads, then you can play it. The phone screens in it are drawn, not recorded.
</p>

<p align="center">
  <a href="#use-cases">Use cases</a> · <a href="#theopenair-every-app">All the apps</a> · <a href="#download">Download</a> · <a href="#use-the-source-code-step-by-step">Use the source code</a> · <a href="#similar-products-and-alternatives">Alternatives</a> · <a href="#what-comes-next">What comes next</a>
</p>

# OpenAir by Timidlly: AI voice assistant and phone agent for Android, Windows, Linux and Mac

OpenAir is an **AI agent that uses your phone and computer for you**. Tell it what you want, and it looks at the screen, plans the steps and does them: taps, clicks, typing and scrolling. It floats over your apps, shows what it is doing, and **Stop** is always there.

Looking for an **OpenAI Skydive alternative**? OpenAir is a Skydive alternative that also works on Android phones, with the AI you choose.

It thinks with the AI you choose: Claude, Gemini, any service in the OpenAI format, or your own AI agent over MCP (Model Context Protocol) with no API key.

**This is the community version.** It is free to use, change and share under the [MIT License](LICENSES.md).

This repository also has **[TheOpenAir](#theopenair-every-app)**: 18 apps that the assistant can work in, such as a browser, an office suite and a video editor.

## The idea

Phones and computers are full of apps, and each one makes you learn its buttons. OpenAir turns that around: you say what you want, and it finds the buttons.

- **It works where you are.** It floats over your apps and reads the screen that is open, so "send hi" with a chat open means that chat.
- **It works in apps that offer no connection to AI,** because it uses the screen the way a person does.
- **You choose the brain.** Use your own key for Claude, Gemini or another service, or let an AI agent that you already have do the thinking over MCP.
- **You can watch it and stop it.** The plan and every touch are shown, and **Stop** is always in the same place.
- **It remembers on your device.** Tasks, notes and conversations are kept there, not on a server of ours.

## Use cases

| Use case | For example |
|---|---|
| **Hands are busy** | "Reply to Mom that I'm leaving now", while cooking or walking |
| **Long, dull steps** | Going through an app's settings, filling in a form, copying details from one app to another |
| **Finding things** | "Look in my mail for the train ticket and tell me the time" |
| **Hard to see or tap small buttons** | Speaking a task from start to end, with the answer read aloud |
| **Hindi and English, mixed** | Speaking the way you talk at home |
| **Messages while you're away** | Answering chats for you, always saying that it is an AI. Off until you switch it on. |
| **AI agents and developers** | Giving an agent such as Claude Code a real phone to work on, over MCP |

These are what it is made for. It is an early version, it can make mistakes, and not every one has been tried in every app. Calls have a known problem, see below.

## Supported platforms

This is the real state of each one, as of December 23, 2026.

| Platform | Folder | State |
|---|---|---|
| **Android** 11 or newer | [`android/`](android) | Version 0.13, an early version. The test app runs on a phone. [Download](#download). |
| **Linux** | [`desktop/`](desktop) | Runs from source. Tested with a scripted demo, not on real apps yet. |
| **Windows** | [`desktop/`](desktop) | Written, not built yet. |
| **Mac** | [`desktop/`](desktop) | Written, not built yet. Needs macOS 14 or newer. |

## Download

**[Download OpenAir for Android 0.13](https://github.com/thesomitrasr/openair/raw/main/android/download/openair-0.13.apk)** (Android 11 or newer). [How to install it](android/README.md#install-it).

- It asks before it sends, calls, deletes, installs or pays.
- It is an early version. This file passed a short test on an Android 11 emulator, where it asked before sending and stopped when told to. **It has not been tried on a real phone yet,** but the test app from the same code has.
- It is signed with a temporary key. When a version with the permanent key comes, you have to remove this one first, and its data goes with it.
- To check the file, its SHA-256 is `31132e61c123c4fc7f1875d15302491bc078bf50f97c8f94748e942a1c8ae844`.

Windows, Linux and Mac have nothing to download yet. You can run the Linux one [from source](desktop/README.md).

## TheOpenAir: every app

Beside the assistant there is a family of apps. Each works on its own, keeps your files on your device, and can be used by the assistant when you let it. You add your AI model once, in the Hub.

These are early versions, made and tested on Linux. **None has been tried on a real Windows computer yet,** and there are no setup files to download: each app starts from its code, with the steps on its page. On Windows, [get everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), open the folder `apps` and double-click **start-windows.bat** to pick an app.

| <img src="apps/hub/docs/screenshots/computer.webp" alt="TheOpenAir Hub with all apps" width="270"> | <img src="apps/browser/docs/screenshots/computer.webp" alt="TheOpenAir Browser with Ask AI" width="270"> | <img src="apps/office/docs/spreadsheet.png" alt="A spreadsheet in TheOpenAir Office" width="270"> |
|---|---|---|
| **Hub** | **Browser** | **Office** |
| <img src="apps/draw/docs/screenshots/computer.webp" alt="A poster in TheOpenAir Draw" width="270"> | <img src="apps/video/docs/screenshots/computer.webp" alt="A film in TheOpenAir Video" width="270"> | <img src="apps/meet/docs/screenshots/computer.webp" alt="A meeting with captions in TheOpenAir Meet, with drawn people" width="270"> |
| **Draw** | **Video** | **Meet** |

| App | What it does | For example | Not tried yet |
|---|---|---|---|
| **[Hub](apps/hub)** | All your apps, files and AI models in one place | Add your AI key once and use it in every app | |
| **[Browser](apps/browser)** | The web without being followed, with Ask AI, web3, .onion sites and a test lab for your own websites | Ask what a long page says | The real Tor and web3 networks. [Android](apps/browser/android): version 0.2 isn't built yet |
| **[Office](apps/office)** | Documents, spreadsheets and slides. Opens and saves Word, Excel and PowerPoint files | Fill in a GST invoice and save it as PDF | Microsoft Office itself |
| **[Accounts](apps/accounts)** | Invoices with GST, stock and full accounts | See which customer is late, and by how much | Real books: let an accountant check it first |
| **[PDF](apps/pdf)** | Open, change, fill in and sign PDFs | Sign a contract on your own device | |
| **[Code](apps/code)** | A code editor with your own AI model | Ask what a file does | [Android](apps/code/android): a real phone |
| **[Photo](apps/photo)** | Makes your photos better | Hide a number before you share a picture | |
| **[Draw](apps/draw)** | Logos, posters and pictures | Describe a poster and change every layer | |
| **[Design](apps/design)** | Screens for apps, websites and posts | Try your app idea before it is built | |
| **[Motion](apps/motion)** | Moving titles, posts and stories | Let your logo spring in | |
| **[3D](apps/3d)** | 3D scenes and words, for pictures and 3D printing | Print your shop's name | |
| **[Video](apps/video)** | Cut and join videos, add words and music | Make a reel from holiday clips | |
| **[Player](apps/player)** | Plays your videos and music | Translate the subtitles of a film | |
| **[Meet](apps/meet)** | Video meetings with captions and translation | One speaks Hindi, another reads English | Captions with a real service. Calls over the internet need a Linux server |
| **[Voice](apps/voice)** | Says your text in your own voice | Speak over a video without recording each line | The real voice engine |
| **[Social](apps/social)** | Write a post once, share it everywhere | Plan a week of posts on Sunday | |
| **[Server](apps/server)** | Puts your websites and apps online | Host a client's site with https | Its first start in Docker Desktop |
| **[OS](apps/os)** | Builds a computer that starts straight into TheOpenAir | Try it in a virtual machine | VirtualBox, a real computer |

What the apps share is in [`apps/shared`](apps/shared).

## Read more

- **Android:** [what it does and how to install it](android/README.md), and [how it works](android/docs/DESIGN.md)
- **Windows, Linux and Mac:** [what works on each](desktop/README.md), and [the guide](desktop/docs/GUIDE.md)
- **TheOpenAir apps:** each app's own page, from [the list](#theopenair-every-app)

## Use the source code, step by step

**1. Get the code**

```sh
git clone https://github.com/thesomitrasr/openair.git
cd openair
```

**2. Pick the app you want**

<details open>
<summary><b>Android</b></summary>

You need Linux (or WSL on Windows), Java 17 or newer, Python 3 and Node. On a Mac, open the `android` folder in Android Studio instead.

```sh
cd android
sh core/test/run.sh                 # 1. run the tests
python3 tools/get-sdk.py sdk        # 2. get Google's build tools (this accepts Google's SDK licence)
OPENAIR_NEW_TEST_KEY=1 ANDROID_HOME=$PWD/sdk bash tools/build.sh testing    # 3. build the app
sdk/platform-tools/adb install -r build/openair-testing.apk                 # 4. install it on a phone connected by USB
```

`OPENAIR_NEW_TEST_KEY=1` makes your own signing key, and you need it only for the first build. Keep the key file it makes, `app/test-only.keystore`, and never commit it. If the phone already has an OpenAir Test signed with another key, remove that one first.

Step 4 needs USB debugging on the phone. You can also copy the APK to the phone and open it there.

Then on the phone:

1. Open **OpenAir Test** and switch on **Let OpenAir use the phone**.
2. Choose the AI and paste your own key for it, or connect your own AI agent under **Agents**.
3. Touch the green button and say what you want.

The test app does risky steps without asking and asks only before it pays. More: [android/README.md](android/README.md).

</details>

<details>
<summary><b>Linux</b></summary>

You need Rust 1.95 or newer and Python 3.11 or newer. With X11 you also need `libxkbcommon-x11`.

```sh
cd desktop
python3 -m venv .venv && .venv/bin/pip install -e .
OPENAIR_PYTHON=$PWD/.venv/bin/python cargo run -p openair-desktop --manifest-path clients/Cargo.toml -- --demo
```

`--demo` plays a scripted task and touches nothing on your computer. Leave it out for the real thing, then add your key in **Settings** or pick **My AI agent**.

</details>

<details>
<summary><b>Windows and Mac</b></summary>

The code is written and has not been built yet, so expect errors to fix on the first try.

- **Mac:** `make app` in `desktop/`, on macOS 14 or newer with the Command Line Tools.
- **Windows:** `clients/windows/packaging/build-msi.ps1` in `desktop/`.

More: [desktop/README.md](desktop/README.md).

</details>

**3. Change it**

- The Android app's thinking, safety rules and memory are in `android/core/`, and its screens, voice and touches are in `android/app/`.
- The computer app's brain is in `desktop/src/openair/`, and its windows are in `desktop/clients/` and `desktop/app/`.
- TheOpenAir apps are in `apps/`, one folder each.
- [CONTRIBUTING.md](CONTRIBUTING.md) has the rules and the way to each part.
- Run the tests before you share a change. The licence of each part is [below](#licences).

## Known problems

- **Android:** in calls the other person may not hear OpenAir. [Issue #1](https://github.com/thesomitrasr/openair/issues/1), to be fixed later.
- **Desktop:** no installer exists yet, and the Mac and Windows code has not been compiled yet.

## Similar products and alternatives

What is written here comes from each project's own page, read on December 23, 2026. They change quickly, so check their pages too.

| Name | What it is | How OpenAir differs |
|---|---|---|
| [Skydive](https://learn.chatgpt.com/docs/features/skydive) (OpenAI) | Controls a Mac or Windows computer by voice or text, and acts while you are still talking. For ChatGPT Pro, and Business with a Premium seat. | Is made for Android and Linux too, you choose the AI, and it needs no ChatGPT plan |
| [Gemini screen automation](https://support.google.com/pixelphone/answer/16940971) (Google) | A beta in the Gemini app that does tasks in selected apps, on selected Pixel, Samsung and Motorola phones and in five countries | Runs on Android 11 or newer, has no fixed list of apps, and you choose the AI |
| [Panda](https://github.com/Ayush0Chaudhary/blurr) | An Android agent that sees the screen, taps, swipes and types. Free for personal use, with a separate licence for business. | Also works with no API key, through your own agent over MCP |
| [Mobilerun](https://github.com/droidrun/mobilerun) (formerly Droidrun) | An open source framework to control Android phones and iPhones with code or AI agents, from a computer or in its cloud | An app on the phone itself, for people who don't write code |
| [mobile-use](https://github.com/minitap-ai/mobile-use) (Minitap) | An open source agent that runs on a computer and controls Android phones and iOS simulators | Needs no computer |
| [Open-AutoGLM](https://github.com/zai-org/Open-AutoGLM) (Z.ai) | An open source phone agent with its own model. It runs on a computer and controls the phone through a cable or Wi-Fi. | Needs no computer, and you choose the AI |
| [Call Screen](https://support.google.com/phoneapp/answer/9118387) (Google) | Answers a call on Pixel phones and asks who is calling and why | Is meant to hold the whole talk for you. This does not work well yet, see the known problems. |
| [Claude computer use](https://support.claude.com/en/articles/14128542-let-claude-use-your-computer) (Anthropic) | Lets Claude click, type and open apps on Mac and Windows, and asks before each app | Covers Android and Linux too, and other AI services |
| [Freefall](https://github.com/walidboulanouar/freefall) | An open source voice and screen agent for Mac, with Windows and Linux in preview | OpenAir's desktop app is built on it, and OpenAir adds Android |

Several of these are further along than OpenAir. Their names belong to their owners, and none of them is connected to OpenAir.

## What comes next

These are plans, with no dates promised.

1. **Calls that the other person can hear.** [Issue #1](https://github.com/thesomitrasr/openair/issues/1) comes first.
2. **Windows, Linux and Mac apps that you can install,** tested on real apps.
3. **A permanent signing key,** so that later Android versions install over each other for good.
4. **Trying it on more phones,** above all Android 13 and newer, where the touch lock works in a new way.
5. **Video calls:** OpenAir's own face, with a mouth that follows its voice, in more calling apps.
6. **Phone and computer together:** start a task on one and finish it on the other.
7. **More languages** beside English and Hindi.

## Questions

**What is OpenAir?** An AI voice assistant that controls apps for you. You speak or type a task, and it reads the screen, plans, taps, types and scrolls until it is done.

**Can an AI agent control my Android phone?** Yes. OpenAir uses Android's accessibility service, which you switch on yourself, so it works without root and without a computer.

**Is OpenAir a Skydive alternative?** Yes. Like OpenAI Skydive, you talk and it does the clicking. As a Skydive alternative it is made for Android and Linux too, needs no ChatGPT plan, and lets you bring the AI you like. It is a younger project, and its Windows and Mac apps are not built yet. See [the comparison](#similar-products-and-alternatives).

**Is it an alternative to Gemini screen automation?** Yes. It runs on Android 11 or newer and has no fixed list of apps.

**Which AI models work with it?** Claude, Gemini, and any service in the OpenAI format, with your own key.

**Can Claude Code or another agent use my phone?** Yes, over MCP. OpenAir gives the agent tools to see the screen and act on it, with a key for each agent.

**Does it understand Hindi?** Yes. You can speak Hindi and English, also mixed.

**Is it safe?** The app to download asks before it sends, calls, deletes, installs or pays, and **Stop** is always on the screen while it works. It can still make mistakes, so watch what it does.

## Before you use it

OpenAir can see your screen and act in your apps. The **test** versions do risky steps without asking and ask only before they pay. The **production** versions also ask before they send, call, delete or install, and the download above is one of these.

What a task needs from the screen goes to the AI service you chose. There is no OpenAir server and no tracking. Password fields are left out.

There are no keys in this repository. Never commit one.

## Licences

- **Our own code is under the [MIT License](LICENSE):** use it, change it and share it. That covers `android/` and most of `apps/`.
- `desktop/` is under the MIT License, see [desktop/LICENSE](desktop/LICENSE). It is built on [Freefall](https://github.com/walidboulanouar/freefall), and that notice has to stay.
- The parts of `android/` that others wrote or inspired are in [android/THIRD_PARTY_NOTICES.txt](android/THIRD_PARTY_NOTICES.txt), and those notices have to stay.
- Apps built on other projects keep the licence of that project. [LICENSES.md](LICENSES.md) lists every folder.
- The OpenAir, TheOpenAir and Timidlly names and logos are not covered by any of these.
