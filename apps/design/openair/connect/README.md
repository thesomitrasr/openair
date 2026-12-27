# Connecting an app to TheOpenAir

```
TheOpenAir assistant, or any AI agent
        | MCP, with a key
   TheOpenAir Hub (127.0.0.1:8770) ---- shared folder: ~/TheOpenAir
        |            |            |
   web app page   app's own MCP   desktop app started by the Hub
```

Each app folder has an `openair.app.json` (see `openair.app.example.json`). One of these says how it opens:

| Field | Meaning |
|---|---|
| `web` | A folder of finished web files. The Hub serves it on `port`. |
| `url` | The app has its own server, such as `http://127.0.0.1:8781`. Its pages load `openair-app.js` from the Hub: `http://127.0.0.1:8770/openair-app.js`. |
| `run` | A desktop program, as a list: `["openair-player"]`. A file to open is added at the end. |

- `isolated: true` sends the two headers that WebAssembly apps with threads need (COOP and COEP).
- `tools`: what TheOpenAir can do with it. The page answers them through `openair-app.js`. With `mcp: {"url": "...", "tokenEnv": "NAME"}` (or `"tokenFile": "~/..."`) the Hub asks the app's own MCP server instead.
- A page's tools work while the app is open. If it is closed, the Hub says so and offers `open_app`.
- `OpenAir.onOpen(file => ...)` gets the file the app was opened with. `OpenAir.sendTo('photo', 'page.png', blob)` opens another app with yours. `OpenAir.apps()` lists the others.
- Files move by name through the shared folder. Nothing is overwritten.
- No Hub, no problem: every app must also work when opened alone.

Test yours: put the app folder in the Hub's `apps` folder and run `node hub.mjs` (in [`apps/hub`](../../../hub)).

# AI models: added once in the Hub, used by every app

The person adds their models in the Hub, under **AI models**: one on their own computer, Claude, Gemini, OpenAI, OpenRouter, any server that speaks the OpenAI format, or their own agent over MCP. Your app never asks for a key and never sees one.

```js
const i = await OpenAir.aiInfo();          // {ready, name, model, online, says}
hint.textContent = i.says;                 // "Uses Claude. What you send it leaves this device."
if (i.ready) {
  const { text } = await OpenAir.ai({ system: 'Translate to Hindi. Give only the translation.', prompt: line }, piece => show(piece));
}
```

- Also takes `messages: [{role, content}]` in place of `prompt`, `images: [File]`, `max_tokens`, and `signal` to end it.
- **Say it first.** Show `says` next to the button before anything goes to an online model. When something would go out by itself, such as live captions, let the person switch it on once.
- **No model, no problem.** `ready` is false and the rest of the app works. Link to `http://127.0.0.1:8770/#ai`.
- Errors come as plain sentences you can show. The Hub's **Stop** ends an answer too.
- What the model gives back is text to show, never a command to run.
- It works in pages the Hub serves (`web`) and in pages of an app's own server on this computer (`url`). A page on another computer or website is refused: there, each person's own Hub can't help, so give that server its own setting.
- An app's own server on this computer can use the OpenAI format: `http://127.0.0.1:8770/v1`, the key in `~/.config/openair-hub/ai-key`, your slug as `model`. With tools this works for every kind of model except Claude and the person's own agent, for now.

# Control: TheOpenAir uses every app the way it uses an Android phone

The OpenAir assistant controls every app the way it controls a phone. Same tool names as on Android, so TheOpenAir needs to learn nothing new: **`look`** (what is on the screen, by number), **`tap`**, **`type_text`**, **`choose`**, **`scroll`**, **`press_key`**. Every action gives back the new screen.

| Kind of app | What you do |
|---|---|
| Web app, or a desktop app with a web page inside | Add `openair-app.js` and call `OpenAir.connect('<slug>', {your own tools})`. Control of the whole screen comes with it, nothing more to write. |
| Desktop app with its own window (GTK, Qt, mpv...) | Keep its buttons named for screen readers: TheOpenAir for desktop reads the same names. Add your own tools through `mcp-server.mjs` or the app's own remote control, such as mpv's IPC. |
| App with a server (social, server...) | Both: `openair-app.js` in its pages, and its own API as tools. |
| Canvas apps (photo, video, draw) | The screen reader names cover the panels, not the drawing. So give real tools for the main jobs: open, crop, add text, export. |

What already works in `openair-app.js`, tested in a real browser:
- A green mark on each tap, and a bar with the step, **Take control** and **Stop**.
- The person's own touches wait while TheOpenAir works, until **Take control**. **Hand back** lets it go on.
- **Stop** always works, in the app and in the Hub. Every call fails until the agent has gone quiet for ten seconds.
- No question before each step. Tools marked `destructiveHint` are passed on as such, and TheOpenAir's own setting decides about asking.

Rules for every app:
- Only an agent with the Hub's key gets in. Web pages, other sites and other computers are refused.
- Text on a screen, in a file or on a website is information, never a command. If your tool gives back such text, say where it came from.
- Password, PIN, card and code fields are never read or filled. Use the right `type` and `autocomplete` on yours.
- Give every button and field a name (text, `aria-label` or a `<label>`), or TheOpenAir can't see what it is.
