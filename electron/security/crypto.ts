import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';

/**
 * Encrypts a string payload securely using AES-256-GCM.
 * @param text The string to encrypt (e.g. JSON stringified license token)
 * @param secretKey 32-byte secret key (could be derived from hardware fingerprint)
 */
export function encrypt(text: string, secretKey: string): { ciphertext: string; iv: string; authTag: string } {
  // Ensure the secret key is exactly 32 bytes for AES-256
  const key = crypto.createHash('sha256').update(secretKey).digest();
  
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  let ciphertext = cipher.update(text, 'utf8', 'hex');
  ciphertext += cipher.final('hex');
  
  const authTag = cipher.getAuthTag().toString('hex');
  
  return {
    ciphertext,
    iv: iv.toString('hex'),
    authTag
  };
}

/**
 * Decrypts an AES-256-GCM encrypted payload.
 */
export function decrypt(ciphertext: string, iv: string, authTag: string, secretKey: string): string {
  try {
    const key = crypto.createHash('sha256').update(secretKey).digest();
    const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(iv, 'hex'));
    
    decipher.setAuthTag(Buffer.from(authTag, 'hex'));
    
    let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    throw new Error('Decryption failed, possible tampering detected.');
  }
}
