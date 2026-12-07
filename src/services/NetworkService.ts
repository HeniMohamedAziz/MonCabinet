import { io, Socket } from 'socket.io-client';

type NetworkMode = 'standalone' | 'client';

class NetworkService {
  private mode: NetworkMode = (localStorage.getItem('moncabinet_mode') as NetworkMode) || 'standalone';
  private hostIp: string = localStorage.getItem('moncabinet_host_ip') || '';
  private socket: Socket | null = null;
  private listeners: Record<string, Function[]> = {};

  constructor() {
    this.initConnection();
  }

  private initConnection() {
    if (this.mode === 'client' && this.hostIp) {
      this.connectByIp(this.hostIp);
    } else if (this.mode === 'standalone') {
      // Connect to local server for real-time features even in standalone
      this.connectByIp('localhost');
    }
  }

  getMode() { return this.mode; }
  getHostIp() { return this.hostIp; }

  setMode(mode: NetworkMode, ip?: string) {
    this.mode = mode;
    localStorage.setItem('moncabinet_mode', mode);
    if (ip) {
      this.hostIp = ip;
      localStorage.setItem('moncabinet_host_ip', ip);
    }
    window.location.reload(); // Reload to apply changes globally
  }

  private connectByIp(ip: string) {
    const url = `http://${ip}:3000`;
    console.log(`[Network] Connecting to ${url}...`);
    this.socket = io(url);
    
    this.socket.on('connect', () => console.log(`[Network] Connected to ${ip}`));
    this.socket.on('connect_error', (err) => console.error('[Network] Connection Error:', err));
    
    // Relay socket events to internal listeners (Queue, Chat updates, etc.)
    const relayEvents = ['queue:updated', 'chat:received'];
    relayEvents.forEach(evt => {
      this.socket?.on(evt, (data) => {
        if (this.listeners[evt]) {
          this.listeners[evt].forEach(fn => fn(data));
        }
      });
    });
  }

  async invoke(channel: string, ...args: any[]): Promise<any> {
    if (this.mode === 'standalone') {
      return window.ipc.invoke(channel, ...args);
    }

    // Client Mode: Proxy via HTTP
    const url = `http://${this.hostIp}:3000/ipc/${channel}`;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ args })
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.error);
      return data.result;
    } catch (err) {
      console.error(`[Network Error] Failed to invoke ${channel}:`, err);
      throw err;
    }
  }

  // Real-time Chat specifically via Socket
  sendChatMessage(msg: { senderRole: string; content: string }) {
    if (!this.socket?.connected) {
      console.warn('[Network] Socket not connected. Cannot send message.');
    }
    this.socket?.emit('chat:send', msg);
  }

  on(event: string, callback: (...args: any[]) => void) {
    // Socket-driven events should always use the listeners map
    const socketEvents = ['queue:updated', 'chat:received'];
    
    if (socketEvents.includes(event)) {
      if (!this.listeners[event]) this.listeners[event] = [];
      this.listeners[event].push(callback);
    } else {
      // Standard Electron IPC events
      window.ipc.on(event, callback);
    }
  }

  off(event: string, callback: (...args: any[]) => void) {
    if (this.listeners[event]) {
      this.listeners[event] = this.listeners[event].filter(fn => fn !== callback);
    }
    // Electron IPC cleanup (if supported by preload)
    if (window.ipc.off) {
      window.ipc.off(event, callback);
    }
  }
}



export const networkService = new NetworkService();
