// MeyCDB — Electron shell. Data lives in %APPDATA%\MeyCDB (IndexedDB), offline.
const { app, BrowserWindow, Menu, shell, ipcMain, dialog } = require("electron");
const fs = require("fs");
const os = require("os");
const path = require("path");

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1300, height: 820, minWidth: 900, minHeight: 600,
    title: "MeyCDB",
    icon: path.join(__dirname, "build", "icon.png"),
    backgroundColor: "#14213d",   // matches the login screen, so no white flash
    show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, "preload.js") }
  });
  win.loadFile(path.join(__dirname, "app", "index.html"));
  win.once("ready-to-show", () => { win.show(); win.focus(); });

  // Open PDFs/images (blob: URLs) in a child viewer window; external links in the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("blob:")) {
      return { action: "allow", overrideBrowserWindowOptions: { width: 1000, height: 800, autoHideMenuBar: true, title: "MeyCDB — Document viewer" } };
    }
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("file:")) e.preventDefault(); });
}

// Render quotation / invoice / receipt HTML to a real PDF and let the user choose where to save it.
ipcMain.handle("save-pdf", async (_e, { html, filename }) => {
  const tmp = path.join(os.tmpdir(), "meycdb-print-" + Date.now() + ".html");
  fs.writeFileSync(tmp, html, "utf8");
  const pw = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
  try {
    await pw.loadFile(tmp);
    const pdf = await pw.webContents.printToPDF({ pageSize: "A4", printBackground: true, preferCSSPageSize: true });
    const res = await dialog.showSaveDialog(win, {
      title: "Save PDF", defaultPath: path.join(app.getPath("documents"), filename || "document.pdf"),
      filters: [{ name: "PDF", extensions: ["pdf"] }]
    });
    if (res.canceled || !res.filePath) return { saved: false };
    fs.writeFileSync(res.filePath, pdf);
    shell.openPath(res.filePath);
    return { saved: true, path: res.filePath };
  } finally {
    pw.destroy(); fs.unlink(tmp, () => {});
  }
});

// ---------------- Client file folders ----------------
const SECTIONS = { matters: "Matters", quotations: "Quotations", invoices: "Invoices" };
const cfgFile = () => path.join(app.getPath("userData"), "config.json");
function readCfg() { try { return JSON.parse(fs.readFileSync(cfgFile(), "utf8")); } catch { return {}; } }
function writeCfg(c) { fs.writeFileSync(cfgFile(), JSON.stringify(c, null, 2)); }
function baseDir() {
  const b = readCfg().clientFilesDir || path.join(app.getPath("documents"), "MeyCDB Client Files");
  fs.mkdirSync(b, { recursive: true });
  return b;
}
const clean = s => String(s || "").replace(/[<>:"/\\|?*\x00-\x1f]/g, "").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "").slice(0, 80);
// Folder is found by client number so it survives a client being renamed.
function clientDir(client) {
  const base = baseDir(), no = clean(client.clientNo) || "C00000";
  const hit = fs.readdirSync(base, { withFileTypes: true }).find(d => d.isDirectory() && (d.name === no || d.name.startsWith(no + " ")));
  const dir = path.join(base, hit ? hit.name : `${no} - ${clean(client.name) || "Client"}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
function sectionDir(client, section) {
  if (!SECTIONS[section]) throw new Error("Bad section");
  const d = path.join(clientDir(client), SECTIONS[section]);
  fs.mkdirSync(d, { recursive: true });
  return d;
}
function filePath(client, section, name) {
  const dir = sectionDir(client, section), f = path.join(dir, path.basename(String(name)));
  if (path.dirname(f) !== dir) throw new Error("Bad file name");
  if (!fs.existsSync(f)) throw new Error("File not found — it may have been moved or deleted in Windows Explorer.");
  return f;
}
ipcMain.handle("cf-base", () => baseDir());
ipcMain.handle("cf-choose-base", async () => {
  const r = await dialog.showOpenDialog(win, { title: "Choose folder for client files", defaultPath: baseDir(), properties: ["openDirectory", "createDirectory"] });
  if (r.canceled || !r.filePaths[0]) return null;
  const c = readCfg(); c.clientFilesDir = r.filePaths[0]; writeCfg(c);
  return baseDir();
});
ipcMain.handle("cf-list", (_e, { client, section }) => {
  const dir = sectionDir(client, section);
  return fs.readdirSync(dir, { withFileTypes: true }).filter(d => d.isFile() && !d.name.startsWith("~$") && d.name !== "desktop.ini" && d.name !== "Thumbs.db")
    .map(d => { const st = fs.statSync(path.join(dir, d.name)); return { name: d.name, size: st.size, mtime: st.mtime.toISOString() }; })
    .sort((a, b) => b.mtime.localeCompare(a.mtime));
});
ipcMain.handle("cf-save", (_e, { client, section, name, data }) => {
  const dir = sectionDir(client, section);
  let base = clean(path.basename(String(name))) || "file", ext = path.extname(base), stem = base.slice(0, base.length - ext.length), n = 1, f;
  f = path.join(dir, base);
  while (fs.existsSync(f)) f = path.join(dir, `${stem} (${n++})${ext}`);
  fs.writeFileSync(f, Buffer.from(data));
  return path.basename(f);
});
ipcMain.handle("cf-open", async (_e, { client, section, name }) => {
  const err = await shell.openPath(filePath(client, section, name));
  if (err) throw new Error(err);
  return true;
});
ipcMain.handle("cf-delete", async (_e, { client, section, name }) => {
  const f = filePath(client, section, name);
  try { await shell.trashItem(f); } catch { fs.unlinkSync(f); }   // goes to Recycle Bin when possible
  return true;
});
ipcMain.handle("cf-folder", async (_e, { client, section }) => {
  await shell.openPath(!client ? baseDir() : section ? sectionDir(client, section) : clientDir(client));
  return true;
});

app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "File", submenu: [{ role: "reload", label: "Refresh" }, { type: "separator" }, { role: "quit", label: "Exit" }] },
    { label: "View", submenu: [{ role: "zoomIn" }, { role: "zoomOut" }, { role: "resetZoom" }, { role: "togglefullscreen" }] },
    { label: "Help", submenu: [{ label: "About MeyCDB", click: () => dialog.showMessageBox(win, { title: "About MeyCDB", icon: path.join(__dirname, "build", "icon.png"), message: "MeyCDB v" + app.getVersion(), detail: "Law firm client, matter, document & billing database.\n\nDeveloper: Kamil\n\nData folder: " + app.getPath("userData") }) }] }
  ]));
  createWindow();
});
app.on("window-all-closed", () => app.quit());
