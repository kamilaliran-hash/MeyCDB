const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("meycdb", {
  savePDF: (html, filename) => ipcRenderer.invoke("save-pdf", { html, filename }),
  // Client reference files stored on disk: <base>\<ClientNo - Name>\<Section>\file.pdf
  files: {
    list: (client, section) => ipcRenderer.invoke("cf-list", { client, section }),
    save: (client, section, name, data) => ipcRenderer.invoke("cf-save", { client, section, name, data }),
    open: (client, section, name) => ipcRenderer.invoke("cf-open", { client, section, name }),
    remove: (client, section, name) => ipcRenderer.invoke("cf-delete", { client, section, name }),
    openFolder: (client, section) => ipcRenderer.invoke("cf-folder", { client, section }),
    getBase: () => ipcRenderer.invoke("cf-base"),
    chooseBase: () => ipcRenderer.invoke("cf-choose-base")
  }
});
