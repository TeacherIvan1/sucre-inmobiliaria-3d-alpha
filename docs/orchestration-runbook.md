# Runbook de Orquestación — Cómo Añadir Nuevas Propiedades 3D en Sucre

Este documento describe el flujo estándar para incorporar nuevas propiedades reales de clientes inmobiliarios al mapa 3D de Sucre y al visor de ambientes.

## Paso 1: Referencias Fotográficas
1. Crear carpeta `public/references/<slug-propiedad>/`.
2. Guardar fotografías clave en proporción `16:9` (fachada exterior, patio/área social, ambientes principales y terraza/vistas).

## Paso 2: Modelado y Exportación vía Blender 5.3 MCP
1. Verificar conexión con `powershell -ExecutionPolicy Bypass -File .\scripts\blender-mcp\verify-mcp.ps1`.
2. Extender `scripts/blender-mcp/build_sucre_and_property.py` (o crear un módulo hermano) manteniendo:
   - Escala `1 unidad = 1 metro`.
   - Colecciones `Exterior`, `Ambientes`, `Camaras`.
   - Nombres estables `CAM_<AMBIENTE>` + `TGT_<AMBIENTE>` sin obstrucciones frente al lente.
   - Nuevo pin `PIN_<PROPIEDAD>` en `sucre_context.glb`.
3. Ejecutar la compilación vía MCP:
   ```bash
   npm run build:models
   ```
4. Validar estructura, pesos y cámaras:
   ```bash
   npm run verify:glb
   ```

## Paso 3: Registro en el Catálogo Web
1. Agregar la nueva ficha en `src/data/sucrePropertiesData.ts` apuntando a `pinNode`, `cameraNode`, `targetNode`, materiales, hotspots y rutas vía `assetUrl(...)`.
2. Verificar compilación TypeScript + Vite:
   ```bash
   npm run build
   ```

## Paso 4: Publicación en GitHub Web
1. Hacer commit y `git push origin main`.
2. El workflow `.github/workflows/deploy-pages.yml` valida los `.glb`, compila con `VITE_BASE_PATH=/<repo>/` y publica automáticamente en GitHub Pages.
