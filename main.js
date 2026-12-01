// MeyCDB — Electron shell. Data lives in %APPDATA%\MeyCDB (IndexedDB), offline.
const { app, BrowserWindow, Menu, shell } = require("electron");
const path = require("path");

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1300, height: 820, minWidth: 900, minHeight: 600,
    title: "MeyCDB",
    icon: path.join(__dirname, "build", "icon.png"),
    backgroundColor: "#f4f5f8",
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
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

app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "File", submenu: [{ role: "reload", label: "Refresh" }, { type: "separator" }, { role: "quit", label: "Exit" }] },
    { label: "View", submenu: [{ role: "zoomIn" }, { role: "zoomOut" }, { role: "resetZoom" }, { role: "togglefullscreen" }] },
    { label: "Help", submenu: [{ label: "About MeyCDB", click: () => require("electron").dialog.showMessageBox(win, { title: "About", message: "MeyCDB v" + app.getVersion(), detail: "Offline client, matter & document records for law firms.\nData folder: " + app.getPath("userData") }) }] }
  ]));
  createWindow();
});
app.on("window-all-closed", () => app.quit());
