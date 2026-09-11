const KDF_ITERATIONS = 600_000;
const encoder = new TextEncoder();

export interface EncryptedApiKey {
  version: 1;
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

function encode(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function decode(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return Uint8Array.from(bytes).buffer;
}

function additionalData(userId: string, profileId: string): Uint8Array {
  return encoder.encode(`novel-generator\0${userId}\0${profileId}\0v1`);
}

async function deriveKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  if (!password) throw new Error('An unlock password is required.');
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: toArrayBuffer(salt), iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptApiKey(
  password: string,
  userId: string,
  profileId: string,
  apiKey: string,
): Promise<EncryptedApiKey> {
  if (!apiKey) throw new Error('An API key is required.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, KDF_ITERATIONS);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: toArrayBuffer(additionalData(userId, profileId)) },
    key,
    encoder.encode(apiKey),
  );
  return {
    version: 1,
    iterations: KDF_ITERATIONS,
    salt: encode(salt),
    iv: encode(iv),
    ciphertext: encode(new Uint8Array(ciphertext)),
  };
}

export async function decryptApiKey(
  encrypted: EncryptedApiKey,
  password: string,
  userId: string,
  profileId: string,
): Promise<string> {
  if (encrypted.version !== 1) throw new Error('Unsupported encrypted key format.');
  const salt = decode(encrypted.salt);
  const iv = decode(encrypted.iv);
  const key = await deriveKey(password, salt, encrypted.iterations);
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: toArrayBuffer(additionalData(userId, profileId)) },
    key,
    toArrayBuffer(decode(encrypted.ciphertext)),
  );
  return new TextDecoder().decode(plaintext);
}

function storageKey(userId: string, profileId: string): string {
  return `novel-generator:encrypted-provider-key:v1:${userId}:${profileId}`;
}

export function loadEncryptedApiKey(userId: string, profileId: string): EncryptedApiKey | null {
  const raw = localStorage.getItem(storageKey(userId, profileId));
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as EncryptedApiKey;
    return value.version === 1 ? value : null;
  } catch {
    return null;
  }
}

export function saveEncryptedApiKey(userId: string, profileId: string, value: EncryptedApiKey): void {
  localStorage.setItem(storageKey(userId, profileId), JSON.stringify(value));
}

export function deleteEncryptedApiKey(userId: string, profileId: string): void {
  localStorage.removeItem(storageKey(userId, profileId));
}
