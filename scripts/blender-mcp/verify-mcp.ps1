$ErrorActionPreference = 'Stop'

Write-Host '=== Verificacion de Blender MCP (O:\blender) ===' -ForegroundColor Cyan

$blenderExe = 'O:\blender\blender.exe'
$mcpServer  = 'O:\blender\mcp\server.mjs'
$addonSrc   = 'O:\blender\mcp\addon\blender_mcp_bridge.py'
$headlessPy = 'O:\blender\mcp\start_blender_mcp_headless.py'
$userAddon  = Join-Path $env:APPDATA 'Blender Foundation\Blender\5.3\scripts\addons\blender_mcp_bridge.py'
$mcpConfig  = Join-Path $env:USERPROFILE '.gemini\config\mcp_config.json'

$checks = @(
  @{ Name = 'Blender 5.3 Executable'; Path = $blenderExe },
  @{ Name = 'Blender MCP Server (Node)'; Path = $mcpServer },
  @{ Name = 'Blender Addon Source'; Path = $addonSrc },
  @{ Name = 'Headless Bridge Script'; Path = $headlessPy },
  @{ Name = 'Installed User Addon'; Path = $userAddon },
  @{ Name = 'Antigravity mcp_config.json'; Path = $mcpConfig }
)

foreach ($c in $checks) {
  if (-not (Test-Path $c.Path)) {
    throw "Falta archivo requerido [$($c.Name)]: $($c.Path)"
  }
  Write-Host "[OK] $($c.Name): $($c.Path)" -ForegroundColor Green
}

$cfgJson = Get-Content $mcpConfig -Raw | ConvertFrom-Json
if (-not $cfgJson.mcpServers.blender) {
  throw 'No se encontro la entrada mcpServers.blender en mcp_config.json'
}
Write-Host "[OK] mcp_config.json registra 'blender' -> $($cfgJson.mcpServers.blender.args -join ' ')" -ForegroundColor Green

$portOpen = $false
try {
  $client = New-Object System.Net.Sockets.TcpClient
  $iar = $client.BeginConnect('127.0.0.1', 9876, $null, $null)
  if ($iar.AsyncWaitHandle.WaitOne(400, $false)) {
    $client.EndConnect($iar)
    $portOpen = $true
  }
  $client.Close()
} catch {
  $portOpen = $false
}

$startedProc = $null
if (-not $portOpen) {
  Write-Host '[INFO] Puerto 9876 libre; iniciando bridge headless temporal de Blender 5.3...' -ForegroundColor Yellow
  $startedProc = Start-Process -FilePath $blenderExe -ArgumentList @('--background', '--factory-startup', '--python', $headlessPy) -PassThru -WindowStyle Hidden
  $deadline = (Get-Date).AddSeconds(20)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Milliseconds 300
    try {
      $c = New-Object System.Net.Sockets.TcpClient
      $iar = $c.BeginConnect('127.0.0.1', 9876, $null, $null)
      if ($iar.AsyncWaitHandle.WaitOne(300, $false)) {
        $c.EndConnect($iar)
        $c.Close()
        $portOpen = $true
        break
      }
      $c.Close()
    } catch {}
  }
  if (-not $portOpen) {
    if ($startedProc -and -not $startedProc.HasExited) { Stop-Process -Id $startedProc.Id -Force }
    throw 'El bridge headless de Blender 5.3 no abrio el puerto 9876 a tiempo.'
  }
} else {
  Write-Host '[INFO] Bridge Blender MCP ya activo en 127.0.0.1:9876.' -ForegroundColor Cyan
}

try {
  $nodeProbe = @'
import { spawn } from 'node:child_process';
import readline from 'node:readline';

const child = spawn(process.execPath, ['O:\\blender\\mcp\\server.mjs'], { stdio: ['pipe', 'pipe', 'pipe'] });
const rl = readline.createInterface({ input: child.stdout });
const pending = new Map();

rl.on('line', (line) => {
  const msg = JSON.parse(line);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
});

function rpc(id, method, params = {}) {
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}

await rpc(1, 'initialize', { protocolVersion: '2024-11-05', clientInfo: { name: 'verify-mcp', version: '1.0.0' }, capabilities: {} });
child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
const tools = await rpc(2, 'tools/list');
const scene = await rpc(3, 'tools/call', { name: 'get_scene_info', arguments: {} });
console.log(JSON.stringify({
  tools: tools.tools.map((t) => t.name),
  scene_info: JSON.parse(scene.content[0].text),
}, null, 2));
child.stdin.end();
process.exit(0);
'@

  $probeResult = $nodeProbe | node --input-type=module
  Write-Host "`n=== Respuesta real de Blender 5.3 MCP (get_scene_info) ===" -ForegroundColor Green
  Write-Output $probeResult
} finally {
  if ($startedProc -and -not $startedProc.HasExited) {
    Stop-Process -Id $startedProc.Id -Force -ErrorAction SilentlyContinue
    Write-Host '[INFO] Bridge headless temporal cerrado correctamente.' -ForegroundColor Yellow
  }
}
