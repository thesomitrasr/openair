# TheOpenAir Meet, by Timidlly

Video meetings on your own server. The owner starts a meeting and sends the link. Guests join from the browser on a phone or computer, with no account.

What it does: calls with sound and picture, screen sharing, chat, raised hands, reactions, blurred or picture backgrounds, a waiting room and host controls. Several people can be in one call: a phone shows up to 8 at once, a computer more. Live captions and chat messages can be shown in each person's own language, such as Hindi or English. Your assistant can start, join and run a meeting for you.

![TheOpenAir Meet](docs/screenshots/computer.webp)

## What you can use it for

**It's for** teams, teachers and families who want calls without a big company in between.

- **Hold a team meeting:** send one link. Guests join from their browser, with no account.
- **Talk across languages:** one person speaks Hindi, another reads the captions in English.
- **Teach a class:** share your screen, see raised hands, and let people in from the waiting room.
- **Call inside one home or office:** phones on the same Wi-Fi can join the Windows app.

## Pictures

| Start or join a meeting | The same call with Hindi captions, at phone size | A call with the chat open |
|---|---|---|
| <img src="docs/screenshots/home.webp" alt="Start or join a meeting" width="400"> | <img src="docs/screenshots/captions-hindi-phone.webp" alt="The same call with Hindi captions, at phone size" width="200"> | <img src="docs/screenshots/call.webp" alt="A call with the chat open" width="400"> |

Taken from the app itself on Linux. The people are drawn, not real, and the captions come from a stand-in service.

## Try it on Windows

There is no setup file to download yet. With [Docker Desktop](https://www.docker.com/products/docker-desktop/):

1. Install Docker Desktop and start it.
2. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it, choose **Extract All**, and open the folder `apps`, then `meet`.
3. Double-click **start-windows.bat**. If Windows asks, choose **More info**, then **Run anyway**: the file isn't signed. `stop-windows.bat` stops it.

This start has not been run on a real Windows computer yet.

**As a Windows app without Docker:** `openair/desktop/build.sh` makes its setup file on Linux. The rest of this part is about that app. It has been tested in a Windows simulator on Linux, not on a real Windows computer.

**Calls with phones at home:** choose **Meet**, **Settings** and turn on **Let phones and computers on this Wi-Fi join**. Sign in once more, make a meeting and send its link. The phone warns about the certificate, because this computer made it: choose **Advanced**, then **Proceed**. If Windows asks to allow access, allow private networks.

**Calls over the internet** need the server below. Then put its address in **Settings**, and the app opens that.

Everything is inside: no Docker, no administrator. It uses about 1 GB of disk and runs only while the app is open. Your meetings, account and settings are in `%LOCALAPPDATA%\TheOpenAir\Meet`. To remove it: Windows Settings, Apps, Installed apps.

## Captions and translation

They are off until the owner picks who does them. Everyone in the call sees a notice when captions are on, and it names the online service that speech goes to, if there is one.

**On Windows:** choose **Meet**, **Settings**, **Captions** in the app, or with Docker double-click **captions-windows.bat**. Then pick one:

| Who writes the captions | Cost (December 2026) | Where speech goes |
|---|---|---|
| Groq, with your own key | about $0.04 for each hour of speech | to Groq |
| Another service that works like OpenAI's | see its price list | to that service |
| This computer (Whisper), for now only with Docker | free, but slower | nowhere |

Translation uses the model you picked under **AI models** in TheOpenAir Hub on the same computer, or Groq if you say so there. In the app, your key is locked with Windows' own data protection.

**On a server,** add these lines to `openair/.env`, then run the `docker compose ... up -d --build` line again:

```bash
COMPOSE_PROFILES=captions
SPEECH_URL=https://api.groq.com/openai/v1
SPEECH_MODEL=whisper-large-v3-turbo
SPEECH_KEY=your key
AI_URL=https://api.groq.com/openai/v1
AI_MODEL=openai/gpt-oss-120b
AI_KEY=your key
```

For Claude as the translator use `AI_URL=https://api.anthropic.com` and `AI_MODEL=claude-haiku-5-5`. To keep all speech on your own server, use `COMPOSE_PROFILES=captions,whisper`, `SPEECH_URL=http://whisper:8080/v1` and `WHISPER_MODEL=large-v3-turbo`: that needs about 6 GB more memory and a fast server. The keys stay in `openair/.env`, readable for anyone who can open your files, so keep that file to yourself.

## Run it on a server (for calls with other people)

You need a Linux server with 2 cores and 4 GB of memory, Docker, and a web address that points to it. No graphics card.

```bash
openair/setup.sh meet.example.com
docker compose -f openair/compose.yml up -d --build
```

Open the ports 80 and 443, 7881 (TCP) and 7882 (UDP). Then go to `https://meet.example.com/sign-in` and make the first account with the setup code that `setup.sh` printed. That account is the owner.

Add another person who can start meetings:

```bash
docker compose -f openair/compose.yml exec backend python manage.py openair_add_person asha@example.com "Asha Rao"
```

## Run it on this computer, to try it

`openair/run.sh` runs everything without Docker, at http://localhost:8783. What it needs is at the top of that file. Browsers allow a camera only on `localhost` or over https, so other devices need the server above.

## Your assistant

The app answers on `/mcp` with the key `OPENAIR_MEET_TOKEN` from `openair/.env`. `openair.app.json` lists what it can do. It works in the owner's own signed-in page, shows each step there, and stops when you press Stop. The camera and microphone stay off unless asked for.

## Where things are

| Folder | What |
|---|---|
| `openair/` | Ours: the front door (`gateway.mjs`), assistant control (`bridge.mjs`), start scripts. `ui` and `connect` come from [`apps/shared`](../shared) with `openair/update.sh`; don't edit them here. `brand` holds the original OpenAir icon, unaltered. |
| `openair/desktop/` | The Windows app: `services.mjs` starts the parts, `main.mjs` is the window, `build.sh` makes the setup file on Linux. |
| `src/frontend` | The pages. The name is in `.env`, the colors in `panda.config.ts`. |
| `src/backend` | The server. Our sign-in is `core/openair.py`. |
| `src/agents` | Live captions. Ours is `openai_stt.py`, for any service with OpenAI's transcription format. |
| `src/summary` | From the original, not used yet: written summaries. |

Check a change: `npm run build && npm test` in `src/frontend`, `pytest core/tests/test_openair_sign_in.py` in `src/backend`, `node openair/test-translate.mjs`, and `openair/test-call.mjs` for a real call between two browsers.

What we took and changed: [UPSTREAM.md](UPSTREAM.md).

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
