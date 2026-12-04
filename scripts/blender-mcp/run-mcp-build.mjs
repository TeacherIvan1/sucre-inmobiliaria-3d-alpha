#!/usr/bin/env node
/**
 * Orchestrates the 3D scene build & GLB export through the Blender 5.3 MCP server.
 */
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

const BLENDER_EXE = process.env.BLENDER_EXE || 'O:\\blender\\blender.exe';
const HEADLESS_BRIDGE = 'O:\\blender\\mcp\\start_blender_mcp_headless.py';
const MCP_SERVER = 'O:\\blender\\mcp\\server.mjs';
const BUILD_SCRIPT = path.join(__dirname, 'build_sucre_and_property.py');
const PORT = Number(process.env.BLENDER_MCP_PORT || '9876');
const HOST = process.env.BLENDER_MCP_HOST || '127.0.0.1';

function checkPort(host, port, timeoutMs = 400) {
  return new Promise((resolve) => {
    const sock = net.createConnection({ host, port });
    const timer = setTimeout(() => {
      sock.destroy();
      resolve(false);
    }, timeoutMs);
    sock.on('connect', () => {
      clearTimeout(timer);
      sock.destroy();
      resolve(true);
    });
    sock.on('error', () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
}

async function ensureBlenderBridge() {
  if (await checkPort(HOST, PORT)) {
    return { proc: null };
  }
  console.log('[MCP Orchestrator] Starting headless Blender 5.3 bridge...');
  const proc = spawn(
    BLENDER_EXE,
    ['--background', '--factory-startup', '--python', HEADLESS_BRIDGE],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  proc.stdout.on('data', (d) => process.stdout.write(`[Blender] ${d}`));
  proc.stderr.on('data', (d) => process.stderr.write(`[Blender ERR] ${d}`));

  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    if (await checkPort(HOST, PORT, 300)) {
      return { proc };
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  proc.kill();
  throw new Error('Headless Blender MCP bridge did not open port 9876 within 25s.');
}

async function run() {
  if (!fs.existsSync(BUILD_SCRIPT)) {
    throw new Error(`Missing build script: ${BUILD_SCRIPT}`);
  }

  const { proc: blenderProc } = await ensureBlenderBridge();
  const mcpChild = spawn(process.execPath, [MCP_SERVER], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  mcpChild.stderr.on('data', (d) => process.stderr.write(`[MCP] ${d}`));

  const rl = readline.createInterface({ input: mcpChild.stdout });
  const pending = new Map();
  let nextId = 1;

  rl.on('line', (line) => {
    if (!line.trim()) return;
    const msg = JSON.parse(line);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  });

  function rpc(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      mcpChild.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }

  try {
    await rpc('initialize', {
      protocolVersion: '2024-11-05',
      clientInfo: { name: 'sucre-mcp-orchestrator', version: '1.0.0' },
      capabilities: {},
    });
    mcpChild.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

    const initialScene = await rpc('tools/call', { name: 'get_scene_info', arguments: {} });
    console.log('[MCP Orchestrator] Initial Blender scene:', JSON.parse(initialScene.content[0].text).blender_version_string);

    const pyCode = fs.readFileSync(BUILD_SCRIPT, 'utf8');
    const wrappedCode =
      `import sys\nREPO_ROOT = ${JSON.stringify(REPO_ROOT)}\n` +
      pyCode +
      `\nRESULT = build_all(REPO_ROOT)\n`;

    console.log('[MCP Orchestrator] Executing build_sucre_and_property.py via Blender MCP...');
    const execRes = await rpc('tools/call', {
      name: 'execute_blender_code',
      arguments: { code: wrappedCode },
    });
    const parsedExec = JSON.parse(execRes.content[0].text);
    if (parsedExec.stdout) console.log(parsedExec.stdout.trim());
    console.log('[MCP Orchestrator] Build result:', JSON.stringify(parsedExec.result, null, 2));

    const finalScene = await rpc('tools/call', { name: 'get_scene_info', arguments: {} });
    const finalInfo = JSON.parse(finalScene.content[0].text);
    console.log('[MCP Orchestrator] Final Blender collections:', finalInfo.collections.join(', '));
    console.log('[MCP Orchestrator] Final cameras:', finalInfo.cameras.map((c) => c.name).join(', '));
  } finally {
    mcpChild.stdin.end();
    if (blenderProc && !blenderProc.killed) {
      blenderProc.kill();
    }
  }
}

run().catch((err) => {
  console.error('[MCP Orchestrator] FAILED:', err);
  process.exit(1);
});
