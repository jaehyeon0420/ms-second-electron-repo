import { app, BrowserWindow, Menu, ipcMain, Tray, nativeImage, dialog, session } from 'electron'; // Added dialog
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow = null;
let tray = null; // Tray instance
let isQuitting = false; // Flag to check if we are really quitting

// Handle IPC request for environment variables
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

ipcMain.handle('get-env', (event, key) => {
// ... existing get-env logic
  if (key === 'GEMINI_API_KEY') {
    return process.env.GEMINI_API_KEY || '';
  }
  return undefined;
});

// Handle window control IPC requests
// ... keep existing window handles ...
ipcMain.handle('window-minimize', () => {
  if (mainWindow) {
    mainWindow.minimize();
  }
});

ipcMain.handle('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.restore();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.handle('window-restore', () => {
  if (mainWindow) {
    mainWindow.restore();
  }
});

ipcMain.handle('window-close', () => {
  if (mainWindow) {
    mainWindow.close(); // Only close triggers the close event listener logic
  }
});

ipcMain.handle('window-is-maximized', () => {
  return mainWindow ? mainWindow.isMaximized() : false;
});

// --- Session Cookie Management ---
const COOKIE_NAME = 'deepnexus_session';
// Since we don't have a real server domain, we associate cookies with a custom scheme or localhost
// Electron cookies are associated with a URL. We'll use a consistent one.
const COOKIE_URL = 'https://deepnexus.app'; 

ipcMain.handle('cookie-set', async (event, token) => {
  const cookie = {
    url: COOKIE_URL,
    name: COOKIE_NAME,
    value: token,
    secure: true,
    httpOnly: true,
    sameSite: 'strict',
    expirationDate: Math.floor(Date.now() / 1000) + (60 * 60 * 24 * 7) // 7 days from now
  };
  try {
    await session.defaultSession.cookies.set(cookie);
    return { success: true };
  } catch (error) {
    console.error('Failed to set cookie:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('cookie-get', async () => {
  try {
    const cookies = await session.defaultSession.cookies.get({ url: COOKIE_URL, name: COOKIE_NAME });
    if (cookies.length > 0) {
      // Check for expiration explicitly if needed, but get() returns valid ones
      return cookies[0].value;
    }
    return null;
  } catch (error) {
    console.error('Failed to get cookie:', error);
    return null;
  }
});

ipcMain.handle('cookie-remove', async () => {
  try {
    await session.defaultSession.cookies.remove(COOKIE_URL, COOKIE_NAME);
    return { success: true };
  } catch (error) {
    console.error('Failed to remove cookie:', error);
    return { success: false, error: error.message };
  }
});

function createTray() {
  const iconPath = app.isPackaged 
    ? path.join(__dirname, '../dist/titlebar-icon.png') 
    : path.join(__dirname, '../public/titlebar-icon.png');
    
  const trayIcon = nativeImage.createFromPath(iconPath);
  tray = new Tray(trayIcon.resize({ width: 16, height: 16 })); // Resize for tray
  tray.setToolTip('Deep Nexus');

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Deep Nexus', enabled: false }, // Label Updated
    { type: 'separator' },
    { 
      label: '알림 설정', 
      submenu: [
        { label: '알림 켜기', type: 'radio', checked: true },
        { label: '알림 끄기', type: 'radio', checked: false }
      ]
    },
    { type: 'separator' },
    { 
      label: '탐색 및 보고', 
      click: () => {
        mainWindow.show();
        mainWindow.webContents.send('navigate-to-feature', 'CHAT');
      }
    },
    { 
      label: '이메일 전송', 
      click: () => {
        mainWindow.show();
        mainWindow.webContents.send('navigate-to-feature', 'EMAIL');
      }
    },
    { 
      label: '사내 알림', 
      click: () => {
        mainWindow.show();
        mainWindow.webContents.send('navigate-to-feature', 'NOTIFY');
      }
    },
    { 
      label: '회의실 예약', 
      click: () => {
        mainWindow.show();
        mainWindow.webContents.send('navigate-to-feature', 'CALENDAR');
      }
    },
    { type: 'separator' },
    { 
      label: '로그아웃', 
      click: () => {
        mainWindow.show();
        mainWindow.webContents.send('logout');
      }
    },
    { 
      label: '종료', 
      click: async () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.maximize(); // Requested double key behavior
    }
  });
}

function createWindow() {
  // Create the browser window with frameless design
  mainWindow = new BrowserWindow({
    width: 800,
    height: 800,
    minWidth: 400,
    minHeight: 600,
    frame: false, // Remove default title bar
    center: true, // Center window on screen
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
      webSecurity: true,
    },
    icon: app.isPackaged 
      ? path.join(__dirname, '../dist/titlebar-icon.png') 
      : path.join(__dirname, '../public/titlebar-icon.png'), 
    show: false, // Don't show until ready
  });

  // Remove default menu bar
  Menu.setApplicationMenu(null);

  // Load the app
  const isDev = !app.isPackaged;

  if (isDev) {
    // Development: Load from Vite dev server
    mainWindow.loadURL('http://localhost:3000');
    // Open DevTools in development
    //mainWindow.webContents.openDevTools();
  } else {
    // Production: Load from built files
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    
    // Focus on window
    if (isDev) {
      mainWindow.focus();
    }
  });

  // Handle window close event to hide instead of quit
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide(); // Hide to tray
      return false;
    }
  });

  // Handle external links
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    // Open external URLs in default browser
    require('electron').shell.openExternal(url);
    return { action: 'deny' };
  });
}

// This method will be called when Electron has finished initialization
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    // Someone tried to run a second instance, we should focus our window.
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.focus();

      // Show the "Already Running" dialog
      dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: '알림',
        message: 'Deep Nexus가 이미 실행중입니다',
        buttons: ['확인'],
        icon: app.isPackaged 
          ? path.join(__dirname, '../dist/titlebar-icon.png') 
          : path.join(__dirname, '../public/titlebar-icon.png'), 
      });
    }
  });

  app.whenReady().then(() => {
    createTray(); // Initialize Tray
    createWindow();

    app.on('activate', () => {
      // On macOS, re-create window when dock icon is clicked
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });
}

// Quit when all windows are closed, except on macOS
// Modified: Since we are a tray app, we don't quit on window-all-closed effectively
// because we intercept the close event. But if for some reason windows are closed (forcefully),
// we might want to stay alive.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // Do nothing if we want to stay in tray.
    // However, since we intercept closing, this event might not be reached easily
    // unless isQuitting is true.
    if (isQuitting) {
      app.quit();
    }
  }
});

// Security: Prevent new window creation
app.on('web-contents-created', (event, contents) => {
  contents.on('new-window', (navigationEvent, navigationUrl) => {
    navigationEvent.preventDefault();
    require('electron').shell.openExternal(navigationUrl);
  });
});

