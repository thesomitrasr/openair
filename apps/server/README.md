# TheOpenAir Server
by Timidlly

Puts your websites, apps and databases online on your own server, from one screen: from Git, a Docker image, a compose file or a ready template, with your domains, https, backups and logs.

![TheOpenAir Server](docs/screenshots/computer.webp)

## What you can use it for

**It's for** people who run their own websites or apps, and those who host them for clients.

- **Put a client's website online:** from Git or a ready template, with its own domain and https.
- **Keep the database beside it:** start one, and make backups.
- **Find out why a site is down:** read the logs in the same place, and ask your own AI model what they mean.
- **Run many projects on one machine:** each with its own settings, and one screen that shows how busy the server is.

## Pictures

| The logs of a practice shop | How busy the server is | At phone size |
|---|---|---|
| <img src="docs/screenshots/server-logs.webp" alt="The logs of a practice shop" width="400"> | <img src="docs/screenshots/server-monitoring.webp" alt="How busy the server is" width="400"> | <img src="docs/screenshots/server-phone.webp" alt="At phone size" width="200"> |

Taken from the app itself on Linux, with made-up names and data.

## Try it on Windows

It still needs **Docker Desktop**, because your sites and databases run inside it. A free one from docker.com is enough for a person or a small company; read its terms there.

1. Install **Docker Desktop** and open it. Give it time to say that it is running.
2. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip) and unzip it to a short folder, such as `C:\openair`. Open `apps`, then `server`.
3. Double-click **start.bat**. The first start needs the internet and several GB of free disk, and takes a while.
4. Create your admin account.

This way is for trying it: only this computer can open it, and it has no domains or https. Your sites stay in Docker Desktop until you delete them there. On a Mac, or Linux with Docker, run `sh start.sh`.

**Not tested:** a real Windows computer, and the first start inside Docker Desktop, which puts the server together from this source.

## On a real server

You need a fresh Linux server with Docker, 2 GB of memory, 30 GB of disk, and ports 80, 443 and 3000 free.

```
sudo bash install.sh
```

Open `http://<your server>:3000` straight away and create the admin account, because the first person to open it can. Then set your domain with https under Settings, Web server.

To update: get the newest code and run `sudo bash install.sh` again. The app never updates itself from the original project. If you publish your own image, name it in `OPENAIR_SERVER_IMAGE` and the update button works with it.

## What the assistant can do

- With the TheOpenAir Hub running on the same computer, it sees and uses every page the way it uses a phone, and gets this server's own tools: create a project, put an app or a database online, start and stop it, read its logs, add a domain. It has the rights of whoever is signed in.
- From anywhere else: under Settings, Profile, turn on the MCP server. It needs a domain with https and asks you to approve each assistant.

## Your own AI models

Under Settings, AI, add a model: OpenAI, Claude, Gemini, OpenRouter, or one on your own computer such as Ollama. It explains logs and suggests setups. Nothing is sent to a model until you add one and ask it something, and everything else works without one.

## What it contacts

- Its own public address is looked up once at setup, from public address services.
- The template list and its pictures come from Dokploy's open catalog at templates.dokploy.com, when you open Templates. Pictures for a template come from there too.
- The images and code that you ask it to deploy.
- Nothing else: usage tracking, the license check, chat widget and update check of the original are taken out.

## For developers

The Windows program is in `desktop/`: `desktop/pack.mjs` puts a clean copy of this source and its window into Electron, and the installer in [`apps/shared`](../shared) makes the setup file.

Node 26 and pnpm 10. `pnpm install`, then `pnpm --filter=./apps/dokploy run build`. It needs Postgres and Docker. Tests: `pnpm --filter=./apps/dokploy test`.

Inside, some things keep their old names (`dokploy-network`, `/etc/dokploy`, the `dokploy` service), because the app and its tools look for them. The name people see is in `packages/server/src/services/community/whitelabeling.ts`.

What we changed and what is left out: [UPSTREAM.md](UPSTREAM.md).

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
