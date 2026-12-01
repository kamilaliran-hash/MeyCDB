# MeyCDB (MCDB)

Offline client, matter/job, document and billing database for law firms.

**Developer: Kamil**

## Features
- **Clients**: individual or company, IC / passport / SSM no., contacts, address, notes, auto client no. (C00001…)
- **Matters / jobs** per client: auto matter no. (ML/2026/0001), type (conveyancing, litigation, probate…), status, lawyer/clerk, other party & counsel, court/case no., next hearing/deadline, fee / received / balance
- **Documents** per matter: drag-and-drop upload (PDF, Word, Excel, scans…), category (auto-guessed from file name), document date, description, tags, uploaded-by, automatic version numbers, open / save / move to another matter
- **Activity trail** per matter: every upload, status change, edit and note is time-stamped
- **Global search** across clients, matters and documents (name, IC, case no., description, tags)
- Dashboard with upcoming dates, recent uploads and active matters
- **Quotations** per client (optionally linked to a matter): professional fees + disbursements, discount, Service Tax (SST, default 8%), validity date, status, one-click **Convert to Invoice**
- **Invoices**: auto numbering (INV/2026/0001), due dates, record payments (partial or full), Paid/Partially Paid/Overdue tracking, receipts per payment
- **PDF export** of quotations, (tax) invoices and official receipts on your firm letterhead (logo, address, SST no., bank details, amount in words)
- **Matter documents saved as real files** in `<Client>\Matter Documents\<Matter No - Title>\` (older documents are moved there automatically; files copied into the folder in Explorer appear in the app); 📂 Open folder on every upload area
- **Client reference files**: drag PDFs into the Matters, Quotations or Invoices section of a client; saved to `Documents\MeyCDB Client Files\<Client No - Name>\<Section>\`; click to open, ✕ to delete (Recycle Bin); folder location changeable in Settings
- **Admin password**: created on first launch, required every time the app opens, changeable in Settings; Lock button in the sidebar; 30-second lockout after 5 wrong attempts
- full backup/restore (.meycdb file includes all documents), CSV export, print

## Use straight away
Open `app/index.html` in Chrome or Edge. Data is saved in that browser on that PC.

## Build the Windows EXE + installer (GitHub)
1. Push this folder to a new GitHub repo (e.g. `kamilaliran-hash/MeyCDB`).
2. GitHub → **Actions** → *Build MeyCDB for Windows* runs automatically (or click **Run workflow**).
3. Download the **MeyCDB-Windows** artifact: `MeyCDB-Setup-1.0.0.exe` (installer) and `MeyCDB-1.0.0-portable.exe`.

Or locally on Windows: `npm install` then `npm run dist` (output in `dist/`).

In the desktop app, data lives in `%APPDATA%\MeyCDB`. Note: data in the browser version and the EXE are separate — use Export/Restore backup to move between them.
