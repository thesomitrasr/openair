# TheOpenAir Code for Android

The same editor in an app of its own, for Android 8 or later. It works without internet.

**It does:** open, write, save and search files, colors for all languages, checks and suggestions for JavaScript, TypeScript, HTML, CSS and JSON, Markdown preview, web extensions from Open VSX, and Ask AI with your own model.

**It doesn't:** a terminal, running or debugging programs, or Git. A phone has no place for those. Use the computer app for them.

## What you can use it for

**It's for** people who want to look at or change code away from their computer.

- **Fix a small thing on the bus:** open the file, change it and save it, also without internet.
- **Write notes and web pages:** Markdown shows as a finished page beside the text.
- **Learn a language:** colors and checks for JavaScript, TypeScript, HTML, CSS and JSON, and your own AI model to explain.
- **Find something in a project:** search in all files at once.

## Pictures

| A new file, on the Android emulator |
|---|
| <img src="docs/new-file.webp" alt="A new file, on the Android emulator" width="200"> |

<img src="../docs/screenshots/code-android.webp" alt="The phone layout: files, code, Ask AI and preview" width="600">

The first picture is from the test app on an Android 15 emulator, not a real phone. The four beside each other show the same layout at phone size in a browser on a computer, where the AI's answer comes from a stand-in model.

## Build it

It needs Google's SDK (platform and build tools 34 or later) and Java 17. No Gradle.

```
node tools/site.mjs <built vscode-web folder> <empty folder>      # after ../build.sh
(cd <empty folder> && zip -qr - .) > site.zip
ANDROID_HOME=<sdk> tools/build.sh site.zip testing
```

This makes `build/TheOpenAir-Code-0.1.0-android-testing-unsigned.apk`. Android installs only signed apps. To sign it with your key, set `OPENAIR_KEYSTORE`, `OPENAIR_KEY_ALIAS` and `OPENAIR_KEY_PASSWORD` first. Never put a key in this repo. `production` in place of `testing` gives the app its final name and id, `com.timidlly.openair.code`.

`site.zip` is the finished editor. It is about 42 MB, so it isn't kept here: the first two lines make it.

## Where files are

- **Projects:** the app's own folder. Android deletes it when the app is removed, so keep copies.
- **Phone:** all folders on the phone, after you allow "All files access" once. The app asks only when you press **This phone**.

Your AI key is kept locked with a key from the phone's own key store. It is sent only to the maker you picked.

## Tested

The first test app was built on December 27, 2026 and tried on an Android 15 emulator: open, make and name files, type, colors and checks for JavaScript, Undo, Save, Find, search in all files, Back, and the last files open again after an update.

At phone size in a browser on a computer, these work too: Markdown preview, Ask AI with a stand-in model, picking a folder with "This phone" with a stand-in for Android's question, and turning the screen.

**Not tried:** a real phone, Ask AI with a real key, web extensions, and Android's own "All files access" screen. It needs an up-to-date Android System WebView. With an old one it says so.
