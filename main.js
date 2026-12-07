const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { checkForUpdate, installUpdate } = require('./updater');

const WIN_W = 340;
const WIN_H = 580;
const MINI_W = 300;
const MINI_H = 84;

let win = null;
let mini = null;
let tray = null;
let state = { todos: [], bounds: null, alwaysOnTop: false, autoUpdate: true };
let saveTimer = null;

// 빌드된 exe는 productName으로 폴더가 바뀌므로 개발 실행과 같은 저장 위치를 쓰게 고정한다
app.setPath('userData', path.join(app.getPath('appData'), 'bubblywidget'));

const dataFile = () => path.join(app.getPath('userData'), 'bubbly.json');

function loadState() {
  try {
    state = { ...state, ...JSON.parse(fs.readFileSync(dataFile(), 'utf8')) };
  } catch {
    // 첫 실행이거나 파일이 깨졌으면 기본값 사용
  }
}

function writeState() {
  fs.mkdirSync(path.dirname(dataFile()), { recursive: true });
  fs.writeFileSync(dataFile(), JSON.stringify(state, null, 2));
}

function saveState() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeState, 200);
}

// 업데이트 등으로 바로 종료될 때 아직 안 쓴 변경을 잃지 않게 한다
app.on('before-quit', () => {
  if (saveTimer) {
    clearTimeout(saveTimer);
    writeState();
  }
});

let updating = false;

// 버튼 한 번: 확인 → 새 버전이 있으면 내려받아 설치 후 재시작
async function runUpdate() {
  if (updating) return { status: 'installing' };
  try {
    const info = await checkForUpdate();
    if (!info.available) return { status: 'latest', current: info.current };
    if (!app.isPackaged) return { status: 'error', message: `v${info.latest}이 있지만 개발 모드라 git pull로 받아야 해요` };
    updating = true;
    // 다시 켜졌을 때 버전이 그대로면 실패로 보고 자동 재시도를 멈추기 위해 기록
    state.pendingUpdate = info.latest;
    clearTimeout(saveTimer);
    writeState();
    await installUpdate(info, (percent) => win.webContents.send('update-progress', { percent, latest: info.latest }));
    return { status: 'installing' };
  } catch (e) {
    updating = false;
    return { status: 'error', message: `업데이트 실패: ${e.message}` };
  }
}

// 지난번 업데이트 결과 확인: 버전이 안 바뀌었으면 그 버전은 자동으로 다시 시도하지 않는다
let lastUpdateNote = null;
function checkLastUpdate() {
  const target = state.pendingUpdate;
  if (!target) return;
  delete state.pendingUpdate;
  if (app.getVersion() === target) {
    delete state.failedUpdate;
    lastUpdateNote = `v${target}으로 업데이트됐어요`;
  } else {
    state.failedUpdate = target;
    lastUpdateNote = `v${target} 업데이트가 실패했어요. 버튼으로 다시 시도하거나 zip을 직접 받아 주세요`;
  }
  saveState();
}

// 실행 직후엔 자동 업데이트 설정에 따라 바로 설치, 주기 확인은 ≡에 점만 표시
async function backgroundCheck(installNow) {
  try {
    const info = await checkForUpdate();
    if (!info.available) return;
    if (installNow && state.autoUpdate && app.isPackaged && state.failedUpdate !== info.latest) await runUpdate();
    else win.webContents.send('update-available', info.latest);
  } catch {
    // 오프라인 등: 다음 확인 때 다시 시도
  }
}

function initialPosition() {
  const b = state.bounds;
  if (b) {
    const onScreen = screen.getAllDisplays().some(({ workArea: a }) =>
      b.x + 40 > a.x && b.x < a.x + a.width - 40 && b.y >= a.y - 10 && b.y < a.y + a.height - 60);
    if (onScreen) return { x: b.x, y: b.y };
  }
  const a = screen.getPrimaryDisplay().workArea;
  return { x: a.x + a.width - WIN_W - 24, y: a.y + 24 };
}

// 개발 모드에서는 electron.exe에 앱 경로를 인자로 넘겨야 시작 시 실행이 동작한다
const loginArgs = () => (app.isPackaged ? [] : [path.resolve(app.getAppPath())]);
const getAutoStart = () =>
  app.getLoginItemSettings({ path: process.execPath, args: loginArgs() }).openAtLogin;
