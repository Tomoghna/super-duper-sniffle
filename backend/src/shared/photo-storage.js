import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

function encryptionKey() {
  const encoded = process.env.PHOTO_ENCRYPTION_KEY;
  const key = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
  if (key.length !== 32) {
    throw new Error("PHOTO_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
  }
  return key;
}

function storageDirectory() {
  const directory = process.env.PHOTO_STORAGE_DIR;
  if (!directory) throw new Error("PHOTO_STORAGE_DIR is required.");
  return directory;
}

export function validatePhotoEncryptionEnvironment() {
  encryptionKey();
  storageDirectory();
}

export async function writeEncryptedPhoto(id, contents) {
  const key = encryptionKey();
  const directory = storageDirectory();
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(contents), cipher.final()]);
  const payload = Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
  const filePath = path.join(directory, `${id}.enc`);
  await writeFile(filePath, payload, { flag: "wx", mode: 0o600 });
  return filePath;
}

export async function readEncryptedPhoto(id) {
  const key = encryptionKey();
  const payload = await readFile(path.join(storageDirectory(), `${id}.enc`));
  if (payload.length < 29) throw new Error("Stored photo is invalid.");
  const iv = payload.subarray(0, 12);
  const authTag = payload.subarray(12, 28);
  const encrypted = payload.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

export async function removeEncryptedPhoto(id) {
  try {
    await unlink(path.join(storageDirectory(), `${id}.enc`));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}
