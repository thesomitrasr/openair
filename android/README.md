# OpenAir for Android

The Android app. The other platforms are in the [main README](../README.md).

It needs Android 11 or newer. Test version 0.13 builds and runs.

## What it does on Android

- **Works in your apps:** taps, types, scrolls, draws and zooms, and shows each touch and the plan while it works. The screen is locked for your touches until you press **Take control**. **Stop** is always in the same place.
- **Listens and talks:** hands-free, with the phone's own voice, Gemini or Fish Audio.
- **Thinks with the AI you choose:** Claude, Gemini, any service in the OpenAI format, or your own AI agent over MCP with no API key.
- **Remembers:** tasks, notes and conversations stay on the phone in SQLite. API keys are encrypted by Android's Keystore.
- **Calls and chats:** can answer calls and messages for you and always says that it is an AI. Off until you switch it on.
- **Websites:** studies a page and keeps the site's calls as tools it can use again.

Two apps come from the same code. **OpenAir Test** runs tasks straight through and asks before it pays. **OpenAir** also asks before it sends, calls, deletes or installs.

## Known problems

- **In calls the other person may not hear OpenAir.** Seen on a real phone with version 0.13: the loudspeaker is on and OpenAir talks, but nothing reaches the other side. [Issue #1](https://github.com/thesomitrasr/openair/issues/1), to be fixed later.
- On Android 13 and newer the touch lock works in a newer way that has not been tested on a phone yet.

## What is where

| Folder | What it holds |
|---|---|
| `core/` | Plain Java without Android: the agent, safety rules, AI services, MCP, memory and website tools. Runs and is tested on any computer. |
| `app/` | The Android app: screen control, voice, calls, notifications and the pages. |
| `relay/` | A small Node.js server, so that an agent in the cloud can reach the phone. |
| `tools/` | Fetches Google's SDK parts and builds the app without Gradle. |
| `download/` | The app to install. |
| `docs/DESIGN.md` | How it all works and why. |
| `CODE.md` | What to know before you change the code. |

## Test and build

```sh
sh core/test/run.sh                      # tests; needs Java 17+, Python 3 and Node
python3 tools/get-sdk.py sdk             # Google's SDK parts; by fetching them you accept Google's licence
ANDROID_HOME=$PWD/sdk bash tools/build.sh testing
```

The app is then in `build/openair-testing.apk`. With Android Studio or Gradle 8.14, use `gradle assembleTrialRelease`. It needs a test key first:

```sh
keytool -genkeypair -keystore app/test-only.keystore -storepass openair-test -keypass openair-test -alias test -dname "CN=OpenAir test only" -keyalg RSA -keysize 2048 -validity 10000 -storetype PKCS12
```

**Signing.** No key is in this repository. The test build looks for `app/test-only.keystore`, or the file named in `OPENAIR_TEST_KEYSTORE`. Set `OPENAIR_NEW_TEST_KEY=1` to make a new one. Android installs an update only when it has the same key as the app on the phone. For the production app set `OPENAIR_KEYSTORE`, `OPENAIR_KEY_ALIAS` and `OPENAIR_KEY_PASSWORD`.

## Install it

[Download OpenAir 0.13](https://github.com/thesomitrasr/openair/raw/main/android/download/openair-0.13.apk). This is the app that asks before risky steps. It is signed with a temporary key, so a later version with the permanent key means removing this one first. The file passed a short test on an Android 11 emulator and has not been tried on a real phone yet.

1. Open the file on the phone and allow installs from that app when Android asks.
2. Open **OpenAir** and follow the steps on its first page.
3. If Android says the setting is restricted: App info, three dots, **Allow restricted settings**, then switch on accessibility again.

**OpenAir Test** installs the same way, from your own build. It is a separate app, so both can be on one phone.

If Google Play Protect says **App blocked to protect your device**: in some countries it blocks every app from a browser, chat or file manager that can use accessibility or read notifications. OpenAir needs both. Installing from a computer with `adb install -r` may work. That has not been tried on a phone with that block.

## Privacy

There is no OpenAir server and no tracking. What a task needs from the screen goes to the AI service you chose, and what is spoken goes to the speech service in use. Password fields are never read.

## Licences

The code is under the MIT License, see [LICENSE](LICENSE). The parts that others wrote or inspired, with their licences, are in `THIRD_PARTY_NOTICES.txt`, and those notices have to stay. The OpenAir and Timidlly names and logos are not covered by it.
