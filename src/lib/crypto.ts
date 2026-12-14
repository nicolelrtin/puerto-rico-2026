import type { EncryptedEnvelope } from '../types';

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function toBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
  return base64ToBytes(b64);
}

async function deriveKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  usage: KeyUsage[]
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usage
  );
}

export async function decryptPayload<T>(
  envelope: EncryptedEnvelope,
  passphrase: string
): Promise<T> {
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ct = base64ToBytes(envelope.ct);

  const key = await deriveKey(passphrase, salt, envelope.iterations, ['decrypt']);
  const plainBuf = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ct as BufferSource
  );
  const dec = new TextDecoder();
  return JSON.parse(dec.decode(plainBuf)) as T;
}

export async function encryptObject(
  obj: unknown,
  passphrase: string
): Promise<string> {
  const salt = window.crypto.getRandomValues(new Uint8Array(12));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const iterations = 100000;
  const key = await deriveKey(passphrase, salt, iterations, ['encrypt']);
  const enc = new TextEncoder();
  const plainBytes = enc.encode(JSON.stringify(obj));

  const cipherBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plainBytes as BufferSource
  );

  const cipherBytes = new Uint8Array(cipherBuf);
  const packed = new Uint8Array(salt.length + iv.length + cipherBytes.length);
  packed.set(salt, 0);
  packed.set(iv, salt.length);
  packed.set(cipherBytes, salt.length + iv.length);

  return toBase64Url(packed);
}

export async function decryptObject<T>(
  encoded: string,
  passphrase: string
): Promise<T> {
  const packed = fromBase64Url(encoded.trim());
  if (packed.length < 28) {
    throw new Error('Invalid sync token');
  }
  const salt = packed.slice(0, 12);
  const iv = packed.slice(12, 24);
  const cipherBytes = packed.slice(24);
  const iterations = 100000;

  const key = await deriveKey(passphrase, salt, iterations, ['decrypt']);
  const plainBuf = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    cipherBytes as BufferSource
  );
  const dec = new TextDecoder();
  return JSON.parse(dec.decode(plainBuf)) as T;
}
