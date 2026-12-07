import { app, BrowserWindow, ipcMain } from 'electron'
import path from 'path'
import { initDatabase } from './lib/db'
import { setupIpcHandlers, handlers } from './ipc/handlers'
import { queueManager } from './queue'
import { setupPdfPrinting } from './pdf/printer'
import { startCloudSyncDaemon } from './sync'
import { startLanServer } from './lanServer'

// In CJS output __dirname works natively; this is the compiled dist-electron dir
process.env.DIST = path.join(__dirname, '../dist')
process.env.VITE_PUBLIC = app.isPackaged
  ? process.env.DIST
  : path.join(process.env.DIST as string, '../public')

let win: BrowserWindow | null = null

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    win.loadFile(path.join(process.env.DIST as string, 'index.html'))
  }
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.whenReady().then(() => {
  initDatabase()
  setupIpcHandlers()
  queueManager.setupHandlers()
  setupPdfPrinting()
  startCloudSyncDaemon()
  
  // Start LAN Server (Host mode by default for now, can be toggled via settings UI later)
  startLanServer(handlers);
  
  createWindow()
  ipcMain.handle('ping', () => 'pong')
})

