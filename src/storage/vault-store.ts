/**
 * Centralised persistence. Only ciphertext records and non-sensitive
 * preferences ever reach browser storage. Plaintext notes never do.
 */
import { assertPayloadShape, type EncryptedPayload } from "../crypto/vault-crypto";

export interface StoredVault extends EncryptedPayload {
  /** Time of the last write, epoch milliseconds. */
  t: number;
}

export type StorageErrorCode = "unavailable" | "quota" | "corrupt" | "unknown";

export class StorageError extends Error {
  readonly code: StorageErrorCode;
  constructor(code: StorageErrorCode, message: string) {
    super(message);
    this.name = "StorageError";
    this.code = code;
  }
}

export interface VaultStore {
  /** True when records survive a reload. */
  readonly persistent: boolean;
  read(id: string): Promise<StoredVault | null>;
  write(id: string, record: StoredVault): Promise<void>;
  remove(id: string): Promise<void>;
  listIds(): Promise<string[]>;
  clearAll(): Promise<void>;
}

export const VAULT_PREFIX = "ghostvault:v1:vault:";
export const PREFS_KEY = "ghostvault:v1:prefs";
const NAMESPACE = "ghostvault:v1:";

function isQuotaError(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED")
  );
}

function parseRecord(raw: string): StoredVault {
  try {
    const value: unknown = JSON.parse(raw);
    assertPayloadShape(value);
    const t = (value as { t?: unknown }).t;
    return { iv: value.iv, ct: value.ct, t: typeof t === "number" ? t : 0 };
  } catch {
    throw new StorageError("corrupt", "The saved vault data is damaged.");
  }
}

export class LocalStorageVaultStore implements VaultStore {
  readonly persistent = true;
  constructor(private readonly storage: Storage) {}

  async read(id: string): Promise<StoredVault | null> {
    let raw: string | null;
    try {
      raw = this.storage.getItem(VAULT_PREFIX + id);
    } catch {
      throw new StorageError("unavailable", "Browser storage is not available.");
    }
    return raw === null ? null : parseRecord(raw);
  }

  async write(id: string, record: StoredVault): Promise<void> {
    try {
      this.storage.setItem(VAULT_PREFIX + id, JSON.stringify(record));
    } catch (error) {
      if (isQuotaError(error)) throw new StorageError("quota", "Browser storage is full.");
      throw new StorageError("unavailable", "Browser storage is not available.");
    }
  }

  async remove(id: string): Promise<void> {
    try {
      this.storage.removeItem(VAULT_PREFIX + id);
    } catch {
      throw new StorageError("unavailable", "Browser storage is not available.");
    }
  }

  async listIds(): Promise<string[]> {
    try {
      const ids: string[] = [];
      for (let i = 0; i < this.storage.length; i += 1) {
        const key = this.storage.key(i);
        if (key?.startsWith(VAULT_PREFIX)) ids.push(key.slice(VAULT_PREFIX.length));
      }
      return ids;
    } catch {
      throw new StorageError("unavailable", "Browser storage is not available.");
    }
  }

  async clearAll(): Promise<void> {
    try {
      const keys: string[] = [];
      for (let i = 0; i < this.storage.length; i += 1) {
        const key = this.storage.key(i);
        if (key?.startsWith(NAMESPACE)) keys.push(key);
      }
      keys.forEach((key) => this.storage.removeItem(key));
    } catch {
      throw new StorageError("unavailable", "Browser storage is not available.");
    }
  }
}

/** Used when browser storage is blocked. Nothing survives a reload. */
export class MemoryVaultStore implements VaultStore {
  readonly persistent = false;
  private readonly records = new Map<string, StoredVault>();
  async read(id: string) {
    return this.records.get(id) ?? null;
  }
  async write(id: string, record: StoredVault) {
    this.records.set(id, record);
  }
  async remove(id: string) {
    this.records.delete(id);
  }
  async listIds() {
    return [...this.records.keys()];
  }
  async clearAll() {
    this.records.clear();
  }
}

/** Picks localStorage when it really works, otherwise a temporary in-memory store. */
export function createVaultStore(): VaultStore {
  try {
    const probe = `${NAMESPACE}probe`;
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return new LocalStorageVaultStore(window.localStorage);
  } catch {
    return new MemoryVaultStore();
  }
}
