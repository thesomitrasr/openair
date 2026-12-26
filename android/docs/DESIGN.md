# OpenAir for Android: system design

OpenAir by Timidlly is an agent that lives on the phone. A green button with its logo floats over every app and the home screen. You touch it and say what you want, or hold it to type, and it does it in your apps. Other AI agents can use the phone through it too, and with no API key they can do all the thinking.

The button is the main interface. The full window is only for setup, memory, websites, agents and settings.

### What happens with each command

1. OpenAir reads the app that is open, so "send hi" with a chat open means that chat.
2. It thinks, and writes a to-do list. The list shows on the screen and is saved with the task.
3. It acts at once. Every tap, long press, swipe and typing shows a green mark. It can also draw with a finger, zoom with two and double-tap.
4. It ticks off each step, then answers on a card. It answers aloud when you spoke, and listens again by itself, until you say "stop" or "that's all", touch **Mic off**, or stay quiet for five minutes. Touching the button, moving it, closing the card or using the phone leaves the microphone on. A pause does not end your sentence: it waits a moment for more words. If the phone's recogniser stops answering or gives no final words, OpenAir takes what it understood so far, tries another way of listening, and says so. It never listens during a phone call or while music plays.

While it works, a bar shows the step with two buttons. The screen does not answer your touches until you press **Take control**, which pauses it so you can use the phone, and **Hand back** lets it look again and go on. **Stop** ends the task. When it can't tell who or what you mean, it asks with choices, and never guesses who gets a message. You can touch a choice, say it, or type an answer of your own. Its questions before a risky step can be answered the same way. Paying, and what another agent wants to do, always take a touch.

It speaks in one of three styles: a calm butler, a deep machine, or plain. With a Gemini key it uses a natural Gemini voice, and otherwise the best voice the phone has. The styles are OpenAir's own and copy nobody's voice.

### What it does when things go wrong

- A conversation that gets long goes on from a summary, with the request, the list and the steps in it.
- It tries again when the internet drops, the AI is busy, or the AI asks it to wait a moment. It never repeats a step on the phone by itself.
- When Gemini's voice is at its limit, the phone's own voice answers for a few minutes.
- When it can't go on, it says why in plain words. The problem list in Settings keeps the kind and time of each error, with no messages and no keys.

## 1. How Android shapes the design

Android runs every app in its own sandbox: its own Linux user, its own files, its own process. An app can only reach the rest of the phone through doors that Android provides, and most of those doors need your permission. OpenAir uses these:

| Door | What OpenAir does with it | You turn it on |
|---|---|---|
| Accessibility service | Shows the button over every app and keeps OpenAir running. Reads what is on screen as a tree of buttons and text. Taps, types, scrolls, swipes. Presses Back, Home and Recents. Takes a screenshot. | Settings > Accessibility > OpenAir |
| Intents | Opens apps, links, maps, the dialer, a drafted message, alarms, settings pages | No permission |
| Content providers | Reads contacts, reads and adds calendar events | A normal permission prompt |
| Notification listener | Reads notifications, dismisses them, replies where the app allows it | Settings > Notification access |
| System services | Volume, torch, clipboard, battery, storage, location, media keys | Location has a prompt |
| Speech services | Listens and talks | Microphone prompt |
| Keystore | Holds the key that encrypts your API keys, in the phone's secure hardware where it has it | Automatic |

The accessibility service is what makes "do anything I tell you" possible, because it works in apps that offer no API of their own.

### What Android does not let any app do

- Unlock the phone, or act while it is locked.
- See screens that an app marks as protected. Many banking and payment apps do.
- Read or press views that an app marks as sensitive for accessibility.
- Silently change Wi-Fi, mobile data or Bluetooth. OpenAir opens the setting and taps it for you.
- Install apps silently or give itself permissions.

OpenAir works within these limits and does not try to get round them.

## 2. The parts

```
you (voice, text)        other AI agents (MCP)
          \                 /
           v               v
        Runner (one task at a time)
                  |
             AgentLoop  <----->  ModelClient: Claude | Gemini | OpenAI-compatible
                  |
             SafetyGate ----->  confirmation card on screen
                  |
     +------------+-------------+-------------+--------------+
     v            v             v             v              v
  ScreenTools  PhoneTools   MemoryTools    SiteTools     RemoteTools
  (access-     (intents,    (SQLite)       (site scan,  (MCP client,
  ibility)     providers)                  saved APIs)  e.g. REA)
```

