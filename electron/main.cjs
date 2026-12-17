// Windows (desktop) wrapper: serves the built app from dist/ over a private app:// scheme.
const { app, BrowserWindow, ipcMain, protocol, session } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const DIST = path.join(__dirname, '..', 'dist');
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.task': 'application/octet-stream',
  '.tflite': 'application/octet-stream',
};

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

async function serve(request) {
  const { pathname } = new URL(request.url);
  const rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  const file = path.normalize(path.join(DIST, rel));
  if (file !== DIST && !file.startsWith(DIST + path.sep)) return new Response('Forbidden', { status: 403 });
  try {
    const body = await fs.readFile(file);
    const type = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
    return new Response(body, { headers: { 'content-type': type } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 480,
    minHeight: 360,
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    title: 'Jutsu Cam',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      autoplayPolicy: 'no-user-gesture-required',
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });
  // Keep navigation inside the app; never open other sites in this window.
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('app://')) e.preventDefault();
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.loadURL('app://bundle/index.html');
}

// Meeting mode: keep the page at 16:9, which video calls expect. The page reports its own size,
// because the window's frame (and the hidden menu bar) are not part of what OBS captures.
ipcMain.on('meeting-aspect', (event, msg) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || typeof msg !== 'object' || msg === null) return;
  const pw = Number(msg.width);
  const ph = Number(msg.height);
  if (msg.on !== true || !(pw > 0) || !(ph > 0)) {
    win.setAspectRatio(0);
    return;
  }
  const [ow, oh] = win.getSize();
  const extra = { width: Math.max(0, ow - pw), height: Math.max(0, oh - ph) };
  const targetH = Math.round((pw * 9) / 16);
  win.setSize(ow, targetH + extra.height);
  // extraSize only works on macOS; on Windows the ratio covers the whole window, frame included.
  if (process.platform === 'darwin') win.setAspectRatio(16 / 9, extra);
  else win.setAspectRatio(ow / (targetH + extra.height));
});

app.whenReady().then(() => {
  protocol.handle('app', serve);
  // Only the camera ("media") is ever allowed.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === 'media'));
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'media');
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
