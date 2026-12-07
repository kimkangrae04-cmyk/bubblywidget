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
// 기록은 %TEMP%\\bubbly-update.log
// Windows PowerShell 5.1은 BOM 없는 UTF-8을 ANSI로 읽으므로 스크립트 안에는 한글을 넣지 않는다.
// tar는 PATH의 다른 tar(Git 등) 대신 Windows 기본 tar를 직접 지정한다.
const SCRIPT = `
param([int]$ProcId, [string]$Zip, [string]$Dir, [string]$Exe)
Start-Transcript -Path (Join-Path $env:TEMP 'bubbly-update.log') -Force | Out-Null
try { Wait-Process -Id $ProcId -Timeout 30 -ErrorAction Stop } catch {}
$name = [IO.Path]::GetFileNameWithoutExtension($Exe)
Get-Process -Name $name -ErrorAction SilentlyContinue | Wait-Process -Timeout 15 -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500
$tmp = Join-Path $env:TEMP 'bubbly-update-files'
if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
New-Item -ItemType Directory -Path $tmp | Out-Null
$tar =Join-Path ([Environment]::GetFolderPath('System')) 'tar.exe'
$ok = $false
if (Test-Path $tar) { & $tar -xf $Zip -C $tmp; $ok = ($LASTEXITCODE -eq 0) }
if (-not $ok) { try { Expand-Archive -Path $Zip -DestinationPath $tmp -Force -ErrorAction Stop; $ok = $true } catch { "unzip failed: $_" } }
if (-not $ok) { Start-Process -FilePath $Exe; Stop-Transcript | Out-Null; exit 1 }
for ($i = 0; $i -lt 15; $i++) {
  try { Copy-Item -Path (Join-Path $tmp '*') -Destination $Dir -Recurse -Force -ErrorAction Stop; 'copied'; break }
  catch { "copy failed: $_"; Start-Sleep -Seconds 1 }
}
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item $Zip -Force -ErrorAction SilentlyContinue
Start-Process -FilePath $Exe
Stop-Transcript | Out-Null
`;

// powershell을 detached로 바로 띄우면 Windows에서 실행되지 않으므로
// wscript(VBScript)를 거쳐 숨김 창으로 실행한다
function launchHidden(command) {
  const vbs = path.join(os.tmpdir(), 'bubbly-update.vbs');
  fs.writeFileSync(vbs, `CreateObject("WScript.Shell").Run "${command.replace(/"/g, '""')}", 0, False\r\n`);
  spawn('wscript.exe', [vbs], { detached: true, stdio: 'ignore' }).unref();
}

async function installUpdate(info, onProgress, exe = process.execPath) {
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
  const q = (s) => `"${s}"`;
  launchHidden(['powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File', q(script),
    process.pid, q(zip), q(path.dirname(exe)), q(exe)].join(' '));
  // wscript가 PowerShell을 띄울 시간을 준 뒤 종료
  setTimeout(() => app.quit(), 800);
}

module.exports = { checkForUpdate, installUpdate };