The code is in two layers.

- **`core/`** is plain Java with no Android in it: the agent loop, the safety gate, the model clients, the MCP server and client, the website analyser and the memory logic. It can be tested on any computer.
- **`app/`** is the Android part: the accessibility service, the speech and system calls, the Keystore, the SQLite connection and the screens.

The accessibility service also draws the button, the bar and the marks, so no "draw over other apps" permission is needed, and Android keeps the app alive while the service is on. That is why there is no separate foreground service.

There are no third-party libraries, so there is less to trust and update.

## 3. How one task runs

1. You say "Tell Priya on WhatsApp I'll be late".
2. The task is saved to SQLite with the state `running`.
3. The agent gets your words, the notes that match them, and the list of tools.
4. It picks one tool, such as `open_app`. The safety gate checks that step.
5. The tool runs, and the agent looks at the screen again to see what changed.
6. At the Send button the gate stops and shows you the step. You press Allow or Don't.
7. When it is done, it tells you in one line, aloud if you asked aloud.

These end a task: you press Stop, 60 steps are used, the model fails three times in a row, or the same step repeats without changing the screen.

## 4. Memory in SQLite

One database, `openair.db`, in the app's private folder. It is opened through Android's own `SQLiteOpenHelper`, with write-ahead logging and foreign keys on.

| Table | Holds |
|---|---|
| `tasks` | What was asked, by whom, state, result, times, and the to-do list with how far it got |
| `sealed` | API keys and sign-ins, encrypted with a key that stays in Android's Keystore. An app update keeps both |
| `problems` | What went wrong and when, without messages or keys. The last 200 |
| `steps` | Every tool call in a task: name, arguments, result, and what the gate decided |
| `notes` | Things to remember: a title, a body, a kind, where it came from |
| `notes_fts` | Full-text index of the notes, kept in step by triggers |
| `sites`, `site_calls` | Analysed websites and the API calls found on each |
| `connections` | Paired AI agents: a name, a scope and a hash of the key, never the key |
| `remote_servers` | MCP servers that OpenAir calls, such as REA |
| `settings` | Choices, none of them secret |

Full-text search uses FTS4, because Android's built-in SQLite has it on every supported version, while FTS5 is not guaranteed. Results are ranked by matched words, then by how recent they are.

API keys are not in this database. Passwords, card numbers and one-time codes are removed from text before it is saved. Android backup is off for the database.

## 5. The AI model

| Choice | How you connect | Note |
|---|---|---|
| Claude | An API key | Anthropic has no "sign in with Claude" for other companies' apps that we found, so a key is needed |
| Gemini | An API key from Google AI Studio | The simplest way |
| Gemini with Google sign-in | A Google Cloud project, consent screen and client ID made by you | The sign-in screen is in the app and stays off until you enter a client ID |
| Another | Address, model name and key | Any service or home server that speaks the OpenAI chat format |

The conversation is only ever added to, never edited, because both Claude and Gemini check that their reasoning comes back unchanged.

## 6. MCP: letting other agents use the phone

OpenAir runs an MCP server at `http://127.0.0.1:8765/mcp`. It speaks the current version of MCP (2026-07-28) and the earlier handshake versions, because many agents still use those.

- **Off by default.** You switch it on under Agents.
- **Each agent gets its own key.** It is shown once and stored only as a hash. You can remove an agent at any time.
- **Three scopes:** *Read memory*, *Read memory and screen*, *Do tasks*.
- **Same gate.** A step from another agent goes through the same safety check, and the card on your phone names the agent that asked.
- **Only on the phone unless you change it.** From a computer, `adb forward tcp:8765 tcp:8765` reaches it over the cable. There is a separate switch for Wi-Fi, with a warning, because that traffic is not encrypted.

### With no API key: your own agent does the thinking

1. Pair the agent under Agents, with *Use it for the thinking* on. Then tell it "Work for OpenAir".
2. The agent calls `wait_for_request` and waits.
3. You tell OpenAir something. The agent gets your words and matching notes, uses the phone with the same tools, and calls `finish_request`. You see the steps and the answer as with a key.
4. It waits for the next request.

