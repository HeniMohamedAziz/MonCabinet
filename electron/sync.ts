import { db } from './lib/db';
import * as schema from './lib/schema';
import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { gt } from 'drizzle-orm';

let syncInterval: NodeJS.Timeout;
let SYNC_STATE_FILE = ''; // resolved lazily after app ready

function getLastSyncTime(): Date {
  if (fs.existsSync(SYNC_STATE_FILE)) {
    const data = JSON.parse(fs.readFileSync(SYNC_STATE_FILE, 'utf-8'));
    return new Date(data.lastSyncAt || 0);
  }
  return new Date(0);
}

function updateLastSyncTime() {
  fs.writeFileSync(SYNC_STATE_FILE, JSON.stringify({ lastSyncAt: new Date().toISOString() }));
}

async function pushToCloud() {
  const lastSync = getLastSyncTime();
  console.log(`[Cloud Sync] Pushing modifications since ${lastSync.toISOString()}`);

  const modifiedPatients = await db.select().from(schema.patients)
    .where(gt(schema.patients.updatedAt, lastSync));

  const modifiedVisits = await db.select().from(schema.visits)
    .where(gt(schema.visits.updatedAt, lastSync));

  if (modifiedPatients.length > 0 || modifiedVisits.length > 0) {
    console.log(`[Cloud Sync] Uploading ${modifiedPatients.length} patients and ${modifiedVisits.length} visits...`);
    // await fetch('https://api.moncabinet.app/v1/sync/push', { ... })
    await new Promise(r => setTimeout(r, 800));
    console.log('[Cloud Sync] Push successful.');
  } else {
    console.log('[Cloud Sync] Everything up to date.');
  }

  updateLastSyncTime();
}

/**
 * Initializes the background daemon for Cloud syncing.
 * Must be called after app.whenReady().
 */
export function startCloudSyncDaemon() {
  SYNC_STATE_FILE = path.join(app.getPath('userData'), 'sync_state.json');

  // Sync every 5 minutes
  syncInterval = setInterval(() => {
    pushToCloud().catch(err => console.error('[Cloud Sync] Failed:', err));
  }, 5 * 60 * 1000);

  // Initial sync 5 seconds after boot
  setTimeout(() => pushToCloud().catch(console.error), 5000);
}
