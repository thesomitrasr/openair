# What this is built on
Read on 26 December 2026.

We looked at the projects on the list first:

| Project | License | Name rules | Why not a full copy |
|---|---|---|---|
| Chromium | BSD 3-clause | "Chromium" and "Chrome" can't be our name | Over 100 GB to build, and a new security release about every two weeks |
| Brave | MPL-2.0 | Brave made a copy called Braver change its name in 2020 | Same size as Chromium, and tied to Brave's servers |
| Ungoogled Chromium | BSD 3-clause | None found | Same size as Chromium |
| Firefox, Zen | MPL-2.0 | A changed copy needs its own name and look, and has to say it isn't linked to Mozilla | Hours to build for each system, for each release |
| Tor Browser, Mullvad Browser | Mostly MPL-2.0 | Their names are trademarks | Safety there comes from everyone looking the same. A changed copy stands out, so it would protect people less |

So the browser is our own code around engines that others keep safe and up to date:

| Part | License | Notes |
|---|---|---|
| Electron 45, with Chromium | MIT, BSD and others | `LICENSE` and `LICENSES.chromium.html` are in every package |
| @ghostery/adblocker, tldts | MPL-2.0, MIT | Not changed by us |
| @anthropic-ai/sdk | Apache-2.0 | |
| EasyList and EasyPrivacy, by the EasyList authors (easylist.to) | GPL-3.0 or CC BY-SA 3.0 | Kept as separate data in `lists/`. Credit has to stay |
| Inter, Space Grotesk | SIL Open Font License | |

The Test lab does the kind of work that Burp Suite and other test tools do. It is our own code, written without looking at theirs, and uses none of their names or pictures. The IPFS, ENS and Tor parts are also our own code: Tor itself isn't inside, the browser uses the one on the person's computer.

Our own code is under the MIT License. MPL asks for changes to MPL files to be shared, and we made none.

## Android

| What | License | |
|---|---|---|
| [GeckoView](https://github.com/mozilla-firefox/firefox) 162 by Mozilla, unchanged | MPL-2.0 | Fetched at build time from maven.mozilla.org. We don't use the names or logos Firefox or Mozilla for our app. |
| AndroidX libraries that GeckoView needs | Apache-2.0 | |
