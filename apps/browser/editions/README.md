# Editions
An edition is a list of features. `personal.json` is the only one.

Each feature is one file in `src/features/` with an `id` and a `start(c)`. `start` gets the browser's own tools (`c`: tabs, settings, sessions, questions to the person) and gives back what it adds:

| Part | What it is |
|---|---|
| `act` | What the browser's screen may ask it to do |
| `tools` | What the person's own AI may do with it |
| `address(text)` | Opens a new kind of address |
| `session(s, kind)` | Sets up a new set of cookies and connections |

To make your own edition: write its features in `src/features/`, list them after these in `editions/<name>.json`, and build with `EDITION=<name> node build.mjs`.
