# MeyCDB (MCDB)

Offline client, matter/job and document records for law firms. Developer: Kamil.

## Features
- **Clients**: individual or company, IC / passport / SSM no., contacts, address, notes, auto client no. (C00001…)
- **Matters / jobs** per client: auto matter no. (ML/2026/0001), type (conveyancing, litigation, probate…), status, lawyer/clerk, other party & counsel, court/case no., next hearing/deadline, fee / received / balance
- **Documents** per matter: drag-and-drop upload (PDF, Word, Excel, scans…), category (auto-guessed from file name), document date, description, tags, uploaded-by, automatic version numbers, open / save / move to another matter
- **Activity trail** per matter: every upload, status change, edit and note is time-stamped
- **Global search** across clients, matters and documents (name, IC, case no., description, tags)
- Dashboard with upcoming dates, recent uploads and active matters
- PIN lock, full backup/restore (.meycdb file includes all documents), CSV export, print

## Use straight away
Open `app/index.html` in Chrome or Edge. Data is saved in that browser on that PC.

## Build the Windows EXE + installer (GitHub)
1. Push this folder to a new GitHub repo (e.g. `kamilaliran-hash/MeyCDB`).
2. GitHub → **Actions** → *Build MeyCDB for Windows* runs automatically (or click **Run workflow**).
3. Download the **MeyCDB-Windows** artifact: `MeyCDB-Setup-1.0.0.exe` (installer) and `MeyCDB-1.0.0-portable.exe`.

Or locally on Windows: `npm install` then `npm run dist` (output in `dist/`).

In the desktop app, data lives in `%APPDATA%\MeyCDB`. Note: data in the browser version and the EXE are separate — use Export/Restore backup to move between them.
