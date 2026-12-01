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
  },
  // Matter documents: <base>\<Client>\Matter Documents\<Matter No - Title>\file
  docs: {
    save: (client, matter, name, data) => ipcRenderer.invoke("md-save", { client, matter, name, data }),
    list: (client, matter) => ipcRenderer.invoke("md-list", { client, matter }),
    open: (client, matter, name) => ipcRenderer.invoke("md-open", { client, matter, name }),
    read: (client, matter, name) => ipcRenderer.invoke("md-read", { client, matter, name }),
    exists: (client, matter, name) => ipcRenderer.invoke("md-exists", { client, matter, name }),
    remove: (client, matter, name) => ipcRenderer.invoke("md-delete", { client, matter, name }),
    move: (client, matter, toClient, toMatter, name) => ipcRenderer.invoke("md-move", { client, matter, toClient, toMatter, name }),
    relocate: (client, matter, toClient, toMatter) => ipcRenderer.invoke("md-relocate", { client, matter, toClient, toMatter }),
    openFolder: (client, matter) => ipcRenderer.invoke("md-folder", { client, matter }),
    trashFolder: (client, matter) => ipcRenderer.invoke("md-trash-folder", { client, matter })
  }
});
