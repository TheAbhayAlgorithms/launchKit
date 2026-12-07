import crypto from "node:crypto";
import { getEnv } from "@/lib/env";

const KEY_PREFIX = "lk_live_";

/**
 * Generates a new organization API key, returning the one-time raw secret,
 * its recognizable display prefix, and its SHA-256 hash for storage.
 */
export function generateApiKey(): {
  rawKey: string;
  prefix: string;
  keyHash: string;
} {
  const randomPart = crypto.randomBytes(24).toString("hex");
  const rawKey = `${KEY_PREFIX}${randomPart}`;
  const prefix = rawKey.slice(0, KEY_PREFIX.length + 8);
  const keyHash = hashApiKey(rawKey);
  return { rawKey, prefix, keyHash };
}

/**
 * Computes a deterministic SHA-256 hex digest of an API key.
 */
export function hashApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey).digest("hex");
}

function getEncryptionKey(): Buffer {
  const env = getEnv();
  const source = env.ENCRYPTION_KEY ?? env.BETTER_AUTH_SECRET;
  return crypto.createHash("sha256").update(source).digest();
}

/**
 * Encrypts a secret (such as an outgoing webhook signing secret) with AES-256-GCM.
 */
export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypts a secret encrypted by `encryptSecret()`.
 */
export function decryptSecret(ciphertext: string): string {
  const [ivHex, tagHex, dataHex] = ciphertext.split(":");
  if (!ivHex || !tagHex || !dataHex) {
    throw new Error("Invalid encrypted secret format");
  }
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Computes an HMAC-SHA256 signature header for outgoing webhooks.
 */
export function signWebhookPayload(
  secret: string,
  timestampSec: number,
  rawBody: string
): string {
  const signedContent = `${timestampSec}.${rawBody}`;
  const sig = crypto
    .createHmac("sha256", secret)
    .update(signedContent)
    .digest("hex");
  return `t=${timestampSec},v1=${sig}`;
}
