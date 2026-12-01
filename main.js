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
  // Windows: after another app / file dialog had focus, make sure keystrokes go to the page again.
  win.on("focus", () => { if (!win.webContents.isFocused()) win.webContents.focus(); });
  win.on("restore", () => win.webContents.focus());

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
    win.webContents.focus();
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
  win.webContents.focus();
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

// ---------------- Matter documents on disk ----------------
// <base>\<C00001 - Client>\Matter Documents\<ML-2026-0001 - Title>\file.pdf
const mKey = m => clean(String(m.matterNo || "").replace(/[\/\\]/g, "-")) || "MATTER";
function matterDir(client, matter, create = true) {
  const parent = path.join(clientDir(client), "Matter Documents");
  fs.mkdirSync(parent, { recursive: true });
  const key = mKey(matter);
  const hit = fs.readdirSync(parent, { withFileTypes: true }).find(d => d.isDirectory() && (d.name === key || d.name.startsWith(key + " ")));
  const dir = path.join(parent, hit ? hit.name : (matter.title ? `${key} - ${clean(matter.title).slice(0, 50)}` : key));
  if (create) fs.mkdirSync(dir, { recursive: true });
  return dir;
}
function mdFile(client, matter, name, mustExist = true) {
  const dir = matterDir(client, matter), f = path.join(dir, path.basename(String(name)));
  if (path.dirname(f) !== dir) throw new Error("Bad file name");
  if (mustExist && !fs.existsSync(f)) throw new Error("File not found — it may have been moved or deleted in Windows Explorer.");
  return f;
}
function uniqueIn(dir, name) {
  let base = clean(path.basename(String(name))) || "file", ext = path.extname(base), stem = base.slice(0, base.length - ext.length), n = 1;
  let f = path.join(dir, base);
  while (fs.existsSync(f)) f = path.join(dir, `${stem} (${n++})${ext}`);
  return f;
}
const listDir = dir => fs.readdirSync(dir, { withFileTypes: true })
  .filter(d => d.isFile() && !d.name.startsWith("~$") && !/^(desktop\.ini|Thumbs\.db|\.DS_Store)$/i.test(d.name))
  .map(d => { const st = fs.statSync(path.join(dir, d.name)); return { name: d.name, size: st.size, mtime: st.mtime.toISOString() }; });
ipcMain.handle("md-save", (_e, { client, matter, name, data }) => {
  const f = uniqueIn(matterDir(client, matter), name);
  fs.writeFileSync(f, Buffer.from(data));
  return path.basename(f);
});
ipcMain.handle("md-list", (_e, { client, matter }) => listDir(matterDir(client, matter)));
ipcMain.handle("md-open", async (_e, { client, matter, name }) => { const err = await shell.openPath(mdFile(client, matter, name)); if (err) throw new Error(err); return true; });
ipcMain.handle("md-read", (_e, { client, matter, name }) => { const b = fs.readFileSync(mdFile(client, matter, name)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); });
ipcMain.handle("md-exists", (_e, { client, matter, name }) => { try { mdFile(client, matter, name); return true; } catch { return false; } });
ipcMain.handle("md-delete", async (_e, { client, matter, name }) => {
  let f; try { f = mdFile(client, matter, name); } catch { return true; }  // already gone
  try { await shell.trashItem(f); } catch { fs.unlinkSync(f); }
  return true;
});
ipcMain.handle("md-move", (_e, { client, matter, toClient, toMatter, name }) => {
  const src = mdFile(client, matter, name), dst = uniqueIn(matterDir(toClient, toMatter), name);
  fs.renameSync(src, dst);
  return path.basename(dst);
});
// matter moved to another client or renumbered: move/rename its whole folder
ipcMain.handle("md-relocate", (_e, { client, matter, toClient, toMatter }) => {
  const src = matterDir(client, matter, false);
  if (!fs.existsSync(src)) return false;
  const parent = path.join(clientDir(toClient), "Matter Documents"); fs.mkdirSync(parent, { recursive: true });
  const key = mKey(toMatter), want = toMatter.title ? `${key} - ${clean(toMatter.title).slice(0, 50)}` : key;
  let dst = path.join(parent, want), n = 1;
  if (path.resolve(dst) === path.resolve(src)) return true;
  while (fs.existsSync(dst)) dst = path.join(parent, `${want} (${n++})`);
  fs.renameSync(src, dst);
  return true;
});
ipcMain.handle("md-folder", async (_e, { client, matter }) => { await shell.openPath(matterDir(client, matter)); return true; });
ipcMain.handle("md-trash-folder", async (_e, { client, matter }) => {
  const d = matterDir(client, matter, false);
  if (fs.existsSync(d)) { try { await shell.trashItem(d); } catch {} }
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
