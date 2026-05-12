# ⛈ Storm Launcher

Launcher de Minecraft completo construido con Electron y las librerías `@xmcl/*`.

## Características

- ✅ Instalar y lanzar Minecraft vanilla (todas las versiones)
- ✅ Soporte para Forge y Fabric
- ✅ Múltiples perfiles con directorios independientes
- ✅ Cuentas offline (sin licencia)
- ✅ Explorar e instalar mods desde **Modrinth**
- ✅ Explorar mods desde **CurseForge** (con API key propia)
- ✅ Ver mods instalados con metadata (Forge/Fabric/LiteLoader)
- ✅ Auto-detección de Java
- ✅ Configuración de RAM por sesión
- ✅ Consola de logs del juego
- ✅ Auto-updater con `electron-updater` + GitHub Releases
- ✅ Titlebar personalizada, tema oscuro

## Instalación y desarrollo

```bash
# Clonar / descomprimir el proyecto
cd storm-launcher

# Instalar dependencias
npm install

# Ejecutar en modo desarrollo
npm run dev

# Build para Windows
npm run build:win

# Build para Linux
npm run build:linux
```

## Configurar auto-update (GitHub Releases)

En `package.json`, la sección `build.publish` ya apunta a:
```json
{
  "provider": "github",
  "owner": "acierto-incomodo",
  "repo": "storm-launcher"
}
```

Para publicar una versión:
1. Crear un tag en GitHub: `git tag v1.0.1 && git push --tags`
2. Hacer `npm run build` — genera los artefactos en `/dist`
3. Subir los artefactos a GitHub Releases
4. El launcher detectará la nueva versión automáticamente

## CurseForge API Key

Para usar la búsqueda de mods en CurseForge:
1. Ve a https://console.curseforge.com/#/api-keys
2. Crea una key gratuita
3. Pégala en **Ajustes > APIs externas > CurseForge API Key**

## Estructura del proyecto

```
storm-launcher/
├── src/
│   ├── main/
│   │   └── index.js          # Proceso principal Electron (IPC, launch, install)
│   ├── preload/
│   │   └── preload.js        # Bridge seguro main ↔ renderer
│   └── renderer/
│       ├── index.html        # HTML principal
│       ├── styles/
│       │   └── global.css    # Estilos globales
│       └── pages/
│           └── app.js        # UI: Home, Perfiles, Mods, Cuentas, Ajustes
├── assets/                   # Iconos del launcher
├── package.json
└── README.md
```

## Añadir cuenta Microsoft (autenticación real)

El código del main process ya tiene el handler `auth-microsoft` preparado.
Para implementarlo, usa `@xmcl/user` con el flujo de Microsoft OAuth:

```js
const { MicrosoftAuthenticator } = require('@xmcl/user')
const auth = new MicrosoftAuthenticator()
// Abrir ventana de login con BrowserWindow
// Capturar el código de OAuth y hacer token exchange
```

Esto requiere registrar una app en Azure Active Directory con los scopes
`XboxLive.signin` y `offline_access`.

## Roadmap sugerido

- [ ] Autenticación Microsoft real (Azure App)
- [ ] Instalar modpacks desde Modrinth/CurseForge
- [ ] Actualizar mods instalados
- [ ] Gestión de recursos/texturas
- [ ] Capturas de pantalla integradas
- [ ] Estadísticas de tiempo de juego
