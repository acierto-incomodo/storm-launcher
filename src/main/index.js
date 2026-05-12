const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron')
const { autoUpdater } = require('electron-updater')
const path = require('path')
const Store = require('electron-store').default

// ─── Store (configuración persistente) ───────────────────────────────────────
const store = new Store({
  schema: {
    profiles: { type: 'array', default: [] },
    accounts: { type: 'array', default: [] },
    activeProfile: { type: 'string', default: '' },
    activeAccount: { type: 'string', default: '' },
    settings: {
      type: 'object',
      default: {
        javaPath: '',
        minMemory: 1024,
        maxMemory: 2048,
        gameDir: '',
        closeOnLaunch: false,
        checkUpdates: true
      }
    }
  }
})

let mainWindow = null
const isDev = process.argv.includes('--dev')

// ─── Crear ventana principal ──────────────────────────────────────────────────
function createWindow () {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 700,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    transparent: false,
    backgroundColor: '#0f1117',
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
    icon: path.join(__dirname, '../../assets/icon.png'),
    show: false
  })

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
    if (isDev) mainWindow.webContents.openDevTools()
  })

  mainWindow.on('closed', () => { mainWindow = null })
}

// ─── App lifecycle ────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  createWindow()
  if (!isDev) setupAutoUpdater()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

// ─── Auto-updater ─────────────────────────────────────────────────────────────
function setupAutoUpdater () {
  autoUpdater.checkForUpdatesAndNotify()

  autoUpdater.on('update-available', (info) => {
    mainWindow?.webContents.send('update-available', info)
  })

  autoUpdater.on('update-downloaded', (info) => {
    mainWindow?.webContents.send('update-downloaded', info)
  })

  autoUpdater.on('download-progress', (progress) => {
    mainWindow?.webContents.send('update-progress', progress)
  })
}

// ─── IPC: Ventana ─────────────────────────────────────────────────────────────
ipcMain.on('window-minimize', () => mainWindow?.minimize())
ipcMain.on('window-maximize', () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize()
  else mainWindow?.maximize()
})
ipcMain.on('window-close', () => mainWindow?.close())
ipcMain.on('update-install', () => autoUpdater.quitAndInstall())

// ─── IPC: Store (config/perfiles/cuentas) ─────────────────────────────────────
ipcMain.handle('store-get', (_, key) => store.get(key))
ipcMain.handle('store-set', (_, key, value) => { store.set(key, value); return true })
ipcMain.handle('store-delete', (_, key) => { store.delete(key); return true })

// ─── IPC: Sistema ─────────────────────────────────────────────────────────────
ipcMain.handle('pick-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  })
  return result.canceled ? null : result.filePaths[0]
})

ipcMain.handle('pick-file', async (_, filters) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: filters || []
  })
  return result.canceled ? null : result.filePaths[0]
})

ipcMain.handle('open-external', (_, url) => shell.openExternal(url))
ipcMain.handle('get-app-version', () => app.getVersion())
ipcMain.handle('get-user-data-path', () => app.getPath('userData'))
ipcMain.handle('get-home-path', () => app.getPath('home'))

