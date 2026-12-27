# Where this comes from

- **Base:** Visual Studio Code - Open Source ("Code - OSS") 1.151.1, https://github.com/microsoft/vscode, commit `5333c1dd678257d8b3d71cbd683e0923ad2d3d0d`.
- **License:** MIT, copyright Microsoft Corporation. The text is in `LICENSE-VSCODE.txt` here and in every edition, next to `ThirdPartyNotices.txt`.
- **Names:** the MIT license doesn't cover the names and logos "Visual Studio Code", "VS Code" or Microsoft's. They are taken out of what people see.
- **Extensions:** Microsoft's Marketplace may only be used by Microsoft's own products, so this app uses Open VSX (open-vsx.org, run by the Eclipse Foundation). Each extension has its own license.

TheOpenAir Code is based on Code - OSS. It is not made or endorsed by Microsoft.

- **Window:** Electron 45.8.2 (MIT) with Chromium (BSD and others). Their licenses are beside the program. On Windows the terminal part is node-pty (MIT) and the file watcher is @parcel/watcher (MIT), as their makers publish them.

## What we changed

- Name, logo, themes, glass look, first settings.
- Out: telemetry, experiments, Microsoft's update and store addresses, GitHub Copilot with its packages, GitHub and Microsoft sign-in, remote tunnels.
- Copilot's packages are under GitHub's own terms. Two of them are asked for by name, so empty ones of ours stand in.
- Markdown and other previews come from the app itself, not from Microsoft's servers, each at its own `*.localhost` address.
- AI chat is hidden everywhere.
- Ours: the look, Ask AI and assistant extensions, the window, the Android app and the starters.

Our own files are Timidlly's work, under the MIT License.
