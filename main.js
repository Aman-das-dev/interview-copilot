const { app, BrowserWindow, desktopCapturer, ipcMain } = require('electron');
const path = require('path');

// Register custom protocol (interview-copilot://)
if (process.defaultApp) {
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient('interview-copilot', process.execPath, [path.resolve(process.argv[1])]);
  }
} else {
  app.setAsDefaultProtocolClient('interview-copilot');
}

const isDev = process.env.NODE_ENV === 'development';

let mainWindow;

/**
 * Create the always-on-top Electron overlay window and load either the Vite dev
 * server or the built production bundle.
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 450,
    height: 700,
    alwaysOnTop: true, // Keep it above Zoom/Teams
    transparent: false, // Made solid so the user can see it
    frame: true, // Added frame so it shows up normally
    backgroundColor: '#0f172a', // Dark theme background
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  if (isDev) {
    // Load Vite dev server
    mainWindow.loadURL('http://localhost:5175');
  } else {
    // Load built files
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
  }

  // Pass-through clicks to underlying apps for the transparent part
  // mainWindow.setIgnoreMouseEvents(true, { forward: true });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Setup IPC handlers for capturing audio/video streams
/**
 * Return available screen/window capture sources with data-URL thumbnails.
 */
ipcMain.handle('GET_SOURCES', async (event, types) => {
  const sources = await desktopCapturer.getSources({ types });
  return sources.map(source => ({
    id: source.id,
    name: source.name,
    thumbnail: source.thumbnail.toDataURL()
  }));
});