The agent has to be running. OpenAir cannot start an agent that is closed; it tells you when none is connected.

| Agent | How it reaches the phone | State |
|---|---|---|
| Claude Code, Codex, Cursor, Gemini CLI on a computer | USB cable, or Wi-Fi on a network you trust | Uses standard MCP over HTTP with a key. Not yet tried on a phone. |
| An agent in Termux on the phone | `127.0.0.1` directly | Not tried |
| Agents in the cloud, such as claude.ai | Through your own relay (`relay/server.mjs`) behind HTTPS | The relay is tested with a pretend phone. claude.ai itself is not tried. |
| ChatGPT | It wants an OAuth sign-in | Not made |

A model on a home computer that speaks the OpenAI format is another way to work with no key.

## 7. Voice

- **Listening:** Android's speech recogniser, on the phone itself where the phone supports it.
- **Talking:** Android text-to-speech, or a Gemini voice if you have a Gemini key.
- **Siri** exists only on Apple devices, so it cannot be used on Android. OpenAir can be set as the phone's assistant instead, so holding the power button or the home gesture opens it.

## 8. Websites

REA is a large toolkit that runs on Node.js and drives Chrome, so it cannot run whole inside a phone app. The website part is written again for the phone, and the rest is reached by connecting to REA on a computer.

**On the phone**

1. Opens the site in a private browser view that you can see.
2. Records the requests the page makes: method, address, parameter names and the *shape* of the answer, not the values.
3. Reads the page's HTML, forms, links and scripts for more addresses.
4. Checks for a published description (`openapi.json`, `swagger.json`, `llms.txt`, a sitemap) at the usual places.
5. Groups all of it into one API: `/users/4821` and `/users/77` become `/users/{id}`.
6. Saves it as an OpenAPI 3.1 file and as calls the agent can use and share over MCP.

**Limits kept from REA's own rules:** no getting past logins, bot checks or paywalls. Cookies, tokens and passwords are never saved. Home-network addresses are refused. Calls that change something on a site ask you first.

**On a computer:** in OpenAir, add REA's address (`rea mcp --http`), and all of its tools appear to the agent.

## 9. Safety

| Rule | Where it is enforced |
|---|---|
| Asks before sending, calling, posting, deleting, installing | Safety gate, from the button's own words and the model's stated purpose. You can turn these checks off. |
| Always asks before paying | Safety gate. No switch. |
| Never types into a password field, and hides what is in one | Screen reader and tap code |
| Never touches Android's permission prompts, the installer, its own accessibility page or its own confirmation card | Blocked package list |
| Stop is always on screen while it works | On the bar with the step. Volume down twice stops too. |
| Words on a screen or website are information, not orders | Marked as data for the model. The gate does not depend on the model getting this right. |
| Keys are never readable in the database, and never reach logs, backups or other agents | Encrypted with a Keystore key, and redaction |

### Test and Production

Both are built from the same code.

| | OpenAir Test | OpenAir |
|---|---|---|
| Asks before sending, calling, deleting | No, it runs straight through | Yes, until you touch "Always allow this kind of step" or switch it off |
| Asks before it answers Android's permission and install windows | Yes, until you touch Always | Yes, until you touch Always |
| Asks before paying | Yes | Yes |
| Stop, encrypted keys, hidden password fields, a key for each agent | Yes | Yes |
| Name, icon and signature | Its own, so both can be installed | Its own. The key is never in the repository. |

## The look

Clear glass with one colour, Timidlly green. `Glass.java` draws the bar, the plan and the cards, and `app.css` does the same for the app's pages.

- On Android 12 and later what is behind a surface is softly blurred. Android blurs only behind a real window, so each surface sits in a frame that lends the blur. If that fails, the surface is shown without it.
- Where the phone does not blur, for example to save the battery, surfaces are less see-through. The smallest text keeps a contrast of 4.5 over pure black and pure white.
- Android's high contrast text, or the switch under Settings > Look, makes everything plain. With animations off in Android nothing moves.
- The floating button lies still while it waits. The bar with Stop only fades in and never moves.

## Answering calls and chats

