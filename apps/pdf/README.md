# TheOpenAir PDF
by Timidlly

Open, change, fill in and sign PDFs on your own device, also without internet. No file leaves the device, unless you use Ask AI with an online model. It tells you first.

![TheOpenAir PDF](docs/screenshots/computer.webp)

## What you can use it for

**It's for** anyone who gets forms, contracts and scans.

- **Sign a contract:** draw, type or photograph your signature and put it in its place.
- **Fill in a form:** type into the boxes and save it.
- **Get others to sign:** mark where each person signs. The app leads them to their boxes.
- **Hide private details:** black out a number and the words are really removed, not only covered.
- **Put papers together:** join files, sort the pages and turn photos into one PDF.

## Pictures

| The first screen | Making a signature, in a window the size of a phone |
|---|---|
| <img src="docs/screenshots/pdf-start.webp" alt="The first screen" width="400"> | <img src="docs/screenshots/sign.webp" alt="Making a signature, in a window the size of a phone" width="200"> |

Taken from the app itself on Linux, with made-up names and data. The agreement is the app's own sample.

## Try it on Windows

There is no setup file to download yet, so it starts from its code:

1. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
2. Open the folder `apps`, then `pdf`, and double-click **start-windows.bat**. The first start downloads about 150 MB from Electron's own page. After that it works without internet.

**If you make the setup file yourself** (`npm run windows`, see below):

To open every PDF with it: right-click a PDF, then **Open with**, **Choose another app**, **TheOpenAir PDF**, **Always**.

To remove it: **Settings**, **Apps**, **TheOpenAir PDF**, **Uninstall**.

Tested so far: the setup file puts the app, its shortcuts and its link to PDF files in place in Wine, a stand-in for Windows, and takes them away again. The same app passes every test on Linux. Nobody has run it on a real Windows computer yet.

## Install it on Linux

- **Ubuntu, Debian, Mint:** `npm run linux` makes a `.deb` file, then `sudo apt install ./TheOpenAir-PDF-0.3.0-amd64.deb`.
- **Others:** `npm run linux` also makes an `.AppImage` file. Allow it to run as a program, and open it.

## Make it for Mac

The project is ready, but a Mac app can only be put together on a Mac:

1. On a Mac with Node 22: `npm ci`, then `npm run mac`. The two `.dmg` files (Apple chip and Intel) appear in `release/`.
2. Without an Apple Developer ID (US$99 a year), a Mac warns that it can't check the app. With one, take the lines marked in `electron-builder.config.mjs` out and sign it.

## What it does

- **Edit:** write, change words, highlight, draw, tick, white out, black out (the words are really removed), pictures, dates.
- **Forms:** fill in PDF forms.
- **Pages:** join files, sort, turn, copy, delete, save a part, pictures to PDF and PDF to pictures, page numbers, words across the page, smaller files, passwords.
- **Sign:** draw, type or photograph a signature. Put boxes for other people, send them the file yourself, and the app leads each one to their boxes. The last page says who signed and when.
- **Seal:** a standard digital signature that shows if the file changes later. "Check a seal" reads the ones made by other apps too.
- **Ask AI:** explains, sums up or translates a PDF, and answers questions about it, with your own AI model.
- **Assistant:** 24 tools and full screen control through TheOpenAir Hub. An assistant can prepare everything, but it can't sign or seal: those steps need a person's own touch.

## Add your AI model

You add it once in [TheOpenAir Hub](../hub), and every TheOpenAir app on that computer can use it.

1. Start the Hub and press **AI models**. Add one that runs on your computer (Ollama, LM Studio), or Claude, Gemini, OpenAI or another with your own key. The Hub keeps the key locked, and this app never sees it.
2. In TheOpenAir PDF open a file, then **More**, **Ask AI**.

With an online model the button says where the words go, and nothing is sent before you press it. Words you blacked out are never sent. Without a model everything else works. Pages that are only pictures can't be read by AI yet.

## Run it in a browser or in the Hub

The finished page is in `dist/`. Put this folder in the Hub's `apps` folder, or serve `dist/` with any web server over https or on localhost.

To build it again: Node 22, then `npm ci` and `npm run build`. The name is in one place, `src/name.js`.

Installers: `npm run windows`, `npm run linux`, `npm run mac`. The Windows one is made on Linux with `nsis`, from the family's recipe in `openair/installer`. `npm run desktop` opens the app without installing it.

## Tests

`npm test` works through the whole app in a real browser and through the real Hub (set `HUB=` to the folder with `hub.mjs`). `APP=<installed program> node test/desktop.mjs` tests the installed app in its own window, and `APP=<installed program> node test/ai.mjs desk` its AI part with a pretend model.

## Where things are

| Folder | What |
|---|---|
| `src/core/` | Making PDFs, signatures and seals. Works without a screen. |
| `src/app/` | The screens, and what the assistant can do (`assistant.js`). |
| `desktop/` | The window for Windows, Linux and Mac. The same files work for any app of the family. |
| `brand/` | The original OpenAir icon, unchanged, in every size. |
| `src/tools.js` | The assistant's tools. The build writes them into `openair.app.json`. |
| `openair/` | Copy of [`apps/shared`](../shared). Update it with `openair/update.sh`. |

## Good to know

- "Change words" puts new words over the old ones. The old ones stay inside the file until you save with "Remove the old words for good".
- A seal shows whether a file changed. The certificate is made on the device from the name the person typed, so it does not prove who they are, and other readers show the signer as "unknown".
- Signing boxes only guide people who open the file in this app. Other PDF apps show the pages without the boxes.
- Letters outside the PDF's own fonts, such as Hindi, are drawn as sharp pictures, so they can't be searched.

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
