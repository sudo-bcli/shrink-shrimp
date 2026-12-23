const { app, BrowserWindow, dialog, ipcMain, shell, Menu } = require('electron');
const path = require('node:path');
const { Batch } = require('./lib/batch');

const testMode = !app.isPackaged && (process.argv.includes('--smoke-test') || process.argv.includes('--capture-demo'));
if (testMode) {
  const fs = require('node:fs');
  const temp = fs.mkdtempSync(path.join(app.getPath('temp'), 'shrimp-test-'));
  app.setPath('userData', temp);
  app.setPath('sessionData', temp);
  app.commandLine.appendSwitch('force-device-scale-factor', '1');
}

let win;
let batch;
let closing = false;
if (process.platform === 'win32') app.setAppUserModelId('io.github.sudo-bcli.shrink-shrimp');

function createWindow() {
  closing = false;
  win = new BrowserWindow({
    title: 'Shrink Shrimp',
    width: 800, height: 560, minWidth: 640, minHeight: 500,
    useContentSize: true, backgroundColor: '#0d0e1c', show: false,
    icon: path.join(__dirname, 'assets/icon/app.png'),
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    titleBarOverlay: { color: '#101126', symbolColor: '#f7f6ff', height: 47 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      backgroundThrottling: !testMode
    }
  });
  const view = win.webContents;
  view.setWindowOpenHandler(() => ({ action: 'deny' }));
  view.on('will-navigate', event => event.preventDefault());
  view.on('will-attach-webview', event => event.preventDefault());
  view.session.setPermissionRequestHandler((_wc, _permission, reply) => reply(false));

  batch = new Batch(() => {
    if (!view.isDestroyed()) view.send('changed', batch.snapshot());
    if (closing && !batch.controller) win?.close();
  });
  win.on('close', event => {
    if (batch.controller) {
      event.preventDefault();
      closing = true;
      batch.stop();
    }
  });
  win.on('closed', () => { win = null; });
  win.once('ready-to-show', () => {
    if (!testMode) win.show();
  });
  win.loadFile(path.join(__dirname, 'assets/index.html')).then(async () => {
    await batch.detect();
    if (testMode) {
      const { run } = require('./tools/smoke');
      await run(win, batch, process.argv.includes('--capture-demo'));
      app.quit();
    }
  }).catch(error => {
    console.error(error);
    app.exit(1);
  });
}

function handle(name, fn) {
  ipcMain.handle(name, (event, ...args) => {
    if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) return;
    return fn(...args);
  });
}

handle('snapshot', () => batch.snapshot());
handle('detect', () => batch.detect());
// A user click can open only the official page. Never run an installer or a shell command.
handle('ghostscript-download', () => shell.openExternal('https://ghostscript.com/releases/gsdnld.html'));
handle('pick', async () => {
  if (batch.phase !== 'idle') return;
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (!canceled) return batch.add(filePaths);
});
handle('drop', files => batch.add(files));
handle('remove', id => batch.remove(id));
handle('clear', () => batch.clear());
handle('start', preset => batch.start(preset));
handle('stop', () => batch.stop());
handle('reveal', id => {
  const item = batch.items.find(row => row.id === id);
  if (item?.output) shell.showItemInFolder(item.output);
});

app.whenReady().then(() => {
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
  createWindow();
  app.on('activate', () => { if (!win) createWindow(); });
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