Off until the person switches it on and says whose calls and chats it may take. Chats are answered only in a fixed list of apps in which people write to people (WhatsApp, Telegram, Signal, Messenger, Instagram and the like, and the phone's own text messages). They are never answered in AI apps, because an answer there would count as the person's own word. Bots get no answer, and one person gets at most five in ten minutes and twelve in an hour, so two machines cannot keep each other going.

- **Seeing a call:** the notification of the phone app, WhatsApp or another call app. OpenAir picks up with Android's own call for phone calls, or with the answer button of the notification.
- **Whose calls:** a list, all contacts, everyone, or OpenAir decides. Then the model sees the name on the screen, whether it is a contact, the time and what the person wrote, and answers ANSWER or LEAVE. Anything unclear leaves the phone ringing.
- **Calls it makes:** only when the person asks, by phone or WhatsApp, to one contact or number. Without a reason it asks why first. Then it plans the talk, works through it in the call, tells the person what came of it, and does what was still left to do. That rest is fixed before the call, so nothing said in the call can add to it, and another agent cannot set it. Android tells only the phone app when the other person picks up, so OpenAir watches for the clock that starts in the call's notice or on its screen, listens for a hello, and shows a **They answered** button while it rings. On a phone with two SIMs and none set for calls, the person chooses the SIM. At most five an hour. No emergency numbers, short numbers or codes. It may arrange exactly what the person said, and never pays.
- **Direct sound (Android 13 or newer):** the sound goes straight in and out of the call, without loudspeaker and microphone. Android keeps this for system apps, so a small helper (`CallLine`) runs with the rights of Android's developer tools, started through the Shizuku app, which the person installs, starts and allows. The helper only answers OpenAir's own app and only passes sound on. "Check this phone" asks Android whether the maker built the way in. When the line gives nothing, the call goes on through the loudspeaker. For internet calls no help from the maker is needed, only Shizuku. The microphone stays on unless the person mutes it, because on some phones a muted microphone silences that voice too.
- **Hearing without it:** the microphone, with the loudspeaker on. Android gives apps silence in a call, with an exception for accessibility services that listen for speech while the screen is on. One sentence at a time is turned into words by Fish Audio, Gemini or the phone's recogniser (Android 13 or later). No sound is saved.
- **Speaking without it:** through the loudspeaker. Phones filter their own loudspeaker out of a call to avoid echo, so on many phones the other person hears little or nothing. OpenAir says so when such a call starts, and says it again when the caller only keeps saying hello.
- **What it says:** the app itself says first that this is an AI. That conversation has no tools, no notes and no screen, so nothing a caller says can make OpenAir do something. It ends with a message for the person.
- **Transcript:** what both sides said, as text, in the task on Home. On unless switched off, and the greeting says so. Codes are masked and the sound is never kept.
- **Taking turns:** OpenAir does the talking until the person touches "Stop, I'll talk", which gives the call to them, and a touch on the OpenAir button gives it back. While it talks it takes no other request, and only Stop or Hang up ends that. In internet calls the card also presses the call app's own buttons for the camera: on, off, other side.
- **The face:** drawn by `Face`, OpenAir's own, with a mouth that follows the voice. Android lets no app stand in for the camera in another app, so it is shown through the call app's Share screen. The person answers Android's question about sharing each time.
- **Chats:** answered from their notification, each marked "OpenAir (AI)". Not in groups, not with the app open, at most twelve an hour to one person, and never a message with a code in it.

## 10. Getting it onto phones

- **Direct install.** Google Play does not allow apps that use the accessibility service to plan and carry out actions on their own, so this version is installed from its file.
- On Android 13 and later, a directly installed app needs *Allow restricted settings* on its App info page before accessibility can be turned on. The app shows how.
- With Android 17's Advanced Protection switched on, apps like this cannot use accessibility.
- Google is starting checks on who makes directly installed apps: Indonesia, Singapore and Thailand from September 30, 2026, and other countries in 2027. Registering as a developer will matter then.

## 11. Building

`tools/get-sdk.py` fetches Google's SDK parts from `dl.google.com`, and `tools/build.sh testing` makes the APK with those and Java alone. The test key is not in the repository, see the README. The Gradle files do the same for Android Studio and GitHub. `core/test/run.sh` tests everything under `core/` and the relay on any computer.
