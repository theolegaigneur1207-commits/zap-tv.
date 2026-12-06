// Zap TV pour Windows : la même interface que sur la TV, dans une fenêtre d'application.
// - Pas de blocage CORS : l'API Xtream et les playlists se chargent depuis n'importe quel serveur.
// - DNS sécurisé (Cloudflare) pour éviter les blocages DNS du fournisseur d'accès.
// - Lecture dans l'app (HLS, MP4) ; bouton « Ouvrir dans VLC » pour les formats que Chrome ne lit pas.
const { app, BrowserWindow, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let win = null;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
}

function setSecureDns(on) {
  try {
    app.configureHostResolver({
      secureDnsMode: on ? 'secure' : 'off',
      secureDnsServers: on ? ['https://cloudflare-dns.com/dns-query', 'https://dns.google/dns-query'] : [],
    });
  } catch (e) {
    // ancienne version : on garde le DNS du système
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 880,
    minWidth: 900,
    minHeight: 560,
    backgroundColor: '#0e0c15',
    title: 'Zap TV',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: false,
      webSecurity: false, // indispensable pour lire les serveurs IPTV qui ne gèrent pas le CORS
      backgroundThrottling: false,
    },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'app', 'index.html'));

  // Les liens externes (bande-annonce…) s'ouvrent dans le navigateur
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file:')) {
      e.preventDefault();
      if (/^https?:/i.test(url)) shell.openExternal(url);
    }
  });
  // F11 : plein écran
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    }
  });
}

function findVlc() {
  const env = process.env;
  const candidates = [
    path.join(env['ProgramFiles'] || 'C:\\Program Files', 'VideoLAN', 'VLC', 'vlc.exe'),
    path.join(env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'VideoLAN', 'VLC', 'vlc.exe'),
    path.join(env['LOCALAPPDATA'] || '', 'Programs', 'VideoLAN', 'VLC', 'vlc.exe'),
  ];
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

ipcMain.handle('zap:vlc', (e, url, title) => {
  const vlc = findVlc();
  if (!vlc) {
    shell.openExternal('https://www.videolan.org/vlc/');
    return 'missing';
  }
  const args = [url, '--fullscreen', '--network-caching=3000'];
  if (title) args.push('--meta-title=' + title);
  spawn(vlc, args, { detached: true, stdio: 'ignore' }).unref();
  return 'ok';
});
ipcMain.on('zap:dns', (e, on) => setSecureDns(on));
ipcMain.on('zap:link', (e, url) => {
  if (/^https?:/i.test(url)) shell.openExternal(url);
});
ipcMain.on('zap:fullscreen', () => {
  if (win) win.setFullScreen(!win.isFullScreen());
});

app.whenReady().then(() => {
  setSecureDns(true);
  createWindow();
});
app.on('window-all-closed', () => app.quit());
