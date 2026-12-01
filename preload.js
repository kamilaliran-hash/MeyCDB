const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("meycdb", {
  savePDF: (html, filename) => ipcRenderer.invoke("save-pdf", { html, filename })
});
