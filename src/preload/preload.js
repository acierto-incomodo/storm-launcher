const { contextBridge, ipcRenderer } = require('electron')

// ─── API expuesta al renderer (contextIsolation safe) ─────────────────────────
contextBridge.exposeInMainWorld('launcher', {

  // Ventana
  window: {
    minimize: () => ipcRenderer.send('window-minimize'),
    maximize: () => ipcRenderer.send('window-maximize'),
    close: () => ipcRenderer.send('window-close')
  },

  // Store
  store: {
    get: (key) => ipcRenderer.invoke('store-get', key),
    set: (key, value) => ipcRenderer.invoke('store-set', key, value),
    delete: (key) => ipcRenderer.invoke('store-delete', key)
  },

  // Sistema
  system: {
    pickDirectory: () => ipcRenderer.invoke('pick-directory'),
    pickFile: (filters) => ipcRenderer.invoke('pick-file', filters),
    openExternal: (url) => ipcRenderer.invoke('open-external', url),
    getAppVersion: () => ipcRenderer.invoke('get-app-version'),
    getUserDataPath: () => ipcRenderer.invoke('get-user-data-path'),
    getHomePath: () => ipcRenderer.invoke('get-home-path'),
    findJava: () => ipcRenderer.invoke('find-java')
  },

  // Minecraft
  minecraft: {
    launch: (opts) => ipcRenderer.invoke('minecraft-launch', opts),
    install: (opts) => ipcRenderer.invoke('minecraft-install', opts),
    getVersions: () => ipcRenderer.invoke('get-minecraft-versions'),
    installForge: (opts) => ipcRenderer.invoke('install-forge', opts),
    installFabric: (opts) => ipcRenderer.invoke('install-fabric', opts)
  },

  // Mods
  mods: {
    modrinthSearch: (opts) => ipcRenderer.invoke('modrinth-search', opts),
    modrinthGetVersions: (opts) => ipcRenderer.invoke('modrinth-get-versions', opts),
    curseforgeSearch: (opts) => ipcRenderer.invoke('curseforge-search', opts),
    downloadMod: (opts) => ipcRenderer.invoke('download-mod', opts),
    readInstalled: (dir) => ipcRenderer.invoke('read-installed-mods', dir)
  },

  // Auth
  auth: {
    offline: (username) => ipcRenderer.invoke('auth-offline', username)
  },

  // Eventos (listeners)
  on: (channel, callback) => {
    const validChannels = [
      'game-log', 'game-exit', 'game-error',
      'install-progress', 'download-progress',
      'update-available', 'update-downloaded', 'update-progress'
    ]
    if (validChannels.includes(channel)) {
      const subscription = (_, ...args) => callback(...args)
      ipcRenderer.on(channel, subscription)
      return () => ipcRenderer.removeListener(channel, subscription)
    }
  },

  // Updater
  updater: {
    installUpdate: () => ipcRenderer.send('update-install')
  }
})
