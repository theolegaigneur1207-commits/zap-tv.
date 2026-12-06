// Pont entre la page Zap et Windows (lecteur VLC, DNS sécurisé, plein écran)
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ZapDesk', {
  platform: process.platform,
  setSecureDns: (on) => ipcRenderer.send('zap:dns', !!on),
  openVlc: (url, title) => ipcRenderer.invoke('zap:vlc', String(url || ''), String(title || '')),
  openLink: (url) => ipcRenderer.send('zap:link', String(url || '')),
  fullscreen: () => ipcRenderer.send('zap:fullscreen'),
});
