const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen } = require('electron');
const path = require('path');
const fs = require('fs');

const WIN_W = 340;
const WIN_H = 580;

let win = null;
let tray = null;
let state = { todos: [], bounds: null, alwaysOnTop: false };
let saveTimer = null;

const dataFile = () => path.join(app.getPath('userData'), 'bubbly.json');

function loadState() {
  try {
    state = { ...state, ...JSON.parse(fs.readFileSync(dataFile(), 'utf8')) };
  } catch {
    // 첫 실행이거나 파일이 깨졌으면 기본값 사용
  }
}

function saveState() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.mkdirSync(path.dirname(dataFile()), { recursive: true });
    fs.writeFileSync(dataFile(), JSON.stringify(state, null, 2));
  }, 200);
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

function toggleWindow() {
  if (win.isVisible()) win.hide();
  else { win.show(); win.focus(); }
}

function buildTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '위젯 보이기 / 숨기기', click: toggleWindow },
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
  app.on('second-instance', () => { if (win) { win.show(); win.focus(); } });

  app.whenReady().then(() => {
    loadState();
    createWindow();
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets', 'icon.png')).resize({ width: 16, height: 16 }));
    tray.setToolTip('Bubbly 할 일 수족관');
    tray.on('click', toggleWindow);
    buildTrayMenu();
  });

  app.on('window-all-closed', () => app.quit());
}

ipcMain.handle('state:get', () => ({ todos: state.todos, alwaysOnTop: state.alwaysOnTop }));
ipcMain.on('todos:set', (_e, todos) => { state.todos = todos; saveState(); });
ipcMain.on('win:hide', () => win.hide());
ipcMain.on('win:toggle-pin', () => setAlwaysOnTop(!state.alwaysOnTop));
