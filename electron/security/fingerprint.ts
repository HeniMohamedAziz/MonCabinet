import { machineIdSync } from 'node-machine-id';
import crypto from 'crypto';

/**
 * Gets the hardware fingerprint which incorporates the underlying machine identifier.
 * We hash it using SHA-256 for a consistent 64-character hex string.
 */
export function getHardwareFingerprint(): string {
  try {
    const rawId = machineIdSync(true); // true = original value (not hashed yet)
    return crypto.createHash('sha256').update(rawId).digest('hex');
  } catch (error) {
    console.error('Failed to generate machine fingerprint:', error);
    throw new Error('Hardware fingerprinting failed. Cannot secure license.');
  }
}
