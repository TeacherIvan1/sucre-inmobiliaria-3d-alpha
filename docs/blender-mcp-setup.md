# Instalación y Verificación de Blender MCP (`O:\blender`)

## 1. Auditoría Inicial de `O:\blender`
- **Versión detectada:** `Blender 5.3.0` (`O:\blender\blender.exe`, compilado el 2026-11-10) con Python integrado `3.13.13` (`O:\blender\5.3\python\bin\python.exe`, incluye `numpy 2.3.4`, `requests`, `pip 26.2.2`) y `io_scene_gltf2`.
- **Estado previo:** No existía ningún servidor MCP ni addon puente instalado en `O:\blender` ni en `%APPDATA%\Blender Foundation\Blender\5.3\scripts\addons`.

---

## 2. Componentes Instalados
Sin modificar ningún binario nativo de `O:\blender\5.3\`, se instaló la capa MCP autocontenida en `O:\blender\mcp\`:

1. **`O:\blender\mcp\package.json`** y **`O:\blender\mcp\server.mjs`**:
   - Servidor MCP Node.js (JSON-RPC 2.0 sobre `stdio`) conectado por TCP a `127.0.0.1:9876`.
   - Herramientas expuestas al agente: `ping_blender`, `get_scene_info`, `get_object_info`, `execute_blender_code`, `export_glb`, `get_viewport_screenshot`.
2. **`O:\blender\mcp\addon\blender_mcp_bridge.py`** (copiado también a `C:\Users\clubp\AppData\Roaming\Blender Foundation\Blender\5.3\scripts\addons\blender_mcp_bridge.py`):
   - Addon compatible con Blender 5.3.0 que agrega el panel **`View3D > Sidebar (N) > Blender MCP`** para iniciar/detener el listener local en el puerto `9876` usando una cola segura en el hilo principal (`bpy.app.timers`).
3. **`O:\blender\mcp\start_blender_mcp_headless.py`**:
   - Listener TCP síncrono para ejecución automatizada en segundo plano (`--background --factory-startup --python`).
4. **`O:\blender\mcp\launch_blender_gui_mcp.ps1`**:
   - Script de arranque rápido para abrir Blender 5.3 con el addon activado y auto-escucha habilitada (`BLENDER_MCP_AUTOSTART=1`).

---

## 3. Registro en Antigravity (`mcp_config.json`)
Se añadió la entrada `"blender"` en `C:\Users\clubp\.gemini\config\mcp_config.json` conservando intactos los servidores existentes (`rhino`, `filmcraft`, `chrome-devtools`, `render`):

```json
"blender": {
  "command": "node",
  "args": ["O:\\blender\\mcp\\server.mjs"],
  "env": {
    "BLENDER_EXE": "O:\\blender\\blender.exe",
    "BLENDER_MCP_HOST": "127.0.0.1",
    "BLENDER_MCP_PORT": "9876"
  }
}
```

---

## 4. Activación Manual en Blender GUI
1. Abrir `O:\blender\blender.exe`.
2. Ir a **`Edit > Preferences > Add-ons`**, buscar **Blender MCP Bridge** y activar la casilla.
3. En la vista 3D, presionar **`N`**, abrir la pestaña **Blender MCP** y hacer clic en **Start MCP Server** (o usar `O:\blender\mcp\launch_blender_gui_mcp.ps1`).

---

## 5. Prueba de Conectividad Real (`verify-mcp.ps1`)
Comando de diagnóstico incluido en el repositorio:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\blender-mcp\verify-mcp.ps1
```

Resultado verificado contra Blender 5.3.0:
- Herramientas descubiertas: `ping_blender`, `get_scene_info`, `get_object_info`, `execute_blender_code`, `export_glb`, `get_viewport_screenshot`.
- Respuesta `get_scene_info`: `blender_version: [5, 3, 0]`, `unit_system: "METRIC"`, `scale_length: 1`.

---

## 6. Solución de Problemas
- **Puerto 9876 ocupado o sin respuesta:** verificar con `netstat -ano | findstr 9876` o reiniciar Blender con `launch_blender_gui_mcp.ps1`.
- **Advertencias en Blender 5.3:** usar `if mat.node_tree is None: mat.use_nodes = True` en scripts personalizados para evitar `DeprecationWarning` en Blender 5.3+.
