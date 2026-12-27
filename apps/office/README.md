# TheOpenAir Office
by Timidlly

Documents, spreadsheets and slides in one app, on your own device. It opens and saves Word, Excel and PowerPoint files. Our own code, not based on another office program.

![A document](docs/document.png)

## What you can use it for

**It's for** students, shops and small offices that get and send Word, Excel and PowerPoint files.

- **Write a letter, a resume or a report:** start from a ready one and save it as Word or PDF.
- **Keep track of money:** the ready sheets for home money, loans and EMI, attendance and sales already have their sums in.
- **Send a quotation or a GST invoice:** fill in the ready sheet and save it as PDF.
- **Show slides:** make a pitch with charts and show it over the whole screen.
- **Work on a file someone sent you:** open it, see their changes, accept or refuse them, and send it back.

## Pictures

| 13 ready-made starts |
|---|
| <img src="docs/start.png" alt="13 ready-made starts" width="400"> |

Taken from the app itself on Linux, with made-up names and data. More pictures are below, beside what each part does.

## Try it on Windows

There is no setup file to download yet, so the app starts from its code:

1. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
2. Open the folder `apps`, then `office`, and double-click **start-windows.bat**. If Windows asks, choose **More info**, then **Run anyway**: the file isn't signed.
3. The first start downloads the window the app runs in (about 150 MB) from its makers' own pages. Then the app opens.

It needs Windows 10 or 11 on a normal (Intel or AMD) computer. To remove it, delete the folder. It was made and tested on Linux, and has not been tried on a real Windows computer yet. To make a setup file yourself, run `sh installer.sh out` on Linux with `nsis`.

## What it does

![A spreadsheet](docs/spreadsheet.png)

- **Documents:** real pages, headings, lists, tables, pictures, charts, links, headers, footers, page numbers, a list of contents, find and change, tracked changes to accept or refuse. Saves as Word, PDF, web page, Markdown or plain text.
- **Spreadsheets:** 466 functions, rupees with lakh and crore, sorting, filters, charts, colors by value, rules for what may be typed, several sheets. Saves as Excel, CSV or PDF.
- **Slides:** 8 layouts, shapes, pictures, tables, charts, notes, 6 color sets, and showing them over the whole screen. Saves as PowerPoint or PDF.
- **13 ready-made starts:** GST invoice, money at home, loan and EMI, attendance, sales list, letter, resume, report, meeting notes, quotation, pitch, monthly report and lesson.
- **Ask AI** with your own AI model: write, make better, shorten, translate, formulas, whole slides. Add the model once in TheOpenAir Hub. Only what you ask about is sent, and only when you press the button. Nothing changes in the file until you put it in.
- **For the assistant:** 22 actions such as `new_file`, `write_document`, `set_cells`, `add_slides` and `save_file`, plus look, tap, type and scroll.
- **Without internet:** nothing leaves the device. Work that isn't saved is kept if the app closes. Before a file is saved over, a copy of the earlier one is kept.
- **What the app doesn't know stays in the file as it came,** so a Word or Excel file doesn't lose what this app can't show.

![Slides](docs/slides.png)

## What it can't do yet

- Old .doc, .xls and .ppt files, LibreOffice files, and files with a password don't open.
- Text in columns is shown in one column. Comments are kept and can be read by pointing at their mark, but not written.
- Animations stay in the file, but don't play. Radar charts, 3D charts as 3D, and EMF or WMF pictures show as a box or in a simpler form.
- Macros never run. They stay in the file.
- Pivot tables keep their last numbers. They don't work again here.
- One person at a time.
- On the GST invoice, check the GST rate and the HSN or SAC code of each item yourself.

## Tested

On Linux, in the same app the setup file puts on Windows:

| What | Result |
|---|---|
| Real Word files (Apache POI's test files) | 122 of 139 open and save with their words and structure. The other 17 have a password, are damaged or are an older kind. |
| Real Excel files | 335 of 354 open and save. 98% of about 27,000 formulas give the number that is in the file. |
| Real PowerPoint files | 90 of 101 open and save with nothing lost. The other 11 are damaged or locked. |
| Files the app saved | opened again by LibreOffice, python-docx, openpyxl and python-pptx, apart from a few that were broken before |
| By mouse and keyboard | 21 checks in documents, 20 in spreadsheets, 21 in slides |
| Assistant and Ask AI, with a stand-in model | 39 checks |
| Phone size, 360 px, with touch | 9 checks |

The setup file installs and uninstalls cleanly in Wine, a stand-in for Windows. The app's window can't open there. **Not tested:** real Windows, Mac, a real phone, Microsoft Word, Excel and PowerPoint themselves, a printer, and a real AI model.

![At phone size](docs/phone.png)

## Run it

```
npm ci                # the parts named in UPSTREAM.md
node build.mjs        # makes dist/, the finished web app
sh pack.sh out/app    # the desktop program's folder, for Electron
sh installer.sh out   # the Windows installer, made on Linux with nsis
```

In the Hub: copy `dist/` to the Hub's `apps/office/`. For the tests: `sh pack.sh /tmp/app`, then `ELECTRON=<path> node test/doc-ui.mjs` and the others in `test/`.

## Where things are

`src/brand.js` holds the name, in one place. `src/doc`, `src/sheet` and `src/slides` are the three editors, each with its own file reader and writer. `src/app.js` is the window around them, `src/starts.js` the ready-made starts, `src/tools.js` the assistant's actions, `src/ai.js` Ask AI. `shell/` is the window for computers. `windows-app/` is what `start-windows.bat` runs. `openair/` is a copy of [`apps/shared`](../shared): change it there, then run `sh openair/update.sh`. Where the parts come from: [UPSTREAM.md](UPSTREAM.md).

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
