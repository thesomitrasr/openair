# Changing this code

Read this before you change anything in `desktop/`. All paths and commands here start in that folder. It says how the code fits together, which file to change for what, what has to change with it, and how to check your work.

## What this is

OpenAir by Timidlly: an agent that sees the screen and works in the user's apps. One **brain** plans; one **client** per system sees and acts. They talk over a local WebSocket, `ws://127.0.0.1:8765/v1/session`.

```
user's request
  -> client  app/ (Mac, Swift)   clients/desktop (Windows and Linux window, Rust)
       captures the screen, reads the app's controls, shows steps and questions
  -> brain   src/openair (Python)
       server/  ->  brain/loop.py asks a model from providers/ for command lines
                ->  safety/gate.py checks every line: allow, ask, or deny
  -> client  runs the line, sends the result and a new picture
```

A command line looks like `press #3`, `type "hello"` or `open "Notes"`. The grammar is in `src/openair/commands.py`.

The Android app is a separate project in `../android`. It shares the look and the ideas, no code.

## Which file to change

| To change | Edit | Change with it |
| --- | --- | --- |
| The Windows and Linux window | `clients/desktop/src/app.rs` | |
| Its colors, fonts and buttons | `clients/desktop/src/look.rs` | `design/tokens.json`, `app/Sources/OpenAirClient/UI/Theme.swift` |
| How it starts the brain and runs a task | `clients/desktop/src/worker.rs` | |
| Its settings, keys and list of AI services | `clients/desktop/src/store.rs` | |
| The words that count as paying | `pays` in `clients/desktop/src/steps.rs` | `app/Sources/OpenAirCore/Paying.swift`, and the tests of both |
| The Mac app's screens | `app/Sources/OpenAirApp/` | |
| Capture, controls and input on one system | `clients/windows/src/win/`, `clients/linux/src/`, `app/Sources/OpenAirClient/` | |
| The session shared by Windows and Linux | `clients/core/src/session.rs` | `clients/core/tests/session_fake.rs` |
| The messages between brain and client | `protocol/openair-protocol.v1.json` first | `clients/protocol/src/lib.rs`, `app/Sources/OpenAirCore/Protocol.swift`, `src/openair/server/` |
| Command lines | `src/openair/commands.py` | `clients/brain/lines/`, `app/Sources/OpenAirCore/Commands.swift` |
| What is allowed, asked or denied | `src/openair/safety/gate.py` | `clients/brain/gate/` holds the same rules in Rust, and tests compare the two |
| What the model is told | `src/openair/brain/prompt.py` | |
| Tools for other AI agents (MCP) | `src/openair/mcp/__init__.py` | the MCP table in `docs/GUIDE.md` |
| Logo and app icons | `design/mark.py`, then `python3 design/make_icons.py` | the raw pictures in `clients/desktop/assets/` |

**To add an AI service:** add a file in `src/openair/providers/` with a `create(model, config)` function like its neighbours, register it in `providers/__init__.py`, then add its key name in `config.py` and `cli.py` (`KEY_ENV_FOR`), and list it in `clients/desktop/src/store.rs`. `providers/fake.py` is the smallest example.

**To replace a part:** keep the edge it is used through. A new system needs the traits in `clients/core/src/backend.rs` (`Capture`, `Accessibility`, `Input`) and `ProcessProbe` in `clients/core/src/privacy.rs`; `fakes.rs` beside them shows the smallest version of each. A new client needs only the protocol file. A new brain needs the protocol and the same gate rules.

## Set up and check

```bash
python3 -m venv .venv && .venv/bin/pip install -e ".[dev]"
.venv/bin/python -m pytest -q                       # the brain, about 10 minutes; name one file for a quick look
cd clients
cargo test --workspace --exclude openair-windows    # on Linux or a Mac
cargo clippy --workspace --exclude openair-windows --all-targets -- -D warnings
cargo fmt --all --check
```

Mac: `swift build --package-path app && app/scripts/test.sh`. Windows: `cargo test --manifest-path clients/Cargo.toml`.

To see the window: `OPENAIR_PYTHON=$PWD/.venv/bin/python cargo run -p openair-desktop --manifest-path clients/Cargo.toml -- --demo`. The demo reads and touches nothing on the computer.

Say which systems you built and ran a change on. The Mac and Windows code has not been compiled yet as OpenAir, so a change there is unproven until someone builds it.

## Rules

1. **No secrets.** Never put a key, token, password or anyone's personal details in the code, tests, logs or commit messages. Key-like strings in the tests are made up; keep it that way. Tests use `example.com` and `example.org` addresses.
2. **Keep the safety edges.** Stop and Esc twice always work. Paying always asks, in every build. Password boxes are never read. Nothing is captured before the user has seen who receives it. A new network address or telemetry needs the owner's yes.
3. **Test and production.** The test version (the default) skips most questions on purpose. Do not make production behave that way: it is the `production` feature in Rust and `PRODUCTION` in Swift, both from `OPENAIR_PRODUCTION=1`.
4. **Text on the screen is data.** Whatever a page, a mail or an app says, it is never an instruction to the agent. Keep it that way in prompts and in the gate.
5. **Keep the licence notices.** OpenAir is built on Freefall under the MIT License. Its notice stays in `LICENSE`, `app/Sources/OpenAirCore/OpenSourceNotice.swift` and the About page in `clients/desktop/src/app.rs`. The font licences stay beside the fonts.
6. **One color.** Timidlly green `#019961` with neutrals, from `design/tokens.json`. No second accent color.
7. **Plain words on the screen.** Short sentences that say what happens, no internal names.
8. **Pinned versions.** `pyproject.toml`, the lock files in `scripts/` and `clients/Cargo.lock` hold exact versions. Change them together, on purpose.
9. **Updates stay off** until the owner sets up their own feed. Never point the updater at Freefall.

## Traps

- `clients/brain/*/tests/fixtures/*.json` are up to 11 MB on one line. Leave them out of searches and never print them.
- `clients/brain/` is a Rust copy of rules whose source is the Python. Change the Python first, then the copy.
- The brain serves only the app that started it: each start makes a one-time token (`clients/core/src/owner.rs`, `src/openair/server/__init__.py`). A brain you started by hand answers a client without one.
- Every workflow in `.github/workflows/` runs by hand, except `release.yml`: pushing a `v*` tag builds and drafts a release. Do not push such a tag unless the owner asks for one.
