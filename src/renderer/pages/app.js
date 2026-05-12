// ─── Utilidades globales ──────────────────────────────────────────────────────
const $ = (sel, ctx = document) => ctx.querySelector(sel)
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)]

function toast(msg, type = 'info') {
  const el = document.createElement('div')
  el.className = `toast toast-${type}`
  const icons = { info: 'ℹ️', success: '✅', error: '❌' }
  el.innerHTML = `<span>${icons[type] || ''}</span><span>${msg}</span>`
  document.getElementById('toast-container').appendChild(el)
  setTimeout(() => el.remove(), 4000)
}

function showModal(title, bodyHTML) {
  document.getElementById('modal-title').textContent = title
  document.getElementById('modal-body').innerHTML = bodyHTML
  document.getElementById('modal-overlay').classList.remove('hidden')
}

function hideModal() {
  document.getElementById('modal-overlay').classList.add('hidden')
  document.getElementById('modal-body').innerHTML = ''
}

function formatBytes(bytes) {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
}

function formatDownloads(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return n
}

// ─── Estado global ────────────────────────────────────────────────────────────
const State = {
  profiles: [],
  accounts: [],
  activeProfileId: null,
  activeAccountId: null,
  settings: {},
  gameRunning: false,
  consoleLogs: []
}

// ─── Navegación ───────────────────────────────────────────────────────────────
function navigate(page) {
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === page))
  $$('.page').forEach(p => p.classList.toggle('active', p.id === `page-${page}`))
  renderPage(page)
}

