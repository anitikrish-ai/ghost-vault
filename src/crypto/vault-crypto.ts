/**
 * Ghost Vault cryptography.
 *
 * Every parameter below is identical to the original Ghost Vault application so
 * that existing backups keep opening and new backups open in the original:
 *
 *  - PBKDF2, SHA-256, 250,000 iterations, fixed UTF-8 salt "ghost-vault-v1", 384 bits
 *  - bytes 0..15  -> vault id (hex, 32 characters)
 *  - bytes 16..47 -> AES-256-GCM key (non-extractable)
 *  - AES-GCM with a random 12 byte IV per encryption and no additional data
 *  - plaintext is JSON.stringify(notes)
 *  - serialized payload is { iv: base64, ct: base64 } (ciphertext followed by the 16 byte tag)
 *
 * Nothing in this module logs, stores or exposes the passphrase or plaintext.
 */

export const KDF_PARAMS = Object.freeze({
  hash: "SHA-256",
  iterations: 250_000,
  salt: "ghost-vault-v1",
  bits: 384,
});

export const IV_BYTES = 12;
const GCM_TAG_BYTES = 16;
export const MIN_PASSPHRASE_LENGTH = 8;

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

export interface VaultKeys {
  /** Public identifier derived from the passphrase. It is not a secret key. */
  id: string;
  key: CryptoKey;
}

export interface EncryptedPayload {
  iv: string;
  ct: string;
}

export type CryptoErrorCode = "BAD_FORMAT" | "DECRYPT_FAILED" | "BAD_CONTENT";

export class VaultCryptoError extends Error {
  readonly code: CryptoErrorCode;
  constructor(code: CryptoErrorCode, message: string) {
    super(message);
    this.name = "VaultCryptoError";
    this.code = code;
  }
}

export function bytesToHex(bytes: ArrayBuffer | Uint8Array): string {
  return Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export function bytesToBase64(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < view.length; i += chunk) {
    binary += String.fromCharCode(...view.subarray(i, i + chunk));
  }
  return btoa(binary);
}

const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

export function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  if (typeof value !== "string" || value.length === 0 || !BASE64_PATTERN.test(value)) {
    throw new VaultCryptoError("BAD_FORMAT", "Value is not valid base64.");
  }
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

export async function deriveVault(passphrase: string): Promise<VaultKeys> {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: KDF_PARAMS.hash,
      salt: encoder.encode(KDF_PARAMS.salt),
      iterations: KDF_PARAMS.iterations,
    },
    material,
    KDF_PARAMS.bits,
  );
  const key = await crypto.subtle.importKey("raw", bits.slice(16), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
  return { id: bytesToHex(bits.slice(0, 16)), key };
}

export async function encryptJson(key: CryptoKey, value: unknown): Promise<EncryptedPayload> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(JSON.stringify(value)),
  );
  return { iv: bytesToBase64(iv), ct: bytesToBase64(ciphertext) };
}

/** Structural check only. It never touches the key. */
export function assertPayloadShape(payload: unknown): asserts payload is EncryptedPayload {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    throw new VaultCryptoError("BAD_FORMAT", "The data is not a Ghost Vault payload.");
  }
  const { iv, ct } = payload as Record<string, unknown>;
  if (typeof iv !== "string" || typeof ct !== "string") {
    throw new VaultCryptoError("BAD_FORMAT", "The payload is missing its iv or ct field.");
  }
  if (base64ToBytes(iv).length !== IV_BYTES) {
    throw new VaultCryptoError("BAD_FORMAT", "The payload has an invalid iv.");
  }
  if (base64ToBytes(ct).length <= GCM_TAG_BYTES) {
    throw new VaultCryptoError("BAD_FORMAT", "The payload has an invalid ciphertext.");
  }
}

export async function decryptJson(key: CryptoKey, payload: unknown): Promise<unknown> {
  assertPayloadShape(payload);
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(payload.iv) },
      key,
      base64ToBytes(payload.ct),
    );
  } catch {
    throw new VaultCryptoError(
      "DECRYPT_FAILED",
      "The data could not be decrypted with this passphrase.",
    );
  }
  try {
    return JSON.parse(decoder.decode(plain));
  } catch {
    throw new VaultCryptoError("BAD_CONTENT", "The decrypted data is not valid.");
  }
}

// ---------------------------------------------------------------------------
// Passphrase helpers
// ---------------------------------------------------------------------------

/** Same 55 character alphabet as the original (no i, l, o, I, O, 0, 1). */
export const PASSPHRASE_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const GROUPS = 5;
const GROUP_LENGTH = 5;

/** Five groups of five characters, drawn without modulo bias. */
export function generatePassphrase(): string {
  const size = PASSPHRASE_ALPHABET.length; // 55
  const limit = Math.floor(256 / size) * size; // 220
  const groups: string[] = [];
  for (let g = 0; g < GROUPS; g += 1) {
    let group = "";
    while (group.length < GROUP_LENGTH) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      for (const byte of bytes) {
        if (byte < limit && group.length < GROUP_LENGTH) {
          group += PASSPHRASE_ALPHABET[byte % size];
        }
      }
    }
    groups.push(group);
  }
  return groups.join("-");
}

/** Same scoring formula as the original strength bar, 0 to 100. */
export function passphraseScore(passphrase: string): number {
  return Math.min(
    100,
    Math.min(passphrase.length * 5, 60) +
      (/[A-Z]/.test(passphrase) ? 10 : 0) +
      (/\d/.test(passphrase) ? 10 : 0) +
      (/[^\w]/.test(passphrase) ? 20 : 0),
  );
}

export type StrengthLabel = "empty" | "weak" | "fair" | "strong";

export function strengthLabel(score: number): StrengthLabel {
  if (score <= 0) return "empty";
  if (score < 55) return "weak";
  if (score < 85) return "fair";
  return "strong";
}
