# Sucre Inmobiliaria 3D Alpha

Prototipo alpha interactivo de visualización inmobiliaria 3D para agencias en **Sucre, Bolivia**, impulsado por **Blender 5.3 MCP** y **React + Three.js (`@react-three/fiber`)**.

## Características
- **Mapa Urbano 3D de Sucre (`sucre_context.glb`)**: maqueta interactiva de Plaza 25 de Mayo, Parque Bolívar, Mirador La Recoleta y cerros Sica Sica / Churuquella con pines de cartera inmobiliaria.
- **Propiedad Piloto 3D (`propiedad_piloto.glb`)**: *Casona Mirador La Recoleta* con corte arquitectónico de cubierta y 5 ambientes interiores navegables (`Patio Central`, `Sala & Comedor`, `Cocina`, `Suite Principal`, `Terraza Mirador`).
- **Hotspots & Referencias PBR**: 15 puntos interactivos de detalle arquitectónico y galería de referencias fotográficas.
- **Captación B2B**: modal comercial *"Solicitar para mi inmobiliaria"* con resumen copiable.

## Comandos
```bash
npm install
npm run build:models   # Ejecuta build_sucre_and_property.py vía Blender 5.3 MCP
npm run verify:glb     # Valida colecciones, cámaras CAM_* y pesos
npm run dev            # Servidor de desarrollo Vite
npm run build          # Validación TypeScript + bundle de producción
```

Ver documentación en [`docs/`](./docs/architecture.md).
