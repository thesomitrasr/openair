# What TheOpenAir Voice is made from

The app is our own. Its voice engine is based on Chatterbox by Resemble AI. TheOpenAir Voice is not made or endorsed by Resemble AI.

- **Source:** https://github.com/resemble-ai/chatterbox, commit `cc812d31d4a9b05452a1b906b086f5417a4cbd4a`, taken without its `.github` folder. The project was retired in August 2026, so don't expect new versions.
- **License:** MIT, code and voice models, copyright Resemble AI (read 26 December 2026). We keep the license text in `engine/chatterbox/LICENSE` and show it under **About and licenses**.
- **Hidden mark:** Perth, https://github.com/resemble-ai/Perth, commit `ff1c8ac55a976971245cdd53c18d6131ca00d993`, MIT. We leave it on.
- **Name:** we use Chatterbox's name only to credit it.
- **Piper** is GPL-3.0. It is never part of this app: a person can install it themselves, and it runs as a program of its own.
- **uv** (MIT or Apache-2.0) gets Python and the engine's parts on the person's computer. PyTorch and the rest come from PyPI and pytorch.org, each with its own license. We don't pass them on.

## What we changed in Chatterbox

Only `pyproject.toml`: Gradio, a demo page that we don't use, is out, and Perth is fixed at the commit above.

## Known gaps, 26 December 2026

- The real engine has not run yet. `engine.py` was tested with a pretend Chatterbox that has the same functions, and the installing steps with a pretend uv.
- `engine/requirements.txt` was worked out for Windows, Linux and Mac, but not installed.
- The setup file was installed and removed under Wine 9 on Linux, and the server inside it started there. The window can't open in Wine, so its code was tested in Electron on Linux. It has never run on a real Windows computer.
