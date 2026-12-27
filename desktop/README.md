<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="design/brand/openair-logo-dark.svg">
    <img src="design/brand/openair-logo-light.svg" alt="OpenAir" width="380">
  </picture>
</p>

<p align="center">
  <b>Timidlly</b>: <a href="https://x.com/timidlly">X (Twitter)</a> · <a href="https://www.linkedin.com/company/timidlly/">LinkedIn</a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <b>SomitraSR</b>: <a href="https://x.com/TheSomitraSR">X (Twitter)</a> · <a href="https://www.linkedin.com/in/thesomitrasr">LinkedIn</a>
</p>

# OpenAir for Windows, Linux and Mac

The main page of the whole project is the [README one folder up](../README.md). All paths and commands here start in `desktop/`.

Tell your computer what to do, and OpenAir does it in your apps. It looks at the screen, plans the steps, and clicks and types for you, or shows you where to click. While it works it floats over your apps as a small bar with a Stop button.

It works with Claude, Gemini, OpenAI, OpenRouter or a model on your own computer. With no API key, an AI agent you already use can do the thinking through MCP.

![The OpenAir window on Linux, light and dark](docs/images/window.png)

## Supported platforms

This is the real state of each one, as of December 23, 2026.

| Platform | Where the code is | State |
| --- | --- | --- |
| **Linux** | here, `clients/desktop` and `clients/linux` | Runs from source. Tested with a scripted demo and, in Dry run, with a real agent over MCP. Not yet tried on real apps. No installer built yet. |
| **Windows** | here, `clients/desktop` and `clients/windows` | Written, never built or run with this window. The installer recipe is ready. |
| **Mac** | here, `app` | Written, not built yet as OpenAir. Needs macOS 14 or newer. |
| **Android** | [`android/`](../android) | Its own app. Test versions have been built and installed on a phone. |

What the code for each computer covers:

| | Mac | Windows and Linux |
| --- | --- | --- |
| Type a request | yes | yes |
| Talk | yes | no |
| Floats over your apps while it works | yes | yes (on Wayland the desktop decides where) |
| Dry run: shows every step, changes nothing | yes | yes |
| Guide: points and explains, you click | yes | yes |
| Background: works inside one app you pick | yes | yes |
| Drive: uses your real mouse and keyboard | yes | no |
| Your own AI agent instead of an API key | from the command line | yes, in Settings |

## Try it

The window with a scripted run. Nothing on your computer is read or touched:

```bash
python3 -m venv .venv && .venv/bin/pip install -e .
OPENAIR_PYTHON=$PWD/.venv/bin/python cargo run -p openair-desktop --manifest-path clients/Cargo.toml -- --demo
```

It needs Rust 1.95 or newer and Python 3.11 or newer. On Linux with X11 it also needs `libxkbcommon-x11` (Debian and Ubuntu: `libxkbcommon-x11-0`). Leave out `--demo` for the real thing, then add a key in Settings or pick **My AI agent**.

## Build

| For | Run | On |
| --- | --- | --- |
| Mac app | `make app` | a Mac with the Command Line Tools |
| Mac DMG | `scripts/build_dmg.sh` | a Mac with Apple silicon |
| Windows installer | `clients/windows/packaging/build-msi.ps1` | Windows |
| Linux AppImage | `make appimage-linux` | Linux x86_64 |

`.github/workflows/openair-build.yml` builds all three when you start it by hand. It signs nothing and publishes nothing. GitHub runs only the workflows in the top folder, so it has to be copied there and pointed at `desktop/` first.

**Test version and production version.** Every build is the test version unless you set `OPENAIR_PRODUCTION=1`. The test version does risky steps without asking and asks only before it pays. The production version asks before every risky step. Give other people only the production version. The switch is also in Settings.

## What is where

| Folder | What it is |
| --- | --- |
| `src/openair/` | The brain (Python): models, planning, the safety gate, tasks, MCP |
| `app/` | The Mac app (Swift) |
| `clients/desktop/` | The Windows and Linux window (Rust) |
| `clients/core/`, `clients/windows/`, `clients/linux/` | Screen capture, reading apps, and input |
| `protocol/` | How the brain and the apps talk to each other |
| `design/` | Colors, logo and the icon script |
| `tests/` | The brain's tests; each app keeps its own beside its code |

More to read: [the guide](docs/GUIDE.md) (commands, models, privacy, safety), [CODE.md](CODE.md) for anyone changing the code, [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

### Voice that stays on your Mac

See [the guide](docs/GUIDE.md#voice-that-stays-on-your-mac).

## Known problems

- GitHub does not start any build in this account yet, so no installer exists.
- The Mac and Windows code has not been compiled yet as OpenAir. Expect errors to fix on the first build.
- Two of the brain's tests fail when they run as root or behind a proxy that refuses connections: `test_a_folder_that_cannot_be_written_is_reported` and `test_a_bad_system_proxy_fails_cleanly_without_echoing_it`.

## Keys and privacy

There are no keys in this repository. OpenAir keeps yours in the system's password store, or reads them from environment variables (`.env.example` lists the names). Never commit a key: if one gets in, delete it at the company that issued it, because git keeps the history.

OpenAir sends pictures of the screen, or of the one app you pick, only to the AI you chose, and names it before the first picture. It has no telemetry. Updates are off; to turn them on, set `FEED_REPO` in `src/openair/update.py`, a signing key in `src/openair/update_keys.json` and `UpdateCheck.feedConfigured` in the Mac app.

## License

MIT, see [LICENSE](LICENSE). OpenAir is built on [Freefall](https://github.com/walidboulanouar/freefall) (commit `67d3757`), and its copyright notice has to stay in LICENSE and in each app's About page. Freefall's authors do not endorse OpenAir or Timidlly.

Inter and Space Grotesk are under the SIL Open Font License (`clients/desktop/assets/`, `app/Resources/Fonts/OFL.txt`). The OpenAir and Timidlly names and logos are not covered by the MIT License.
