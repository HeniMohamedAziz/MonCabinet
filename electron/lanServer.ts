import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { db } from './lib/db';
import * as schema from './lib/schema';
import { eq, desc } from 'drizzle-orm';
import crypto from 'crypto';
import os from 'os';

const PORT = 3000;

export function startLanServer(mainIpcHandlers: Record<string, Function>) {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: "*" }
  });

  app.use(cors());
  app.use(express.json());

  // 1. Discovery Endpoint
  app.get('/ping', (req, res) => {
    res.json({ ok: true, name: 'MonCabinet-Host', version: '1.0.0' });
  });

  // 2. Proxy IPC Handlers over HTTP for Clients
  app.post('/ipc/:channel', async (req, res) => {
    const { channel } = req.params;
    const args = req.body.args || [];
    
    // We expect the main process to pass us the list of handlers
    if (mainIpcHandlers[channel]) {
      try {
        const result = await mainIpcHandlers[channel](null, ...args);
        res.json({ success: true, result });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message });
      }
    } else {
      res.status(404).json({ success: false, error: 'Unknown IPC channel' });
    }
  });

  // 3. Real-time Events (Queue, Chat)
  io.on('connection', (socket) => {
    console.log('[LAN Server] Client connected:', socket.id);

    socket.on('chat:send', async (msgData) => {
      const newMessage = {
        id: crypto.randomUUID(),
        ...msgData,
        timestamp: new Date()
      };
      // Save message
      db.insert(schema.messages).values(newMessage).run();
      // Broadcast to EVERYONE (including the sender and Host)
      io.emit('chat:received', newMessage);
    });

    socket.on('disconnect', () => {
      console.log('[LAN Server] Client disconnected');
    });
  });

  // Function to broadcast internal events to network clients
  const broadcast = (event: string, data: any) => {
    io.emit(event, data);
  };

  httpServer.listen(PORT, '0.0.0.0', () => {
    const interfaces = os.networkInterfaces();
    const addresses: string[] = [];
    for (const k in interfaces) {
      for (const k2 in interfaces[k]!) {
        const address = interfaces[k]![k2];
        if (address.family === 'IPv4' && !address.internal) {
          addresses.push(address.address);
        }
      }
    }
    console.log(`[LAN Server] Running at: ${addresses.map(ip => `http://${ip}:${PORT}`).join(', ')}`);
  });

  return { broadcast };
}
