# Arquitectura del Sistema — Sucre Inmobiliaria 3D Alpha

## 1. Visión General
Este proyecto implementa un prototipo **Alpha** desplegable en GitHub Pages orientado a agencias inmobiliarias en **Sucre, Bolivia**, combinando:
1. **Contexto Urbano 3D (`public/models/sucre_context.glb`)**: maqueta topográfica e histórica de Sucre (Plaza 25 de Mayo, Catedral Metropolitana, Parque Bolívar, Mirador La Recoleta y cerros Sica Sica / Churuquella) con pines interactivos de cartera y parcela piloto destacada.
2. **Propiedad Piloto 3D (`public/models/propiedad_piloto.glb`)**: *Casona Mirador La Recoleta*, residencia chuquisaqueña restaurada con exterior completo, cubierta removible para corte arquitectónico y 5 ambientes interiores navegables.
3. **Aplicación Web React + Three.js (`src/`)**: visor WebGL con transiciones suaves de cámara, hotspots por ambiente, iluminación andina (`Mañana` / `Atardecer`), galería de referencias fotográficas reales y captación B2B.

---

## 2. Contrato Geométrico y de Cámaras (Blender 5.3 -> Three.js)
- **Escala física:** `1 unidad Blender = 1 metro` (`METRIC`, `scale_length = 1.0`).
- **Colecciones estables:**
  - `Exterior`: envolvente urbana, portada, balcones y cubiertas (`Roof_Main_North`, `Roof_Main_South`, `Roof_Main_West`, `Roof_Main_East`).
  - `Ambientes`: nodos padre `AMB_Patio`, `AMB_Sala`, `AMB_Cocina`, `AMB_Dormitorio`, `AMB_Terraza`.
  - `Camaras`: cámaras nominales + empties objetivo (`TGT_*`).
- **Cámaras requeridas en `propiedad_piloto.glb`:**
  `CAM_MAPA`, `CAM_FACHADA`, `CAM_PATIO`, `CAM_SALA`, `CAM_COCINA`, `CAM_DORMITORIO`, `CAM_TERRAZA`.
- **Conversión de ejes:** la exportación `.glb` utiliza `export_yup = True`, por lo que `useGLTF` lee directamente coordenadas Y-up consistentes con `@react-three/fiber`.

---

## 3. Estrategia de Rendimiento, LOD y Resiliencia
- **Peso de modelos:**
  - `sucre_context.glb`: `0.887 MB` (17 mallas, 11 materiales PBR, 9 texturas procedurales empacadas).
  - `propiedad_piloto.glb`: `0.553 MB` (58 mallas, 18 materiales PBR, 11 texturas procedurales empacadas).
  - Sin dependencia de decoders Draco externos ni HDRI remotos: `<Environment>` se sintetiza con `<Lightformer>` locales.
- **Resiliencia en carga:**
  - `ModelErrorBoundary` y `Suspense` muestran `SucreMapProceduralFallback` / `BuildingProceduralFallback` si algún `.glb` falla o tarda, evitando pantallas en blanco o errores fatales.
  - Todas las rutas estáticas pasan por `src/lib/assetUrl.ts` (`import.meta.env.BASE_URL`), garantizando resolución exacta tanto en desarrollo local como en `https://<usuario>.github.io/<repo>/`.

---

## 4. Flujo de Navegación
1. **Landing (`viewMode = 'map'`)**: vista aérea sobre Sucre (`CAM_MAPA`) con filtro de cartera y selección de pines (`PIN_*`).
2. **Acceso al Edificio (`viewMode = 'building'`)**: transición suave hacia `CAM_FACHADA`, ficha técnica, galería de referencias y toggle de corte de cubierta.
3. **Recorrido Interior (`viewMode = 'interior'`)**: navegación fluida entre los 5 ambientes (`Patio Central`, `Sala & Comedor`, `Cocina`, `Suite Principal`, `Terraza Mirador`), hotspots interactivos y control manual libre mediante `OrbitControls` (cancelación instantánea de auto-transición en `onStart`).
