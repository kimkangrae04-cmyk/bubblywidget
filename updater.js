// GitHub Releases의 최신 zip으로 앱 폴더를 덮어쓰는 한 번 클릭 업데이트
const { app, net } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const REPO = 'kimkangrae04-cmyk/bubblywidget';

function isNewer(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  }
  return false;
}

async function checkForUpdate() {
  const current = app.getVersion();
  const res = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'bubblywidget' },
  });
  // 아직 릴리스가 하나도 없으면 404
  if (res.status === 404) return { available: false, current };
  if (!res.ok) throw new Error(`GitHub 응답 ${res.status}`);
  const rel = await res.json();
  const latest = rel.tag_name.replace(/^v/, '');
  const asset = rel.assets.find((a) => /win-x64\.zip$/.test(a.name));
  return {
    available: Boolean(asset) && isNewer(latest, current),
    current,
    latest,
    url: asset && asset.browser_download_url,
    size: asset && asset.size,
  };
}

// 앱이 완전히 꺼진 뒤 zip을 풀어 앱 폴더에 덮어쓰고 다시 실행하는 스크립트 (ASCII만 사용)
const SCRIPT = `
param([int]$ProcId, [string]$Zip, [string]$Dir, [string]$Exe)
try { Wait-Process -Id $ProcId -Timeout 30 -ErrorAction Stop } catch {}
$name = [IO.Path]::GetFileNameWithoutExtension($Exe)
Get-Process -Name $name -ErrorAction SilentlyContinue | Wait-Process -Timeout 15 -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500
$tmp = Join-Path $env:TEMP 'bubbly-update-files'
if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
New-Item -ItemType Directory -Path $tmp | Out-Null
& tar.exe -xf $Zip -C $tmp
if ($LASTEXITCODE -ne 0) { Expand-Archive -Path $Zip -DestinationPath $tmp -Force }
for ($i = 0; $i -lt 15; $i++) {
  try { Copy-Item -Path (Join-Path $tmp '*') -Destination $Dir -Recurse -Force -ErrorAction Stop; break }
  catch { Start-Sleep -Seconds 1 }
}
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item $Zip -Force -ErrorAction SilentlyContinue
Start-Process -FilePath $Exe
`;

async function installUpdate(info, onProgress) {
  const zip = path.join(os.tmpdir(), `bubbly-${info.latest}.zip`);
  const res = await net.fetch(info.url);
  if (!res.ok) throw new Error(`내려받기 실패 (${res.status})`);
  const total = Number(res.headers.get('content-length')) || info.size || 0;
  const file = fs.createWriteStream(zip);
  const reader = res.body.getReader();
  let got = 0;
  let lastSent = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length;
    if (!file.write(value)) await new Promise((r) => file.once('drain', r));
    if (total && got - lastSent > total / 100) {
      lastSent = got;
      onProgress(got / total);
    }
  }
  await new Promise((r) => file.end(r));
  onProgress(1);

  const script = path.join(os.tmpdir(), 'bubbly-update.ps1');
  fs.writeFileSync(script, SCRIPT);
  spawn('powershell.exe', [
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', script,
    String(process.pid), zip, path.dirname(process.execPath), process.execPath,
  ], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  app.quit();
}

module.exports = { checkForUpdate, installUpdate };
