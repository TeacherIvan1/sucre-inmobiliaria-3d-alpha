#!/usr/bin/env node
/**
 * Inspects GLB binary chunks in public/models/, verifies required collections,
 * cameras, and weights, and writes public/models/models-manifest.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const MODELS_DIR = path.join(REPO_ROOT, 'public', 'models');
const STRICT = process.argv.includes('--strict');

const REQUIRED_CAMERAS = [
  'CAM_MAPA',
  'CAM_FACHADA',
  'CAM_PATIO',
  'CAM_SALA',
  'CAM_COCINA',
  'CAM_DORMITORIO',
  'CAM_TERRAZA',
];

const MAX_MB = 8.0;

function parseGlb(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 20) throw new Error(`File too small to be valid GLB: ${filePath}`);
  const magic = buf.readUInt32LE(0);
  if (magic !== 0x46546c67) throw new Error(`Invalid GLB magic header in ${filePath}`);
  const version = buf.readUInt32LE(4);
  const totalLen = buf.readUInt32LE(8);
  const jsonChunkLen = buf.readUInt32LE(12);
  const jsonChunkType = buf.readUInt32LE(16);
  if (jsonChunkType !== 0x4e4f534a) throw new Error(`First GLB chunk is not JSON in ${filePath}`);
  const jsonText = buf.slice(20, 20 + jsonChunkLen).toString('utf8');
  const gltf = JSON.parse(jsonText);
  return { version, totalLen, sizeBytes: buf.length, gltf };
}

function summarizeGlb(fileName, expectedNodes = []) {
  const fullPath = path.join(MODELS_DIR, fileName);
  if (!fs.existsSync(fullPath)) {
    return { fileName, exists: false, errors: [`Missing ${fileName}`] };
  }
  const { version, sizeBytes, gltf } = parseGlb(fullPath);
  const sizeMb = Number((sizeBytes / (1024 * 1024)).toFixed(3));
  const nodes = gltf.nodes || [];
  const nodeNames = nodes.map((n) => n.name).filter(Boolean);
  const cameraNodes = nodes.filter((n) => typeof n.camera === 'number').map((n) => n.name);
  const errors = [];

  if (sizeMb > MAX_MB) {
    errors.push(`${fileName} exceeds ${MAX_MB} MB budget (${sizeMb} MB)`);
  }

  for (const req of expectedNodes) {
    if (!nodeNames.includes(req)) {
      errors.push(`${fileName} is missing required node "${req}"`);
    }
  }

  return {
    fileName,
    exists: true,
    gltfVersion: version,
    sizeBytes,
    sizeMb,
    meshes: (gltf.meshes || []).length,
    materials: (gltf.materials || []).length,
    images: (gltf.images || []).length,
    cameras: cameraNodes,
    nodeCount: nodes.length,
    sampleNodes: nodeNames.filter(
      (n) =>
        n.startsWith('CAM_') ||
        n.startsWith('TGT_') ||
        n.startsWith('PIN_') ||
        n.startsWith('AMB_') ||
        ['Exterior', 'Ambientes', 'Camaras', 'Parcela_Piloto'].includes(n)
    ),
    errors,
  };
}

function main() {
  fs.mkdirSync(MODELS_DIR, { recursive: true });
  const sucre = summarizeGlb('sucre_context.glb', ['CAM_MAPA', 'TGT_MAPA', 'PIN_PILOTO', 'PIN_PLAZA_25', 'PIN_PARQUE_BOLIVAR']);
  const property = summarizeGlb('propiedad_piloto.glb', [
    'Exterior',
    'Ambientes',
    'Camaras',
    ...REQUIRED_CAMERAS,
    'AMB_Patio',
    'AMB_Sala',
    'AMB_Cocina',
    'AMB_Dormitorio',
    'AMB_Terraza',
  ]);

  const manifest = {
    generatedAt: new Date().toISOString(),
    models: {
      sucre_context: sucre,
      propiedad_piloto: property,
    },
  };

  const manifestPath = path.join(MODELS_DIR, 'models-manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log('=== GLB Asset Verification ===');
  for (const m of [sucre, property]) {
    if (!m.exists) {
      console.log(`[MISSING] ${m.fileName}`);
      continue;
    }
    console.log(
      `[OK] ${m.fileName} | ${m.sizeMb} MB | meshes=${m.meshes} | materials=${m.materials} | images=${m.images} | cameras=[${m.cameras.join(', ')}]`
    );
    if (m.errors.length) {
      for (const e of m.errors) console.error(`  [ERROR] ${e}`);
    }
  }
  console.log(`Manifest written: ${manifestPath}`);

  const allErrors = [...sucre.errors, ...property.errors];
  if (STRICT && allErrors.length > 0) {
    process.exit(1);
  }
}

main();
