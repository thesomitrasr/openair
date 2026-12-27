# TheOpenAir Browser for Android: what 0.2 has, and what to check when it is built
Written on 27 December 2026 for GeckoView 162. The code is here. It was checked against GeckoView's published list of functions, but not yet built or run on Android.

| Feature | Where | How | What differs from the desktop |
|---|---|---|---|
| Full menu, tab groups, people | `Menus.java` | People: one `contextId` for each, with their own tabs, history, bookmarks and passwords | One window |
| Tracking switches, and one for all | `Switches.java`, `extension/background.js` | `ContentBlocking`, engine settings on the default branch (never saved), and our own small extension for background reports and other companies' programs | Mozilla's tracker lists instead of EasyList |
| `.onion` and Tor mode | `Tor.java` | The whole engine goes through Orbot's port, after the engine has shown that every setting holds. Normal tabs close meanwhile | A mode, not single tabs. Needs Orbot. Less anonymous than Tor Browser |
| Web3 | `Web3.java`, `App.java` | Every block is checked against its address, then handed to the engine from inside the phone. Each site has its own address, 127.x.y.z, made with a secret of this phone | |
| Passwords and details | `Vault.java`, `Prompts.java` | `Autocomplete.StorageDelegate`, locked with the phone's key store. Filled only when picked | |
| Translate | `Translate.java` | On the phone with the engine's language packs, else with the person's own AI model | |
| Test lab | `extension/lab-back.js`, `Raw.java` | The desktop's own screens and thinking (`src/features/lab-pure.mjs`) | Method and body of a held request can't be changed; Send again can |
| Developer tools | `extension/dev*.js`, `extension/inspect.js` | Console, elements, network, stored data, page source. Full Firefox tools from a computer with a switch in Settings | No debugger, no speed measuring |
| Plugins | `Plugins.java` | Add-ons signed by Mozilla for Android, from addons.mozilla.org | Nothing from the Chrome Web Store |
| Editions | `app/src/personal` | A Gradle flavour | |

**After a change in `extension/` or in the desktop's `ui/` or `lab-pure.mjs`:** `node android/extension/sync.mjs`, and raise the version in `extension/manifest.json`, or phones keep the old one.

## Tested on a computer
- `Web3.java` on a computer with stand-ins: 24 of 24, with changed blocks, wrong and old signatures, and broken data.
- `Raw.java`, the Tor check and the password file: 13 of 13.
- The extension in desktop Firefox 136 with a stand-in for the app: 43 of 43 (switches, web3 kept apart, translate, developer tools, Test lab).

## To check in the emulator, in this order
1. **It starts**, opens a page, and `Menu` opens every entry. The inner part connects: `Menu, Developer tools` shows its Console and writes `document.title`.
2. **A normal tab never looks up an .onion name.** Watch the network (`tcpdump`, port 53 and 443) while typing one, tapping a link to one, and loading a page with an .onion picture. Tor mode has to be offered, and nothing looked up.
3. **Tor mode without Orbot** says so and changes nothing. With a stand-in SOCKS server on port 9050 that says it is Tor: every request goes to it, by name. Stop it: pages stop, and nothing goes around it. No WebRTC, no DNS. Leaving brings the tabs back, and the engine's proxy settings are the usual ones again.
4. **Idle for 10 minutes** with the usual switches, then with all of them on. Write down every address it asks for. With all on it has to be none. What else shows up gets switched off in `Switches.prefs`, or written down in the app under About.
5. **Plugins:** add uBlock Origin from `Menu, Plugins, Get plugins`; its question lists its rights; its popup opens under the page; switch it off and on, remove it.
6. **Web3:** `ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi` or any site, and `vitalik.eth`. It asks once. The bar shows the web3 address, never 127.x.
7. **Test lab** on a site of your own: hold, change, send again. It must not see a site that isn't on its list, nor private tabs.
8. **Passwords:** sign in on a test page, save, reload, pick it. Import and export. **Translate** a page. **People:** add one, sign-ins stay apart. **Tab groups**, PDF, print, text size, rotation with a panel open.

If an engine function or setting is not as expected, prefer the closed way: Tor mode refuses to start when a setting can't be shown to hold.
