import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { encrypt, decrypt } from './crypto';
import { getHardwareFingerprint } from './fingerprint';

let CLOCK_FILE_PATH = '';

export function initClockTracking(): void {
  // Store securely in user data
  CLOCK_FILE_PATH = path.join(app.getPath('userData'), 'sys_tic.bin');
}

/**
 * Validates the system clock. Returns true if valid, throws error if tampered.
 */
export function validateSystemClock(): boolean {
  if (!fs.existsSync(CLOCK_FILE_PATH)) {
    // First time run, set current time
    updateSystemClockRecord();
    return true;
  }

  try {
    const data = JSON.parse(fs.readFileSync(CLOCK_FILE_PATH, 'utf-8'));
    const hwid = getHardwareFingerprint();
    const decrypted = decrypt(data.ciphertext, data.iv, data.authTag, hwid);
    
    const lastTime = parseInt(decrypted, 10);
    const now = Date.now();

    if (now < lastTime) {
      throw new Error(`System clock rollback detected! Last known time: ${new Date(lastTime).toISOString()}`);
    }

    return true;
  } catch (error) {
    throw new Error('Failed to validate system clock: ' + (error as Error).message);
  }
}

/**
 * Updates the recorded system clock. Call this periodically.
 */
export function updateSystemClockRecord(): void {
  if (!CLOCK_FILE_PATH) return;

  const now = Date.now().toString();
  const hwid = getHardwareFingerprint();
  
  const encrypted = encrypt(now, hwid);
  
  fs.writeFileSync(CLOCK_FILE_PATH, JSON.stringify(encrypted));
}
