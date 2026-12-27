# TheOpenAir Accounts
by Timidlly

Invoices with GST, stock and full accounts for a small business in India, on your own device. Our own code, not based on another app.

![TheOpenAir Accounts on a computer](docs/computer.png)

## What you can use it for

**It's for** shops and small businesses in India, and the people who keep their books.

- **Bill a customer:** make an invoice with GST, then print it or save it as PDF.
- **See who owes you:** what is late, by how many days, and what you owe your suppliers.
- **Watch your stock:** it warns you when something runs low.
- **Enter many bills fast:** paste rows from Excel, see what is wrong beside each row, then save them together.
- **Get ready for your accountant:** save profit and loss, the balance sheet and the GST lists in one Excel file.

## Pictures

| An invoice with GST | The balance sheet |
|---|---|
| <img src="docs/screenshots/entry.webp" alt="An invoice with GST" width="400"> | <img src="docs/screenshots/balance-sheet.webp" alt="The balance sheet" width="400"> |

Taken from the app itself on Linux, with made-up names and data. The shop, its customers and the GST numbers aren't real.

## Try it on Windows

There is no setup file to download yet, so the app starts from its code:

1. [Download everything as a zip](https://github.com/thesomitrasr/openair/archive/refs/heads/main.zip), right-click it and choose **Extract All**.
2. Open the folder `apps`, then `accounts`, and double-click **start-windows.bat**. If Windows asks, choose **More info**, then **Run anyway**: the file isn't signed.
3. The first start downloads the window the app runs in (about 150 MB) from its makers' own pages. Then the app opens.
4. Press **Open a made-up company** to look around first.

It needs Windows 10 or 11 on a normal (Intel or AMD) computer. To remove it, delete the folder. Your books stay in Documents. It was made and tested on Linux, and has not been tried on a real Windows computer yet. To make a setup file yourself, run `sh installer.sh out` on Linux with `nsis`.

## The keyboard and the sheets

Version 0.2 works from the keyboard, and in rows and cells. The look and the words are our own.

- **One main menu.** Press the underlined letter, or use the arrows and Enter.
- **Keys:** F4 transfer, F5 money out, F6 money in, F7 journal, F8 sale, F9 purchase, F10 more kinds. F2 is the date, F3 the company, Ctrl+K finds anything, F1 lists every key. The same keys are buttons on the right.
- **Enter** goes to the next field and ends on Save. **Escape** goes one step back, and asks first if something isn't saved.
- **Down into a report:** Enter on a line of the balance sheet opens the account, then the entry, then changing it. Escape brings you back to the same line.
- **Cells:** invoice lines, journals, lists and reports are sheets. Arrows move, Shift selects and shows the sum, F2 changes a cell, `=1250*3` works out a sum, Ctrl+D repeats the cell above, Ctrl+Z takes back.
- **The entry sheet:** one row for each entry. Paste rows from Excel, see what is wrong beside each row, add new names in one go, and save. It is kept whole or not at all.
- **Items, customers, suppliers and accounts as sheets**, to change many at once or paste them from Excel.

On a phone or in a narrow window the entry forms stay as cards, and the sheets can be scrolled.

![The entry sheet](docs/entry-sheet.png)

To paste entries from Excel, use these columns: Date, Kind, Who, Item or account, Quantity, Price, GST, Amount, Cash or bank, Their number, Note. **Copy the headings** puts them on the clipboard. Kind is Sale, Purchase, Money in, Money out, Transfer or Journal. Dates are day first, as in 26/12/2026. The price is before GST.

## What it does

- **Entries:** sales, purchases, money in, money out, transfers, credit notes, debit notes, journals and stock changes. All double entry.
- **GST:** CGST with SGST or UTGST inside a State, IGST between States, exports and SEZ, reverse charge, prices with GST in them, the composition scheme, or no GST.
- **Invoices** with the fields the GST rules ask for. Print them or save them as PDF.
- **Stock** at average cost, with a warning when it runs low or goes below zero.
- **Reports:** profit and loss, balance sheet, trial balance, day book, account pages, who owes what and how late, stock, a GST summary, and lists for the GST return. Save each one as Excel, CSV or PDF, or all of them in one Excel file for your accountant.
- **A change history that can't be switched off.** Every change keeps who, when, and what it was before. Cancelled entries stay visible.
- **Lock** finished months, and **Check the books** at any time.
- **Say it in words:** your own AI model fills in the form for you to check. Add the model once in TheOpenAir Hub. It never saves by itself.
- **For the assistant:** 19 actions such as `record_sale`, `record_money_in` and `get_report`, plus look, tap, type and scroll.

## Where your books are

- **Installed on a computer:** one file for each company in `Documents\TheOpenAir Accounts`, with a copy of each day in `Backups` beside it.
- **Opened from the Hub in a browser:** in that browser's own storage. Clearing the browser's data deletes them, so save copies.
- These two are separate. **More, Save a copy** and **Open a copy** move a company from one to the other.
- Nothing is uploaded. The file is not encrypted, so anyone who can open your computer account can read it.

## Before you keep real books in it

This is a first version. Let an accountant check:

- the opening balances, and the GST rate and HSN code of every item. The app adds the rate you choose and doesn't know the law on your goods
- the credit you claim, against GSTR-2B, and credit on reverse charge only after you paid it
- exports, SEZ, imports, GST on advances for services, and tobacco taxed on its retail price
- depreciation, income tax, TDS and lower stock values, which are entered by hand with journals
- for a registered company, whether the change history meets the audit trail rule

It makes **no e-invoices (IRN) and no e-way bills**, and it **files nothing** with the government. One person uses a company at a time.

## Run it

```
node build.mjs        # makes dist/, the finished web app. Nothing to install.
sh pack.sh out        # the desktop program's folder, for Electron
sh installer.sh out   # the Windows installer, made on Linux with nsis (npm i --no-save resedit@3 first)
```

In the Hub: copy `dist/` to the Hub's `apps/accounts/`.

## Tests

- `node test/books.mjs`: worked examples, and random entries checked by a second, separate calculation. `SEED=5 ROUNDS=20 SIZE=400` makes other ones.
- `node test/rows.mjs`: rows as Excel copies them, made into entries, and checked by a second calculation.
- With `ELECTRON` and `APP` (from pack.sh) set: `test/sheets.mjs` (the menu, the F keys, cells, paste, undo), `test/hands.mjs` (keys and clicks, PDF, Excel, a power failure, an altered file), `test/phone.mjs` (360 pixels wide), `test/assistant.mjs` (the assistant and a pretend AI model), and with `HUB` set `test/hub.mjs`.

## Where things are

`web/brand.js` holds the name, in one place. `web/books.js` is the bookkeeping, without a screen. `web/reports.js` makes every report. `web/sheet.js` is the grid of cells, `web/rows.js` turns pasted rows into entries, `web/sheets.js` is the pages that do it. `web/paper.js` is the printed invoice. `web/store.js` and `shell/books-files.mjs` keep the files. `UPSTREAM.md` says which rules were read where. `openair/` is a copy of [`apps/shared`](../shared): change it there, then run `sh openair/update.sh`.

---

Part of [TheOpenAir](../../README.md#theopenair-every-app), the community version, by Timidlly. [All the apps](../../README.md#theopenair-every-app) · [Licences](../../LICENSES.md) · [The code all apps share](../shared/README.md)
