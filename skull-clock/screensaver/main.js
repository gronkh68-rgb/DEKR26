'use strict';
const { app, BrowserWindow, screen, ipcMain, dialog } = require('electron');
const path = require('path');

// Windows ruft Bildschirmschoner auf mit: /s (starten), /c (einstellen), /p <hwnd> (Vorschau)
const args = process.argv.slice(1).map(a => a.toLowerCase());
const has = (...names) => args.some(a => names.some(n => a === n || a.startsWith(n + ':')));
const isConfig  = has('/c', '-c');
const isPreview = has('/p', '-p');
const windowed  = has('--window');          // Testmodus: normales Fenster
const saverMode = !windowed && !isConfig && !isPreview;

if (isPreview) app.quit();                  // Mini-Vorschau im Windows-Dialog: nichts anzeigen

ipcMain.on('saver-quit', () => app.quit());

function createWindows() {
  if (windowed) {
    const w = new BrowserWindow({ width: 1100, height: 620, backgroundColor: '#000',
      webPreferences: { preload: path.join(__dirname, 'preload.js') } });
    w.setMenuBarVisibility(false);
    w.loadFile(path.join(__dirname, 'app', 'index.html'));
    return;
  }
  // Ein Vollbildfenster pro Monitor
  screen.getAllDisplays().forEach(d => {
    const w = new BrowserWindow({
      x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height,
      frame: false, fullscreen: true, alwaysOnTop: true, skipTaskbar: true,
      backgroundColor: '#000', show: false,
      webPreferences: { preload: path.join(__dirname, 'preload.js') }
    });
    w.setMenuBarVisibility(false);
    w.once('ready-to-show', () => w.show());
    w.loadFile(path.join(__dirname, 'app', 'index.html'), { query: { saver: '1' } });
  });
}

app.whenReady().then(() => {
  if (isConfig) {
    dialog.showMessageBoxSync({ type: 'info', title: 'Skull Clock',
      message: 'Skull Clock', detail: 'Es gibt keine Einstellungen.\nZeitabstände: MIN_PAUSE / MAX_PAUSE in app/index.html.' });
    app.quit();
  } else if (saverMode || windowed) {
    createWindows();
  }
});

app.on('window-all-closed', () => app.quit());
