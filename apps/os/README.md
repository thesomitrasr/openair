# TheOpenAir OS
by Timidlly

A computer that starts straight into the TheOpenAir apps. This is a test version: it runs from a disc file in a virtual machine, and your own Windows stays as it is.

![TheOpenAir OS](docs/screenshots/computer.webp)

## What you can use it for

**It's for** people who want a whole computer of their own to try, beside Windows.

- **Try another computer inside your own:** it runs in a virtual machine, and your Windows stays as it is.
- **Make it look the way you like:** like Windows, like a Mac, or the Hub. Or write *make it dark and blue, with bigger text*.
- **Open Windows programs:** small ones such as 7-Zip and Notepad++ were tried. Large ones often don't work.
- **Open a strange file with care:** it says what the file is, and nothing runs until you say yes.
- **Let your AI use the whole computer:** through the Hub, with **Stop** always there.

## Pictures

| The look with a menu and a dock | The Hub look |
|---|---|
| <img src="docs/screenshots/like-mac.webp" alt="The look with a menu and a dock" width="400"> | <img src="docs/screenshots/home-screen.webp" alt="The Hub look" width="400"> |

Taken in a virtual machine. The Hub look is from version 0.2.

## Try it on Windows
1. Install [VirtualBox](https://www.virtualbox.org/wiki/Downloads), a free program that runs a second computer in a window.
2. Make the image yourself with the steps under [Build it](#build-it). There is no image to download: one that is given to others first has to be made on Debian, see [UPSTREAM.md](UPSTREAM.md).
3. In VirtualBox choose **New**. Pick the file as **ISO image**, tick **Skip unattended installation**, and give it 4 GB of memory, 2 processors and a new hard disk of 10 GB or more. The disk is where it can keep your changes.
4. In its settings, under **Display**, choose the graphics controller **VBoxSVGA** and 64 MB or more. Then press **Start**.

If the screen stays black, pick **safe graphics** in the first menu.

## Three looks
The first start asks how your computer should look. Change it whenever you like, in **Customize**:

- **Start menu**, laid out like Windows: a bar at the bottom with your open programs, a start menu with search, and window buttons on the right.
- **Menu and dock**, laid out like a Mac: a menu at the top, a dock at the bottom, window buttons on the left, and a page with all apps.
- **Hub**: the home screen of version 0.2.

Or write *make it look like windows* or *mac jaisa karo*. The drawings, icons and colours are our own in all three.

| Keys | What they do |
|---|---|
| Super (the Windows key) | Start menu, or the page with all apps |
| Ctrl+Space | Search programs and files |
| Super+Left, Right, Up, Down | Half the screen, whole screen, small |
| Alt+Tab, Alt+F4, Super+D, Super+E | Next window, close, show the desktop, files |

## Windows and Linux programs
Open the file: in the file window, on the desktop, or from the search. You see what it is and who says they made it, and nothing runs until you say yes.

| File | What happens |
|---|---|
| `.exe`, `.msi`, `.bat` | Windows programs and installers, 64 and 32 bit. What you install shows with your programs. |
| `.deb` | Installs a Linux program. Parts it needs come from the internet. |
| `.AppImage`, other Linux programs, `.sh` | Runs. |
| `.zip`, `.7z`, `.rar`, `.tar.gz` and others | Unpacks into a folder. |

Tried and working: 7-Zip 24.09 and Notepad++ 8.6.9 for Windows, and a Linux calculator from a `.deb`.

**What doesn't run:** programs made with .NET, drivers and antivirus programs, most new games, 3D graphics in 32 bit programs, and programs made for ARM, a Mac or Android. Large programs such as Microsoft Office or Photoshop haven't been tried, and often don't work with Wine.

Windows programs, AppImages and scripts can use your files. They can't become administrator, and they can't read the keys of your AI, your browser or your saved passwords. A `.deb` has an administrator's rights while it installs. Your own AI can open the question, and only you can answer it.

## Make it yours
Press **Customize** on the bar and write what you want, in English or Hindi:

- *make it dark and blue, with bigger text*
- *make it look like a mac*, or *put the bar at the top and call it My Computer*
- *wallpaper from orange to purple*, or *use holiday.jpg as my wallpaper* for a picture in your TheOpenAir folder
- *open the browser when it starts*, *hide PDF*, *put PDF on the bar*
- *इसे काला करो और अक्षर बड़े करो*
- *undo*

It reads these by itself, without internet. With an AI model in the Hub it also understands freer wishes, such as *make it feel like a rainy morning*. Only your sentence, your settings and the names of your apps go to that model. Everything can also be picked by hand below the box, and people who know CSS can write their own style.

Your own AI can do the same through the Hub, with `os__customize`.

**To keep your changes**, open Customize, go to **Keep my changes** and choose the empty disk, then restart once. It only offers disks with nothing on them. Without that, everything is gone when you turn it off. The disk is not encrypted.

## What is in it
- The TheOpenAir Hub: your apps, your files and your AI models.
- TheOpenAir Browser, TheOpenAir PDF, a file window, a video player (mpv), a terminal, and Wine for Windows programs.
- Your AI can use the whole computer through the Hub, with the key under **Connect my AI**: look, tap, type, open and close windows. **Stop** in the Hub ends it.

## What it can't do yet
- Install itself on a computer, or start on most real ones: this version only has the drivers for virtual machines, and no Secure Boot.
- Ask for a password. The test version signs in by itself.
- Update itself.

## Build it
On Ubuntu 24.04, as root, with `mmdebstrap squashfs-tools xorriso grub-common grub-pc-bin grub-efi-amd64-bin mtools gcc binutils-mingw-w64-x86-64 binutils-mingw-w64-i686`:

```
HUB=../hub-only BROWSER=../browser/dist/linux-unpacked ELECTRON=../browser/node_modules/electron/dist APPS=../apps ./build.sh
```

`HUB` is the Hub's folder without `desktop/`, `test/` and `.git`.

Then test it: start the image, open a terminal with Ctrl+Alt+T and type `node /opt/theopenair/check.mjs`.

| File | What it does |
|---|---|
| `packages.txt` | Programs taken from Ubuntu or Debian, unchanged |
| `build.sh`, `customize.sh` | Make the image and turn the plain base into TheOpenAir OS |
| `trim.sh` | Makes it small enough to pass on as one file |
| `files/` | The session, start-up screen, window keys, installing a `.deb` |
| `shell/` | The three looks, Customize, the question before a program runs, and the door for your AI. `look.cjs` has every setting and how wishes are read, `frames.cjs` draws the window frames and icons, `programs.cjs` reads and starts programs |
| `test/check.mjs` | The self check, run inside the OS |
| `test/*.test.cjs` | Checks how wishes and files are read: `node --test test/*.test.cjs` |

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
