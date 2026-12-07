import { BrowserWindow, ipcMain } from 'electron';
import { db } from './lib/db';
import * as schema from './lib/schema';
import crypto from 'crypto';
import { eq } from 'drizzle-orm';

/**
 * Manages the real-time shared queue and broadcasts updates.
 */
class QueueManager {
  broadcastToAll(event: string, data: any) {
    const windows = BrowserWindow.getAllWindows();
    windows.forEach(win => {
      // Don't send if window is destroyed
      if (!win.isDestroyed()) {
        win.webContents.send(event, data);
      }
    });
  }

  async getQueue() {
    return await db.select().from(schema.queueEntries).all();
  }

  async addToQueue(patientId: string, priority = false) {
    const current = await this.getQueue();
    const pos = current.length + 1;
    
    await db.insert(schema.queueEntries).values({
      id: crypto.randomUUID(),
      patientId,
      addedAt: new Date(),
      status: 'waiting',
      priority,
      position: pos
    });

    this.broadcastToAll('queue:updated', await this.getQueue());
  }

  async updateStatus(id: string, status: 'waiting' | 'in_consultation' | 'done') {
    await db.update(schema.queueEntries)
      .set({ status })
      .where(eq(schema.queueEntries.id, id));
    
    this.broadcastToAll('queue:updated', await this.getQueue());
  }

  setupHandlers() {
    ipcMain.handle('queue:get', async () => await this.getQueue());
    ipcMain.handle('queue:add', async (_, { patientId, priority }) => await this.addToQueue(patientId, priority));
    ipcMain.handle('queue:updateStatus', async (_, { id, status }) => await this.updateStatus(id, status));
  }
}

export const queueManager = new QueueManager();
