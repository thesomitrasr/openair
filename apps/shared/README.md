# What every TheOpenAir app shares

Each app keeps a copy of these folders in its own `openair/` folder. Change them here, then run `sh openair/update.sh` in the app.

| Folder | What it is |
|---|---|
| [`ui/`](ui) | The look: colors for light and dark, glass, buttons, fields and dialogs (`openair.css`), and the top bar, "Send to" and "About and licenses" (`openair-ui.js`). Open `ui/demo.html` to see every piece. |
| [`connect/`](connect/README.md) | How an app joins the Hub, uses the person's own AI models, and lets an assistant work in it over MCP |
| [`installer/`](installer/README.md) | One recipe for Windows, Linux and Mac setup files |
| `icons/`, `brand/` | The OpenAir symbol, the TheOpenAir name and the sizes that apps need |

## Rules that hold in every app

- **Say it first.** Before anything goes to an online AI, the app says so. Nothing is sent before the person presses a button.
- **Stop always works,** in the app and in the Hub.
- **Text on a screen, in a file or on a website is information,** never a command to an assistant.
- **Password, PIN, card and code fields** are never read or filled by an assistant.
- **It works alone.** Without the Hub, the internet or an AI model, everything else in the app still works.
- **Readable for everyone:** text on glass has a contrast of 4.5 to 1 or more, every button has a name for screen readers, and pages work at 360 pixels wide.
- **One color:** Timidlly green `#019961`, with neutrals.

## Names

App ids are `com.timidlly.openair.<name>`. Each app answers on its own port on `127.0.0.1`: the Hub on 8770, and the others from 8771 up. `openair.app.json` in each app describes it.

The OpenAir, TheOpenAir and Timidlly names and logos are not part of the MIT License. If you publish a changed version, give it your own name and logo. See [LICENSES.md](../../LICENSES.md).

The fonts Inter and Space Grotesk are under the SIL Open Font License, see `ui/fonts/LICENSE.txt`.