async function renderPage(page) {
  switch (page) {
    case 'home':     await renderHome(); break
    case 'profiles': await renderProfiles(); break
    case 'mods':     await renderMods(); break
    case 'accounts': await renderAccounts(); break
    case 'settings': await renderSettings(); break
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PÁGINA: HOME
// ─────────────────────────────────────────────────────────────────────────────
async function renderHome() {
  const el = document.getElementById('page-home')
  const profile = State.profiles.find(p => p.id === State.activeProfileId)
  const account = State.accounts.find(a => a.id === State.activeAccountId)
  const version = await window.launcher.store.get('appVersion') || '1.0.0'

  el.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title">Storm Launcher</div>
        <div class="page-subtitle">v${version}</div>
      </div>
    </div>

    <div style="display:grid; grid-template-columns: 1fr 320px; gap: 20px;">
      <!-- Panel izquierdo: lanzar -->
      <div class="card" style="display:flex; flex-direction:column; gap:20px;">
        <div>
          <div class="card-title" style="margin-bottom:12px;">Perfil activo</div>
          ${profile ? `
            <div class="list-item selected" style="cursor:default;">
              <div class="list-item-icon">📁</div>
              <div class="list-item-info">
                <div class="list-item-name">${profile.name}</div>
                <div class="list-item-desc">
                  Minecraft ${profile.minecraftVersion}
                  ${profile.loader ? ` · ${profile.loader} ${profile.loaderVersion || ''}` : ''}
                </div>
              </div>
              <span class="badge badge-blue">${profile.minecraftVersion}</span>
            </div>
          ` : `
            <div class="empty-state">
              <div class="empty-state-icon">📁</div>
              <div class="empty-state-text">No hay perfil activo</div>
              <button class="btn btn-secondary btn-sm mt-2" onclick="navigate('profiles')">Crear perfil</button>
            </div>
          `}
        </div>

        <div>
          <div class="card-title" style="margin-bottom:12px;">Cuenta activa</div>
          ${account ? `
            <div class="list-item selected" style="cursor:default;">
              <div class="list-item-icon">👤</div>
              <div class="list-item-info">
                <div class="list-item-name">${account.username}</div>
                <div class="list-item-desc">${account.type === 'offline' ? 'Cuenta offline' : 'Cuenta Microsoft'}</div>
              </div>
              <span class="badge ${account.type === 'offline' ? 'badge-yellow' : 'badge-green'}">
                ${account.type === 'offline' ? 'Offline' : 'Premium'}
              </span>
            </div>
          ` : `
            <div class="empty-state">
              <div class="empty-state-icon">👤</div>
              <div class="empty-state-text">No hay cuenta activa</div>
              <button class="btn btn-secondary btn-sm mt-2" onclick="navigate('accounts')">Añadir cuenta</button>
            </div>
          `}
        </div>

        <div id="launch-progress-wrap" class="hidden">
          <div class="progress-wrap"><div id="launch-progress-bar" class="progress-bar" style="width:0%"></div></div>
          <div class="progress-label"><span id="launch-progress-label">Instalando...</span><span id="launch-progress-pct">0%</span></div>
        </div>

        <div style="margin-top:auto; display:flex; gap:10px; align-items:center;">
          <button id="btn-launch" class="btn btn-success btn-lg" style="flex:1;" ${!profile || !account ? 'disabled' : ''}>
            ${State.gameRunning ? '⏹ Detener' : '▶ Jugar'}
          </button>
          <button class="btn btn-secondary" onclick="toggleConsole()" title="Ver logs">📋</button>
        </div>
      </div>

      <!-- Panel derecho: resumen -->
      <div style="display:flex; flex-direction:column; gap:14px;">
        <div class="card">
          <div class="card-title">Perfiles</div>
          <div style="font-size:28px; font-weight:700; color:var(--accent); margin-top:4px;">${State.profiles.length}</div>
          <div class="text-muted" style="font-size:12px;">perfiles configurados</div>
          <button class="btn btn-secondary btn-sm mt-2 w-full" onclick="navigate('profiles')">Gestionar</button>
        </div>
        <div class="card">
          <div class="card-title">Mods instalados</div>
          <div style="font-size:28px; font-weight:700; color:var(--green); margin-top:4px;" id="home-mod-count">–</div>
          <div class="text-muted" style="font-size:12px;">en perfil activo</div>
          <button class="btn btn-secondary btn-sm mt-2 w-full" onclick="navigate('mods')">Gestionar mods</button>
        </div>
        <div class="card">
          <div class="card-title">Estado</div>
          <div style="display:flex; align-items:center; gap:8px; margin-top:6px;">
            <div style="width:8px;height:8px;border-radius:50%;background:${State.gameRunning ? 'var(--green)' : 'var(--text-muted)'}"></div>
            <span style="font-size:13px;">${State.gameRunning ? 'Juego en ejecución' : 'Sin actividad'}</span>
          </div>
        </div>
      </div>
    </div>
  `

  // Botón lanzar
  document.getElementById('btn-launch')?.addEventListener('click', () => {
    if (State.gameRunning) stopGame()
    else launchGame()
  })

  // Contar mods del perfil activo
  if (profile) {
    const modsDir = `${profile.gameDir}/mods`
    const res = await window.launcher.mods.readInstalled(modsDir)
    const el2 = document.getElementById('home-mod-count')
    if (el2) el2.textContent = res.success ? res.mods.length : '–'
  }
}

// ─── Lanzar Minecraft ─────────────────────────────────────────────────────────
async function launchGame() {
  const profile = State.profiles.find(p => p.id === State.activeProfileId)
  const account = State.accounts.find(a => a.id === State.activeAccountId)
  if (!profile || !account) return

  const progressWrap = document.getElementById('launch-progress-wrap')
  const progressBar = document.getElementById('launch-progress-bar')
  const progressLabel = document.getElementById('launch-progress-label')
  const progressPct = document.getElementById('launch-progress-pct')
  const btnLaunch = document.getElementById('btn-launch')

  progressWrap?.classList.remove('hidden')
  if (btnLaunch) { btnLaunch.disabled = true; btnLaunch.textContent = '⏳ Preparando...' }

  // Escuchar progreso de instalación
  const removeProgress = window.launcher.on('install-progress', (data) => {
    const pct = data.total ? Math.round((data.progress / data.total) * 100) : 0
    if (progressBar) progressBar.style.width = pct + '%'
    if (progressPct) progressPct.textContent = pct + '%'
    if (progressLabel) progressLabel.textContent = `Instalando ${data.type}... ${data.file ? data.file.split('/').pop() : ''}`
  })

  // Instalar si es necesario
  progressLabel && (progressLabel.textContent = 'Verificando archivos...')
  const installRes = await window.launcher.minecraft.install({
    version: profile.minecraftVersion,
    gameDir: profile.gameDir
  })

  if (!installRes.success) {
    toast(`Error instalando: ${installRes.error}`, 'error')
    progressWrap?.classList.add('hidden')
    if (btnLaunch) { btnLaunch.disabled = false; btnLaunch.textContent = '▶ Jugar' }
    removeProgress?.()
    return
  }

  removeProgress?.()

  // Construir opciones de lanzamiento
  const settings = State.settings
  const launchOpts = {
    version: profile.minecraftVersion,
    gamePath: profile.gameDir,
    javaPath: settings.javaPath || 'java',
    maxMemory: settings.maxMemory || 2048,
    minMemory: settings.minMemory || 1024,
    accessToken: account.accessToken,
    username: account.username,
    uuid: account.uuid,
    userType: account.type === 'offline' ? 'offline' : 'msa'
  }

  progressLabel && (progressLabel.textContent = 'Iniciando juego...')
  const result = await window.launcher.minecraft.launch(launchOpts)

  if (!result.success) {
    toast(`Error al lanzar: ${result.error}`, 'error')
    progressWrap?.classList.add('hidden')
    if (btnLaunch) { btnLaunch.disabled = false; btnLaunch.textContent = '▶ Jugar' }
    return
  }

  State.gameRunning = true
  progressWrap?.classList.add('hidden')
  if (btnLaunch) { btnLaunch.disabled = false; btnLaunch.textContent = '⏹ Detener' }
  toast('¡Minecraft iniciado!', 'success')

  if (settings.closeOnLaunch) window.launcher.window.minimize()

  // Escuchar salida del juego
  window.launcher.on('game-exit', (code) => {
    State.gameRunning = false
    toast(`Juego cerrado (código ${code})`, 'info')
    renderHome()
  })

  window.launcher.on('game-log', (line) => {
    State.consoleLogs.push(line)
    const output = document.getElementById('console-output')
    if (output) {
      output.textContent += line
      output.scrollTop = output.scrollHeight
    }
  })
}

function stopGame() { /* No hay API para kill, se hace desde el OS */ }

function toggleConsole() {
  document.getElementById('game-console')?.classList.toggle('hidden')
}

// ─────────────────────────────────────────────────────────────────────────────
// PÁGINA: PERFILES
// ─────────────────────────────────────────────────────────────────────────────
async function renderProfiles() {
  const el = document.getElementById('page-profiles')

  el.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title">Perfiles</div>
        <div class="page-subtitle">${State.profiles.length} perfiles configurados</div>
      </div>
      <button class="btn btn-primary" onclick="showCreateProfileModal()">+ Nuevo perfil</button>
    </div>

    <div style="display:flex; flex-direction:column; gap:10px;" id="profiles-list">
      ${State.profiles.length === 0 ? `
        <div class="empty-state">
          <div class="empty-state-icon">📁</div>
          <div class="empty-state-text">No hay perfiles. ¡Crea uno para empezar!</div>
        </div>
      ` : State.profiles.map(p => `
        <div class="list-item ${p.id === State.activeProfileId ? 'selected' : ''}" onclick="setActiveProfile('${p.id}')">
          <div class="list-item-icon">📁</div>
          <div class="list-item-info">
            <div class="list-item-name">${p.name}</div>
            <div class="list-item-desc">
              Minecraft ${p.minecraftVersion}
              ${p.loader ? ` · ${p.loader} ${p.loaderVersion || ''}` : ' · Vanilla'}
              · ${p.gameDir}
            </div>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            ${p.id === State.activeProfileId ? '<span class="badge badge-green">Activo</span>' : ''}
            <button class="btn btn-secondary btn-sm" onclick="event.stopPropagation(); showEditProfileModal('${p.id}')">Editar</button>
            <button class="btn btn-danger btn-sm" onclick="event.stopPropagation(); deleteProfile('${p.id}')">Eliminar</button>
          </div>
        </div>
      `).join('')}
    </div>
  `
}

async function showCreateProfileModal() {
  const versions = await window.launcher.minecraft.getVersions()
  const versionList = versions.success
    ? versions.versions.filter(v => v.type === 'release').slice(0, 30)
    : []

  showModal('Nuevo perfil', `
    <div class="form-group">
      <label class="form-label">Nombre del perfil</label>
      <input class="form-input" id="pf-name" type="text" placeholder="Mi perfil" />
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Versión de Minecraft</label>
        <select class="form-input" id="pf-version">
          ${versionList.map(v => `<option value="${v.id}">${v.id}</option>`).join('')}
          ${!versionList.length ? '<option value="1.20.1">1.20.1</option>' : ''}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Mod loader</label>
        <select class="form-input" id="pf-loader">
          <option value="">Vanilla</option>
          <option value="forge">Forge</option>
          <option value="fabric">Fabric</option>
          <option value="quilt">Quilt</option>
        </select>
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Directorio del juego</label>
      <div style="display:flex; gap:8px;">
        <input class="form-input" id="pf-dir" type="text" placeholder="Ruta..." style="flex:1;" readonly />
        <button class="btn btn-secondary" onclick="pickProfileDir()">Seleccionar</button>
      </div>
      <span class="form-hint">Deja vacío para usar el directorio por defecto</span>
    </div>
    <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:8px;">
      <button class="btn btn-secondary" onclick="hideModal()">Cancelar</button>
      <button class="btn btn-primary" onclick="createProfile()">Crear perfil</button>
    </div>
  `)
}

async function pickProfileDir() {
  const dir = await window.launcher.system.pickDirectory()
  if (dir) document.getElementById('pf-dir').value = dir
}

async function createProfile() {
  const name = document.getElementById('pf-name')?.value.trim()
  const version = document.getElementById('pf-version')?.value
  const loader = document.getElementById('pf-loader')?.value
  let gameDir = document.getElementById('pf-dir')?.value.trim()

  if (!name || !version) { toast('Nombre y versión son obligatorios', 'error'); return }

  if (!gameDir) {
    const home = await window.launcher.system.getHomePath()
    const userData = await window.launcher.system.getUserDataPath()
    gameDir = `${userData}/profiles/${name.replace(/\s+/g, '_')}`
  }

  const profile = {
    id: crypto.randomUUID(),
    name,
    minecraftVersion: version,
    loader: loader || null,
    loaderVersion: null,
    gameDir,
    createdAt: Date.now()
  }

  State.profiles.push(profile)
  await window.launcher.store.set('profiles', State.profiles)

  if (!State.activeProfileId) {
    State.activeProfileId = profile.id
    await window.launcher.store.set('activeProfile', profile.id)
  }

  hideModal()
  toast(`Perfil "${name}" creado`, 'success')
  renderProfiles()
}

async function deleteProfile(id) {
  State.profiles = State.profiles.filter(p => p.id !== id)
  await window.launcher.store.set('profiles', State.profiles)
  if (State.activeProfileId === id) {
    State.activeProfileId = State.profiles[0]?.id || null
    await window.launcher.store.set('activeProfile', State.activeProfileId || '')
  }
  toast('Perfil eliminado', 'info')
  renderProfiles()
}

async function setActiveProfile(id) {
  State.activeProfileId = id
  await window.launcher.store.set('activeProfile', id)
  renderProfiles()
  toast('Perfil activo cambiado', 'success')
}

function showEditProfileModal(id) {
  const p = State.profiles.find(x => x.id === id)
  if (!p) return
  showModal(`Editar: ${p.name}`, `
    <div class="form-group">
      <label class="form-label">Nombre</label>
      <input class="form-input" id="ep-name" type="text" value="${p.name}" />
    </div>
    <div class="form-group">
      <label class="form-label">Memoria máxima (MB)</label>
      <input class="form-input" id="ep-mem" type="number" value="${p.maxMemory || 2048}" />
    </div>
    <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:8px;">
      <button class="btn btn-secondary" onclick="hideModal()">Cancelar</button>
      <button class="btn btn-primary" onclick="saveEditProfile('${id}')">Guardar</button>
    </div>
  `)
}

async function saveEditProfile(id) {
  const profile = State.profiles.find(p => p.id === id)
  if (!profile) return
  profile.name = document.getElementById('ep-name')?.value.trim() || profile.name
  profile.maxMemory = parseInt(document.getElementById('ep-mem')?.value) || profile.maxMemory
  await window.launcher.store.set('profiles', State.profiles)
  hideModal()
  toast('Perfil actualizado', 'success')
  renderProfiles()
}

// ─────────────────────────────────────────────────────────────────────────────
// PÁGINA: MODS
// ─────────────────────────────────────────────────────────────────────────────
let modsTab = 'browse' // 'browse' | 'installed'
let modsSource = 'modrinth' // 'modrinth' | 'curseforge'
let modsQuery = ''
let modsResults = []
let modsLoading = false

async function renderMods() {
  const profile = State.profiles.find(p => p.id === State.activeProfileId)
  const el = document.getElementById('page-mods')

  el.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title">Mods</div>
        <div class="page-subtitle">${profile ? `Perfil: ${profile.name} · MC ${profile.minecraftVersion}` : 'Selecciona un perfil primero'}</div>
      </div>
      <div style="display:flex; gap:8px;">
        <button class="btn ${modsTab === 'browse' ? 'btn-primary' : 'btn-secondary'}" onclick="setModsTab('browse')">Explorar</button>
        <button class="btn ${modsTab === 'installed' ? 'btn-primary' : 'btn-secondary'}" onclick="setModsTab('installed')">Instalados</button>
      </div>
    </div>

    ${!profile ? `<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-text">No hay perfil activo. <a onclick="navigate('profiles')">Crea uno</a>.</div></div>` : ''}

    ${profile && modsTab === 'browse' ? renderModsBrowse() : ''}
    ${profile && modsTab === 'installed' ? `<div id="installed-mods-list"><div class="spinner"></div></div>` : ''}
  `

  if (profile && modsTab === 'installed') {
    await loadInstalledMods(profile)
  }
}

function renderModsBrowse() {
  return `
    <div class="card" style="margin-bottom:16px;">
      <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
        <div style="display:flex; border:1px solid var(--border); border-radius:var(--radius); overflow:hidden;">
          <button class="btn ${modsSource === 'modrinth' ? 'btn-primary' : 'btn-secondary'}" style="border-radius:0; border:none;" onclick="setModsSource('modrinth')">Modrinth</button>
          <button class="btn ${modsSource === 'curseforge' ? 'btn-primary' : 'btn-secondary'}" style="border-radius:0; border:none;" onclick="setModsSource('curseforge')">CurseForge</button>
        </div>
        <input class="form-input" id="mods-search-input" type="text" placeholder="Buscar mods..." value="${modsQuery}" style="flex:1; min-width:200px;" />
        <button class="btn btn-primary" onclick="searchMods()">Buscar</button>
      </div>
    </div>
    <div id="mods-results">
      ${modsLoading ? '<div class="empty-state"><div class="spinner"></div></div>' : ''}
      ${!modsLoading && modsResults.length === 0 ? '<div class="empty-state"><div class="empty-state-icon">🔍</div><div class="empty-state-text">Busca mods arriba</div></div>' : ''}
      ${!modsLoading && modsResults.length > 0 ? renderModsGrid(modsResults) : ''}
    </div>
  `
}

function renderModsGrid(mods) {
  return `<div class="mods-grid">${mods.map(mod => `
    <div class="mod-card" onclick="showModDetails('${mod.project_id || mod.id}')">
      <div class="mod-card-header">
        <div class="mod-card-icon">
          ${mod.icon_url ? `<img src="${mod.icon_url}" alt="" onerror="this.parentElement.textContent='🔧'" />` : '🔧'}
        </div>
        <div>
          <div class="mod-card-name">${mod.title}</div>
          <div class="mod-card-author">${mod.author || mod.team || ''}</div>
        </div>
      </div>
      <div class="mod-card-desc">${mod.description}</div>
      <div class="mod-card-footer">
        <div class="mod-card-stats">
          <span>⬇ ${formatDownloads(mod.downloads)}</span>
          <span>❤ ${formatDownloads(mod.follows || mod.thumbsUpCount || 0)}</span>
        </div>
        <button class="btn btn-primary btn-sm" onclick="event.stopPropagation(); installMod('${mod.project_id || mod.id}')">
          Instalar
        </button>
      </div>
    </div>
  `).join('')}</div>`
}

function setModsTab(tab) {
  modsTab = tab
  renderMods()
}

function setModsSource(src) {
  modsSource = src
  modsResults = []
  renderMods()
}

async function searchMods() {
  const input = document.getElementById('mods-search-input')
  modsQuery = input?.value.trim() || ''
  modsLoading = true
  renderMods()

  const profile = State.profiles.find(p => p.id === State.activeProfileId)

  let result
  if (modsSource === 'modrinth') {
    result = await window.launcher.mods.modrinthSearch({
      query: modsQuery,
      gameVersion: profile?.minecraftVersion,
      loaders: profile?.loader ? [profile.loader] : undefined,
      limit: 24
    })
    modsResults = result.success ? result.hits : []
  } else {
    result = await window.launcher.mods.curseforgeSearch({
      query: modsQuery,
      gameVersion: profile?.minecraftVersion,
      limit: 24
    })
    modsResults = result.success ? result.data : []
  }

  modsLoading = false
  renderMods()
}

async function installMod(projectId) {
  const profile = State.profiles.find(p => p.id === State.activeProfileId)
  if (!profile) { toast('Selecciona un perfil primero', 'error'); return }

  const versionsRes = await window.launcher.mods.modrinthGetVersions({
    projectId,
    gameVersion: profile.minecraftVersion,
    loaders: profile.loader ? [profile.loader] : undefined
  })

  if (!versionsRes.success || !versionsRes.versions.length) {
    toast('No hay versiones compatibles', 'error')
    return
  }

  const latest = versionsRes.versions[0]
  const file = latest.files.find(f => f.primary) || latest.files[0]
  if (!file) { toast('No se encontró el archivo del mod', 'error'); return }

  const modsDir = `${profile.gameDir}/mods`
  toast(`Descargando ${latest.name}...`, 'info')

  const removeProgress = window.launcher.on('download-progress', (data) => {
    // podríamos mostrar progreso aquí
  })

  const res = await window.launcher.mods.downloadMod({
    url: file.url,
    dest: modsDir,
    filename: file.filename
  })

  removeProgress?.()

  if (res.success) {
    toast(`✅ ${latest.name} instalado`, 'success')
  } else {
    toast(`Error: ${res.error}`, 'error')
  }
}

async function loadInstalledMods(profile) {
  const modsDir = `${profile.gameDir}/mods`
  const result = await window.launcher.mods.readInstalled(modsDir)
  const el = document.getElementById('installed-mods-list')
  if (!el) return

  if (!result.success || result.mods.length === 0) {
    el.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📦</div><div class="empty-state-text">No hay mods instalados</div></div>`
    return
  }

  el.innerHTML = `<div style="display:flex; flex-direction:column; gap:8px;">
    ${result.mods.map(m => `
      <div class="list-item">
        <div class="list-item-icon">🔧</div>
        <div class="list-item-info">
          <div class="list-item-name">${m.meta?.name || m.file}</div>
          <div class="list-item-desc">${m.meta?.description || ''} ${m.meta?.version ? `· v${m.meta.version}` : ''}</div>
        </div>
        <span class="badge badge-blue">${m.meta?.modid || ''}</span>
      </div>
    `).join('')}
  </div>`
}

// ─────────────────────────────────────────────────────────────────────────────
// PÁGINA: CUENTAS
// ─────────────────────────────────────────────────────────────────────────────
async function renderAccounts() {
  const el = document.getElementById('page-accounts')

  el.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title">Cuentas</div>
        <div class="page-subtitle">${State.accounts.length} cuenta(s) guardada(s)</div>
      </div>
      <button class="btn btn-primary" onclick="showAddAccountModal()">+ Añadir cuenta</button>
    </div>

    <div style="display:flex; flex-direction:column; gap:10px;">
      ${State.accounts.length === 0 ? `
        <div class="empty-state">
          <div class="empty-state-icon">👤</div>
          <div class="empty-state-text">No hay cuentas añadidas</div>
        </div>
      ` : State.accounts.map(a => `
        <div class="list-item ${a.id === State.activeAccountId ? 'selected' : ''}" onclick="setActiveAccount('${a.id}')">
          <div class="list-item-icon">👤</div>
          <div class="list-item-info">
            <div class="list-item-name">${a.username}</div>
            <div class="list-item-desc">${a.type === 'offline' ? 'Cuenta offline (sin licencia)' : 'Cuenta Microsoft (premium)'}</div>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            ${a.id === State.activeAccountId ? '<span class="badge badge-green">Activa</span>' : ''}
            <span class="badge ${a.type === 'offline' ? 'badge-yellow' : 'badge-blue'}">${a.type}</span>
            <button class="btn btn-danger btn-sm" onclick="event.stopPropagation(); deleteAccount('${a.id}')">Eliminar</button>
          </div>
        </div>
      `).join('')}
    </div>
  `
}

function showAddAccountModal() {
  showModal('Añadir cuenta', `
    <div style="display:flex; flex-direction:column; gap:10px;">
      <div class="card" style="cursor:pointer; border:2px solid transparent; transition:.15s;" onclick="selectAccountType('offline')" id="acc-type-offline">
        <div style="font-size:16px; font-weight:700; margin-bottom:4px;">👤 Cuenta Offline</div>
        <div class="text-muted" style="font-size:12px;">Juega sin licencia. No requiere autenticación con Microsoft. Solo funciona en servidores sin Premium.</div>
      </div>
      <div class="card" style="cursor:pointer; border:2px solid transparent; transition:.15s; opacity:.5;" id="acc-type-ms">
        <div style="font-size:16px; font-weight:700; margin-bottom:4px;">🪪 Cuenta Microsoft (próximamente)</div>
        <div class="text-muted" style="font-size:12px;">Autenticación oficial. Accede a todos los servidores. Requiere licencia de Minecraft.</div>
      </div>
    </div>
    <div id="acc-form-offline" class="hidden" style="margin-top:12px;">
      <div class="form-group">
        <label class="form-label">Nombre de usuario</label>
        <input class="form-input" id="acc-username" type="text" placeholder="Steve" maxlength="16" />
        <span class="form-hint">Solo letras, números y guiones bajos. Máx. 16 caracteres.</span>
      </div>
      <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:12px;">
        <button class="btn btn-secondary" onclick="hideModal()">Cancelar</button>
        <button class="btn btn-primary" onclick="addOfflineAccount()">Añadir</button>
      </div>
    </div>
  `)
}

function selectAccountType(type) {
  if (type === 'offline') {
    document.getElementById('acc-type-offline').style.borderColor = 'var(--accent)'
    document.getElementById('acc-form-offline').classList.remove('hidden')
  }
}

async function addOfflineAccount() {
  const username = document.getElementById('acc-username')?.value.trim()
  if (!username) { toast('El nombre de usuario es obligatorio', 'error'); return }
  if (!/^[a-zA-Z0-9_]{1,16}$/.test(username)) { toast('Nombre inválido (solo letras, números, _ y máx 16 chars)', 'error'); return }

  const res = await window.launcher.auth.offline(username)
  if (!res.success) { toast(`Error: ${res.error}`, 'error'); return }

  const account = {
    id: crypto.randomUUID(),
    username,
    type: 'offline',
    uuid: res.profile.id,
    accessToken: res.profile.accessToken || 'offline',
    addedAt: Date.now()
  }

  State.accounts.push(account)
  await window.launcher.store.set('accounts', State.accounts)

  if (!State.activeAccountId) {
    State.activeAccountId = account.id
    await window.launcher.store.set('activeAccount', account.id)
  }

  hideModal()
  toast(`Cuenta "${username}" añadida`, 'success')
  renderAccounts()
}

async function deleteAccount(id) {
  State.accounts = State.accounts.filter(a => a.id !== id)
  await window.launcher.store.set('accounts', State.accounts)
  if (State.activeAccountId === id) {
    State.activeAccountId = State.accounts[0]?.id || null
    await window.launcher.store.set('activeAccount', State.activeAccountId || '')
  }
  toast('Cuenta eliminada', 'info')
  renderAccounts()
}

async function setActiveAccount(id) {
  State.activeAccountId = id
  await window.launcher.store.set('activeAccount', id)
  renderAccounts()
  toast('Cuenta activa cambiada', 'success')
}

// ─────────────────────────────────────────────────────────────────────────────
// PÁGINA: AJUSTES
// ─────────────────────────────────────────────────────────────────────────────
async function renderSettings() {
  const el = document.getElementById('page-settings')
  const s = State.settings

  el.innerHTML = `
    <div class="page-header">
      <div class="page-title">Ajustes</div>
    </div>

    <div style="display:flex; flex-direction:column; gap:20px; max-width:680px;">

      <div class="card">
        <div class="card-title" style="margin-bottom:16px;">☕ Java</div>
        <div class="form-group">
          <label class="form-label">Ruta de Java</label>
          <div style="display:flex; gap:8px;">
            <input class="form-input" id="st-java" type="text" value="${s.javaPath || ''}" placeholder="Detectar automáticamente" style="flex:1;" />
            <button class="btn btn-secondary" onclick="pickJavaPath()">Seleccionar</button>
            <button class="btn btn-secondary" onclick="autoDetectJava()">Autodetectar</button>
          </div>
        </div>
        <div id="java-list" class="mt-2"></div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:16px;">🧠 Memoria RAM</div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Memoria mínima (MB)</label>
            <input class="form-input" id="st-minmem" type="number" value="${s.minMemory || 1024}" min="512" step="256" />
          </div>
          <div class="form-group">
            <label class="form-label">Memoria máxima (MB)</label>
            <input class="form-input" id="st-maxmem" type="number" value="${s.maxMemory || 2048}" min="1024" step="256" />
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:16px;">🎮 Comportamiento</div>
        <div style="display:flex; align-items:center; justify-content:space-between; padding:8px 0;">
          <div>
            <div style="font-size:13px; font-weight:600;">Minimizar al lanzar</div>
            <div class="text-muted" style="font-size:12px;">El launcher se minimiza cuando inicia el juego</div>
          </div>
          <input type="checkbox" id="st-close" ${s.closeOnLaunch ? 'checked' : ''} style="width:18px; height:18px; cursor:pointer;" />
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:16px;">🔑 APIs externas</div>
        <div class="form-group">
          <label class="form-label">CurseForge API Key</label>
          <input class="form-input" id="st-cfkey" type="password" value="${s.curseforgeApiKey || ''}" placeholder="Obtén tu key en curseforge.com/account/api-keys" />
          <span class="form-hint">Necesario para buscar mods en CurseForge. <a href="#" onclick="window.launcher.system.openExternal('https://console.curseforge.com/#/api-keys')">Obtener key</a></span>
        </div>
      </div>

      <div style="display:flex; justify-content:flex-end; gap:8px;">
        <button class="btn btn-primary btn-lg" onclick="saveSettings()">💾 Guardar ajustes</button>
      </div>
    </div>
  `
}

async function pickJavaPath() {
  const file = await window.launcher.system.pickFile([
    { name: 'Java Executable', extensions: ['exe', ''] }
  ])
  if (file) document.getElementById('st-java').value = file
}

async function autoDetectJava() {
  const result = await window.launcher.system.findJava()
  const el = document.getElementById('java-list')
  if (!result.success || !result.javas?.length) {
    if (el) el.innerHTML = '<div class="text-muted" style="font-size:12px;">No se encontró Java automáticamente.</div>'
    return
  }
  if (el) {
    el.innerHTML = `<div style="font-size:12px; color:var(--text-secondary); margin-bottom:6px;">Java encontrado:</div>
    ${result.javas.map(j => `
      <div style="display:flex; align-items:center; gap:8px; padding:6px 0;">
        <span class="badge badge-green">JRE ${j.majorVersion || ''}</span>
        <span class="text-mono" style="font-size:11px;">${j.path}</span>
        <button class="btn btn-secondary btn-sm" onclick="document.getElementById('st-java').value='${j.path}'">Usar</button>
      </div>
    `).join('')}`
  }
  document.getElementById('st-java').value = result.javas[0].path
}

async function saveSettings() {
  const settings = {
    javaPath: document.getElementById('st-java')?.value.trim() || '',
    minMemory: parseInt(document.getElementById('st-minmem')?.value) || 1024,
    maxMemory: parseInt(document.getElementById('st-maxmem')?.value) || 2048,
    closeOnLaunch: document.getElementById('st-close')?.checked || false,
    curseforgeApiKey: document.getElementById('st-cfkey')?.value.trim() || ''
  }

  State.settings = settings
  await window.launcher.store.set('settings', settings)
  toast('Ajustes guardados', 'success')
}

// ─────────────────────────────────────────────────────────────────────────────
// INICIALIZACIÓN
// ─────────────────────────────────────────────────────────────────────────────
async function init() {
  // Cargar estado desde store
  State.profiles = await window.launcher.store.get('profiles') || []
  State.accounts = await window.launcher.store.get('accounts') || []
  State.activeProfileId = await window.launcher.store.get('activeProfile') || null
  State.activeAccountId = await window.launcher.store.get('activeAccount') || null
  State.settings = await window.launcher.store.get('settings') || {}

  // Titlebar
  document.getElementById('btn-minimize')?.addEventListener('click', () => window.launcher.window.minimize())
  document.getElementById('btn-maximize')?.addEventListener('click', () => window.launcher.window.maximize())
  document.getElementById('btn-close')?.addEventListener('click', () => window.launcher.window.close())

  // Navegación
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.page))
  })

  // Modal close
  document.getElementById('modal-close')?.addEventListener('click', hideModal)
  document.getElementById('modal-overlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-overlay') hideModal()
  })

  // Console close
  document.getElementById('console-close')?.addEventListener('click', () => {
    document.getElementById('game-console')?.classList.add('hidden')
  })

  // Listeners del juego
  window.launcher.on('game-exit', (code) => {
    State.gameRunning = false
    toast(`Juego cerrado (código ${code})`, 'info')
    if (document.getElementById('page-home').classList.contains('active')) renderHome()
  })

  window.launcher.on('game-error', (err) => {
    toast(`Error del juego: ${err}`, 'error')
  })

  // Auto-updater
  window.launcher.on('update-available', (info) => {
    toast(`Nueva versión disponible: v${info.version}`, 'info')
  })
  window.launcher.on('update-downloaded', () => {
    showModal('Actualización disponible', `
      <div>Hay una nueva versión descargada y lista para instalar.</div>
      <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:12px;">
        <button class="btn btn-secondary" onclick="hideModal()">Después</button>
        <button class="btn btn-primary" onclick="window.launcher.updater.installUpdate()">Instalar y reiniciar</button>
      </div>
    `)
  })

  // Renderizar página inicial
  await renderHome()
}

// Esperar a que el DOM esté listo
document.addEventListener('DOMContentLoaded', init)