const setAutoStart = (on) =>
  app.setLoginItemSettings({ openAtLogin: on, path: process.execPath, args: loginArgs() });

function setAlwaysOnTop(on) {
  state.alwaysOnTop = on;
  win.setAlwaysOnTop(on, 'floating');
  win.webContents.send('pin-changed', on);
  saveState();
  buildTrayMenu();
}

// 큰 수족관을 숨기면 마우스가 있는 모니터 오른쪽 아래에 미니 입력 위젯을 띄운다
function showMini() {
  if (!mini) {
    mini = new BrowserWindow({
      width: MINI_W,
      height: MINI_H,
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: false,
      alwaysOnTop: true,
      backgroundColor: '#00000000',
      icon: path.join(__dirname, 'assets', 'icon.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.js') },
    });
    mini.loadFile(path.join(__dirname, 'renderer', 'mini.html'));
  }
  const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  mini.setBounds({ x: a.x + a.width - MINI_W - 8, y: a.y + a.height - MINI_H - 4, width: MINI_W, height: MINI_H });
  mini.show();
  mini.focus();
  mini.webContents.send('focus-input');
}

function showMain() {
  if (mini) mini.hide();
  win.show();
  win.focus();
}

function hideMain() {
  win.hide();
  showMini();
}

function toggleWindow() {
  if (win.isVisible()) hideMain();
  else showMain();
}

function broadcastTodos() {
  if (mini) mini.webContents.send('todos', state.todos);
}

function buildTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '큰 수족관 / 미니 위젯 전환', click: toggleWindow },
    { type: 'separator' },
    { label: '항상 위에 표시', type: 'checkbox', checked: state.alwaysOnTop, click: (i) => setAlwaysOnTop(i.checked) },
    { label: 'Windows 시작 시 실행', type: 'checkbox', checked: getAutoStart(), click: (i) => setAutoStart(i.checked) },
    { type: 'separator' },
    { label: '종료', click: () => app.quit() },
  ]));
}

function createWindow() {
  const pos = initialPosition();
  win = new BrowserWindow({
    ...pos,
    width: WIN_W,
    height: WIN_H,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: state.alwaysOnTop,
    backgroundColor: '#00000000',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.on('moved', () => {
    state.bounds = win.getBounds();
    saveState();
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) showMain(); });

  app.whenReady().then(() => {
    loadState();
    createWindow();
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets', 'icon.png')).resize({ width: 16, height: 16 }));
    tray.setToolTip('Bubbly 할 일 수족관');
    tray.on('click', toggleWindow);
    buildTrayMenu();
    checkLastUpdate();
    setTimeout(() => backgroundCheck(true), 5000);
    setInterval(() => backgroundCheck(false), 6 * 60 * 60 * 1000);
  });

  app.on('window-all-closed', () => app.quit());
}

ipcMain.handle('state:get', () => ({ todos: state.todos, alwaysOnTop: state.alwaysOnTop }));
ipcMain.on('todos:set', (_e, todos) => {
  state.todos = todos;
  saveState();
  broadcastTodos();
});
ipcMain.on('todos:add', (_e, text) => {
  const todo = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text, created: Date.now() };
  state.todos.push(todo);
  saveState();
  win.webContents.send('todo-added', todo);
  broadcastTodos();
});
ipcMain.on('win:hide', hideMain);
ipcMain.on('mini:expand', showMain);
ipcMain.on('win:toggle-pin', () => setAlwaysOnTop(!state.alwaysOnTop));

ipcMain.handle('settings:get', () => ({
  version: app.getVersion(),
  updateNote: lastUpdateNote,
  autoUpdate: state.autoUpdate,
  alwaysOnTop: state.alwaysOnTop,
  autoStart: getAutoStart(),
}));
ipcMain.on('settings:set', (_e, key, value) => {
  if (key === 'autoUpdate') {
    state.autoUpdate = value;
    saveState();
  } else if (key === 'alwaysOnTop') {
    setAlwaysOnTop(value);
  } else if (key === 'autoStart') {
    setAutoStart(value);
    buildTrayMenu();
  }
});
ipcMain.handle('update:run', runUpdate);
ipcMain.on('app:open-data', () => shell.openPath(app.getPath('userData')));
ipcMain.on('app:quit', () => app.quit());
