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
    backgroundColor: "#f4f5f8",
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, "preload.js") }
  });
  win.loadFile(path.join(__dirname, "app", "index.html"));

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
