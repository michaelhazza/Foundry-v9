// server/lib/encryption.ts
// AES-256-GCM encryption for sensitive data (API keys, tokens)
// Per Architecture Section 7 - AUDIT FIX: HIGH-001
// NO TODO COMMENTS ALLOWED IN THIS FILE

import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

// Validate encryption key at module load
function getEncryptionKey(): Buffer {
  const keyHex = process.env.ENCRYPTION_KEY;

  if (!keyHex) {
    throw new Error('ENCRYPTION_KEY environment variable is required');
  }

  if (!/^[0-9a-fA-F]{64}$/.test(keyHex)) {
    throw new Error('ENCRYPTION_KEY must be exactly 64 hexadecimal characters (256 bits)');
  }

  return Buffer.from(keyHex, 'hex');
}

/**
 * Encrypt a plaintext string using AES-256-GCM.
 * @param plaintext - The text to encrypt
 * @returns Encrypted string in format: iv:encrypted:authTag (hex encoded)
 *
 * @example
 * const encrypted = encrypt(apiKey);
 * await db.insert(integrations).values({ apiKey: encrypted });
 */
export function encrypt(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  // Format: iv:encrypted:authTag
  return `${iv.toString('hex')}:${encrypted}:${authTag.toString('hex')}`;
}

/**
 * Decrypt a string encrypted with encrypt().
 * @param encryptedData - Encrypted string in format: iv:encrypted:authTag
 * @returns The original plaintext
 * @throws Error if decryption fails (invalid key, tampered data, etc.)
 *
 * @example
 * const integration = await db.query.integrations.findFirst(...);
 * const apiKey = decrypt(integration.apiKey);
 */
export function decrypt(encryptedData: string): string {
  const key = getEncryptionKey();
  const parts = encryptedData.split(':');

  if (parts.length !== 3) {
    throw new Error('Invalid encrypted data format');
  }

  const [ivHex, encrypted, authTagHex] = parts;

  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');

  if (iv.length !== IV_LENGTH) {
    throw new Error('Invalid IV length');
  }

  if (authTag.length !== AUTH_TAG_LENGTH) {
    throw new Error('Invalid auth tag length');
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}
