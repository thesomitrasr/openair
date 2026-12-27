# TheOpenAir Browser for Android

The same browser for phones and tablets with Android 9 or later. Its engine is Mozilla's GeckoView, the one in Firefox, taken unchanged. The desktop version is in the folder above.

**State:** 0.1 is built and was tried on an emulator (Android 11). 0.2, with everything below, is written and its parts are tested on a computer, but it isn't built yet. [What it has and what to check](CHECKS.md). Neither was tried on a real phone.

## What you can use it for

**It's for** people who don't want to be followed on their phone.

- **Read the news without being followed:** trackers are stopped, and the number beside the address shows how many.
- **Ask about a page:** your own AI model answers, after you say yes for that site.
- **Open web3 and .onion sites:** `ipfs://` and `.eth` on the phone itself, and .onion with the Orbot app.
- **Check your own website from your phone:** developer tools and the Test lab, only for sites you list as yours or allowed.
- **Share a phone:** separate people, private tabs and locked passwords.


## What it does
- Stops known trackers, their cookies, link tags, many fingerprinting scripts and coin miners on every page. Other companies' cookies are kept apart for each site. The number beside the address shows how many were stopped, and a tap allows tracking for that site only.
- Opens pages encrypted, and asks before one that isn't. Sites are told not to sell or share your data.
- Asks before a site gets your location, camera, microphone or home network. Notifications and sound that starts by itself are off.
- **Ask AI** about the open page, with your own key for Claude, Gemini, OpenAI or OpenRouter, or your own server. A page goes to an online AI only after you say yes for that site. The key is encrypted with the phone's own key store.
- **Tracking switches:** 11, one for each way a site or the browser itself could follow you, and one that turns on all.
- **Tor mode** for `.onion` sites, with the Orbot app. **Web3:** `ipfs://`, `ipns://` and `.eth`, each part checked on the phone.
- **Plugins:** Firefox add-ons for Android. **Developer tools:** console, elements, network, stored data, page source. **Test lab:** see, stop, change and resend requests, only for sites you list as yours or allowed.
- **Passwords and details**, encrypted, filled only when you pick them. **Translate** on the phone or with your AI model.
- Tabs, tab groups, private tabs, people, bookmarks, history, downloads, find on page, computer sites, print, PDF, text size.

## What it can't do
- Let its own AI press things on a page: it only answers. The OpenAir assistant can use this browser like any other app on the phone.
- Run extensions from the Chrome Web Store, or debug a page step by step. For that, connect Firefox on a computer (**Settings, Developer tools from a computer**).
- Hide your internet address outside Tor mode, stop all ads, or warn about dangerous sites. The app says so under **What we can and can't stop**.
- Update itself. A browser needs each security update of GeckoView, about every four weeks.

## Build it
Android SDK 37.2 (GeckoView 162 asks for it), Java 17 or later, Gradle 9.5 or later:

```
gradle :app:assemblePersonalDebug        # app/build/outputs/apk/personal/debug, one file for each kind of processor. Most phones: arm64-v8a
gradle :app:assemblePersonalDebug -Pgecko=162.0.20261215120000        # a fixed engine version
```

| File | What it does |
|---|---|
| `App.java` | The engine, web3's way to the internet |
| `MainActivity.java`, `Menus.java` | The screen, tabs and panel; the menu and all that opens from it |
| `Switches.java`, `Tor.java`, `Web3.java` | Tracking switches, Tor mode, web3 |
| `Vault.java`, `Keys.java`, `Prompts.java` | Passwords, encryption, questions from pages |
| `Plugins.java`, `Translate.java`, `Downloads.java` | Plugins, translation, files |
| `Bridge.java`, `Raw.java`, `extension/` | The part inside the engine: developer tools, Test lab, switches in pages |
| `Ask.java`, `Model.java` | The AI panel, the call to the model |
| `Look.java`, `Links.java`, `Tab.java` | The look, addresses, one page |
| `app/src/personal/` | What makes this the personal edition |

GeckoView is under the MPL-2.0. Its source is at https://github.com/mozilla-firefox/firefox. This app is not made or endorsed by Mozilla.