// ─── IPC: Minecraft - Launch ──────────────────────────────────────────────────
ipcMain.handle('minecraft-launch', async (_, launchOptions) => {
  try {
    const { launch } = require('@xmcl/core')
    const process = await launch(launchOptions)

    process.on('error', (err) => {
      mainWindow?.webContents.send('game-error', err.message)
    })

    process.on('exit', (code) => {
      mainWindow?.webContents.send('game-exit', code)
      if (!mainWindow?.isVisible()) mainWindow?.show()
    })

    // Capturar stdout/stderr del juego
    process.stdout?.on('data', (data) => {
      mainWindow?.webContents.send('game-log', data.toString())
    })
    process.stderr?.on('data', (data) => {
      mainWindow?.webContents.send('game-log', data.toString())
    })

    return { success: true, pid: process.pid }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// ─── IPC: Minecraft - Install ─────────────────────────────────────────────────
ipcMain.handle('minecraft-install', async (_, { version, gameDir }) => {
  try {
    const { MinecraftVersion, installMinecraft } = require('@xmcl/installer')

    const resolved = await MinecraftVersion.getAndCheckLocalFiles(version, gameDir)
    const task = installMinecraft(resolved, gameDir)

    task.on('progress', (prog) => {
      mainWindow?.webContents.send('install-progress', {
        type: 'minecraft',
        progress: prog.progress,
        total: prog.total,
        file: prog.from
      })
    })

    await task

    return { success: true }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

ipcMain.handle('get-minecraft-versions', async () => {
  try {
    const { getVersionList } = require('@xmcl/installer')
    const list = await getVersionList()
    return { success: true, versions: list.versions }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// ─── IPC: Forge / Fabric install ─────────────────────────────────────────────
ipcMain.handle('install-forge', async (_, { minecraftVersion, forgeVersion, gameDir }) => {
  try {
    const { installForge, getForgeVersionList } = require('@xmcl/installer')

    let version = forgeVersion
    if (!version) {
      const list = await getForgeVersionList({ mcversion: minecraftVersion })
      version = list.find(v => v.latest || v.recommended) || list[0]
    }

    const task = installForge(version, gameDir)
    task.on('progress', (prog) => {
      mainWindow?.webContents.send('install-progress', {
        type: 'forge',
        progress: prog.progress,
        total: prog.total
      })
    })

    await task
    return { success: true }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

ipcMain.handle('install-fabric', async (_, { minecraftVersion, fabricVersion, gameDir }) => {
  try {
    const { installFabric, getFabricLoaderArtifact } = require('@xmcl/installer')

    const loader = fabricVersion
      ? { version: fabricVersion }
      : await getFabricLoaderArtifact(minecraftVersion)

    const task = installFabric(loader, gameDir)
    task.on('progress', (prog) => {
      mainWindow?.webContents.send('install-progress', {
        type: 'fabric',
        progress: prog.progress,
        total: prog.total
      })
    })

    await task
    return { success: true }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// ─── IPC: Java auto-detect ────────────────────────────────────────────────────
ipcMain.handle('find-java', async () => {
  try {
    const { JavaVersion } = require('@xmcl/core')
    const javas = await JavaVersion.scanLocalJava([])
    return { success: true, javas }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// ─── IPC: Mods - Modrinth ─────────────────────────────────────────────────────
ipcMain.handle('modrinth-search', async (_, { query, gameVersion, loaders, limit, offset }) => {
  try {
    const { ModrinthV2Client } = require('@xmcl/modrinth')
    const client = new ModrinthV2Client()
    const facets = []
    if (gameVersion) facets.push([`versions:${gameVersion}`])
    if (loaders?.length) facets.push(loaders.map(l => `categories:${l}`))
    facets.push(['project_type:mod'])

    const result = await client.searchProjects({
      query,
      facets,
      limit: limit || 20,
      offset: offset || 0
    })
    return { success: true, ...result }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

ipcMain.handle('modrinth-get-versions', async (_, { projectId, gameVersion, loaders }) => {
  try {
    const { ModrinthV2Client } = require('@xmcl/modrinth')
    const client = new ModrinthV2Client()
    const versions = await client.getProjectVersions(projectId, {
      game_versions: gameVersion ? [gameVersion] : undefined,
      loaders: loaders || undefined
    })
    return { success: true, versions }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// ─── IPC: Mods - CurseForge ───────────────────────────────────────────────────
ipcMain.handle('curseforge-search', async (_, { query, gameVersion, modLoaderType, limit, index }) => {
  try {
    const { CurseforgeV1Client } = require('@xmcl/curseforge')
    const apiKey = store.get('settings.curseforgeApiKey') || ''
    if (!apiKey) return { success: false, error: 'CurseForge API key not set' }

    const client = new CurseforgeV1Client(apiKey)
    const result = await client.searchMods({
      gameId: 432, // Minecraft
      searchFilter: query,
      gameVersion,
      modLoaderType,
      pageSize: limit || 20,
      index: index || 0
    })
    return { success: true, ...result }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// ─── IPC: Descargar mod ───────────────────────────────────────────────────────
ipcMain.handle('download-mod', async (_, { url, dest, filename }) => {
  try {
    const { download } = require('@xmcl/file-transfer')
    const fs = require('fs')
    const path = require('path')

    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true })

    const filePath = path.join(dest, filename)
    const task = download({ url, destination: filePath })

    task.on('progress', (prog) => {
      mainWindow?.webContents.send('download-progress', {
        filename,
        progress: prog.progress,
        total: prog.total
      })
    })

    await task
    return { success: true, path: filePath }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// ─── IPC: Leer mods instalados ────────────────────────────────────────────────
ipcMain.handle('read-installed-mods', async (_, modsDir) => {
  try {
    const { readModMetaData } = require('@xmcl/mod-parser')
    const fs = require('fs')
    const path = require('path')

    if (!fs.existsSync(modsDir)) return { success: true, mods: [] }

    const files = fs.readdirSync(modsDir).filter(f => f.endsWith('.jar'))
    const mods = []

    for (const file of files) {
      try {
        const meta = await readModMetaData(path.join(modsDir, file))
        mods.push({ file, meta })
      } catch {
        mods.push({ file, meta: null })
      }
    }

    return { success: true, mods }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// ─── IPC: Auth ────────────────────────────────────────────────────────────────
ipcMain.handle('auth-offline', (_, username) => {
  try {
    const { offline } = require('@xmcl/user')
    const profile = offline(username)
    return { success: true, profile }
  } catch (err) {
    return { success: false, error: err.message }
  }
})
