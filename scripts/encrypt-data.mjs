import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const passphrase = process.env.TRIP_PASSPHRASE;
if (!passphrase || !passphrase.trim()) {
  console.error('ERROR: TRIP_PASSPHRASE environment variable is required.');
  process.exit(1);
}

const rootDir = process.cwd();
const sourcePath = path.join(rootDir, 'data', 'trip-data.source.json');
const outPath = path.join(rootDir, 'public', 'trip-data.enc.json');

if (!fs.existsSync(sourcePath)) {
  console.error(`ERROR: Missing source file at ${sourcePath}`);
  process.exit(1);
}

const rawJson = fs.readFileSync(sourcePath, 'utf8');
// Validate JSON syntax before encrypting
JSON.parse(rawJson);

const iterations = 250000;
const salt = crypto.randomBytes(16);
const iv = crypto.randomBytes(12);
const key = crypto.pbkdf2Sync(passphrase, salt, iterations, 32, 'sha256');

const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
const encrypted = Buffer.concat([
  cipher.update(Buffer.from(rawJson, 'utf8')),
  cipher.final(),
]);
const authTag = cipher.getAuthTag();

// Web Crypto API expects ciphertext + 16-byte auth tag concatenated
const combined = Buffer.concat([encrypted, authTag]);

const envelope = {
  v: 1,
  alg: 'AES-GCM',
  kdf: 'PBKDF2-SHA256',
  iterations,
  salt: salt.toString('base64'),
  iv: iv.toString('base64'),
  ct: combined.toString('base64'),
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(envelope, null, 2) + '\n', 'utf8');
console.log(`Encrypted ${sourcePath} -> ${outPath} (${combined.length} bytes)`);
