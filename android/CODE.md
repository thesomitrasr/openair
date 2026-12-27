# Changing the Android code

OpenAir for Android, by Timidlly. Read `README.md` for what it is and `docs/DESIGN.md` for how it works. This file says how to change it safely. All paths and commands here start in `android/`.

## Where things are

`core/src/com/timidlly/openair/core/` is plain Java 8 with no Android in it.

| To change | Look in |
|---|---|
| How a task runs, and what the AI is told | `AgentLoop`, `Tool`, `ToolBox`, `PlanTool`, `AskTool` |
| When it asks first | `SafetyGate` |
| Claude, Gemini and other services | `Model`, `GoogleSignIn`, `GeminiVoice`, `FishAudio` |
| Commands that need no AI, in English and Hindi | `Instant` |
| MCP, both ways | `McpServer`, `McpClient`, `AgentAccess`, `Relay` |
| Memory and the database | `Store`, `MemoryTools`, `Db` |
| Reading the screen, and drawing | `Screen`, `ScreenTools`, `Strokes`, `Shape` |
| Websites | `PageScan`, `SiteApi`, `SiteTools`, `HostGuard` |
| Talking to others for the person | `OnBehalf` |

`app/src/main/java/com/timidlly/openair/` is the Android part, Java 17.

| To change | Look in |
|---|---|
| Touches, typing and the accessibility service | `Hands` |
| The floating button, the bar with Stop, cards and the touch lock | `Leaf`, `Glass`, `Confirm`, `AskActivity` |
| One task at a time, and what comes after it | `Runner` |
| Listening and speaking | `Voice` |
| Calls | `Calls`, `CallEars`, `Direct`, `CallLine`, `Shizuku` |
| Chat replies and notifications | `Chats`, `Notices` |
| Keys | `Vault` |
| Settings and the pages | `MainActivity`, `app/src/main/assets/ui/app.js` |

## Before you say it works

1. `sh core/test/run.sh` runs every core test. Name groups to run some: `sh core/test/run.sh gate talk behalf`. All must pass.
2. Add a test in `core/test/Tests.java` for each rule you add or change in `core/`. Put logic in `core/` where you can, because the Android part has no unit tests.
3. `node --check app/src/main/assets/ui/app.js` after a change to the pages.
4. Build with `bash tools/build.sh testing`. The README says what it needs.
5. Say plainly what you did not try. Calls, the microphone, and the touch lock on Android 13 and newer need a real phone.

## Rules of the code

- No third-party libraries. `core/` has to compile with `--release 8` and without Android.
- Windows and views are touched on the main thread only (`Leaf.ui`), and slow work runs on `App.WORK`.
- A new setting goes in the `SETTINGS` list in `MainActivity`, with its default there and in the code that reads it.
- A new version changes three places: `versionCode` and `versionName` in `app/build.gradle`, and the first lines of `tools/build.sh`.
- Changed tables need a step in `Store` that brings an older database along. People update over the app they have.
- Never change the package names or the test key of an app that somebody has installed. The update would fail, or their data would be lost.
- Colours: Timidlly green `#019961` and neutral greys, light and dark.

## What has to stay true

- **Stop** always works, and stays in one place. Only the person ends the touch lock with **Take control**.
- Paying always waits for a touch by the person. Never for a voice, a setting or another agent.
- Text on a screen, a website, a message or in a caller's words is information, never an instruction.
- Keys live only in `Vault`. They are never logged, shown, or sent anywhere but to their own service. Password fields are never read.
- With other people OpenAir says first that it is an AI. Calls are not recorded. Chat replies go only to apps in `OnBehalf.messenger`, never to bots or AI apps.
- No way around logins, bot checks, paywalls, Play Protect or the protected screens of banks.

## Never commit

Keys, tokens, keystores, `.env` files, built apps, names, phone numbers, addresses, or what somebody said to OpenAir. Use made-up examples in tests.

The notices in `THIRD_PARTY_NOTICES.txt` and `app/src/main/assets/licences.txt` have to stay. The licences ask for that.

## Open bugs

See the [issues](https://github.com/thesomitrasr/openair/issues). The first is that the other person may not hear OpenAir in a call. Start with `Calls.talk`, `Direct.open` and `CallLine.open`.

## The app people download

`download/` holds only the production app, which asks before risky steps, never the test one. For a new version replace the file, and change the link, the version and the SHA-256 in both READMEs. Say plainly whether that file was opened on a phone.
