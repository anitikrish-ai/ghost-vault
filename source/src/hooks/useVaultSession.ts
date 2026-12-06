import { useCallback, useEffect, useRef, useState } from "react";
import {
  assertPayloadShape,
  decryptJson,
  deriveVault,
  encryptJson,
  MIN_PASSPHRASE_LENGTH,
  VaultCryptoError,
  type VaultKeys,
} from "../crypto/vault-crypto";
import {
  mergeNotes,
  notesToMarkdown,
  NoteValidationError,
  validateNotes,
  type Note,
} from "../domain/notes";
import { StorageError, VAULT_PREFIX, type StorageErrorCode, type VaultStore } from "../storage/vault-store";

export type SessionStatus = "locked" | "unlocked";
export type SaveState = "idle" | "saving" | "saved" | "error";
export type LockReason = "manual" | "idle" | "hidden" | "erased" | "changed-elsewhere";

export type AccessResult =
  | { ok: true }
  | { ok: false; reason: "too-short" | "not-found" | "exists" | "damaged" | "storage" };

export type ImportFailure =
  | "too-large"
  | "not-json"
  | "bad-format"
  | "wrong-key"
  | "bad-content";

export class ImportError extends Error {
  readonly reason: ImportFailure;
  constructor(reason: ImportFailure) {
    super(reason);
    this.name = "ImportError";
    this.reason = reason;
  }
}

export interface ImportPreview {
  incoming: Note[];
  added: number;
  skipped: number;
}

const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

export function useVaultSession(store: VaultStore) {
  const [status, setStatus] = useState<SessionStatus>("locked");
  const [notes, setNotes] = useState<Note[]>([]);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<StorageErrorCode | null>(null);
  const [lockReason, setLockReason] = useState<LockReason | null>(null);

  const keysRef = useRef<VaultKeys | null>(null);
  const notesRef = useRef<Note[]>([]);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const lastWriteRef = useRef(0);

  const persist = useCallback(() => {
    const keys = keysRef.current;
    if (!keys) return queueRef.current;
    const snapshot = notesRef.current;
    setSaveState("saving");
    queueRef.current = queueRef.current.then(async () => {
      try {
        const payload = await encryptJson(keys.key, snapshot);
        const t = Date.now();
        lastWriteRef.current = t;
        await store.write(keys.id, { ...payload, t });
        if (keysRef.current === keys && notesRef.current === snapshot) {
          setSaveState("saved");
          setSaveError(null);
        }
      } catch (error) {
        if (keysRef.current === keys) {
          setSaveState("error");
          setSaveError(error instanceof StorageError ? error.code : "unknown");
        }
      }
    });
    return queueRef.current;
  }, [store]);

  const lock = useCallback((reason: LockReason = "manual") => {
    keysRef.current = null;
    notesRef.current = [];
    setNotes([]);
    setSaveState("idle");
    setSaveError(null);
    setLockReason(reason);
    setStatus("locked");
  }, []);

  const open = useCallback((keys: VaultKeys, initial: Note[], saved: boolean) => {
    keysRef.current = keys;
    notesRef.current = initial;
    setNotes(initial);
    setSaveState(saved ? "saved" : "idle");
    setSaveError(null);
    setLockReason(null);
    setStatus("unlocked");
  }, []);

  const hasVaults = useCallback(async () => {
    try {
      return (await store.listIds()).length > 0;
    } catch {
      return false;
    }
  }, [store]);

  const unlock = useCallback(
    async (passphrase: string): Promise<AccessResult> => {
      if (passphrase.length < MIN_PASSPHRASE_LENGTH) return { ok: false, reason: "too-short" };
      await queueRef.current;
      try {
        const keys = await deriveVault(passphrase);
        const record = await store.read(keys.id);
        if (!record) return { ok: false, reason: "not-found" };
        const initial = validateNotes(await decryptJson(keys.key, record));
        lastWriteRef.current = record.t;
        open(keys, initial, true);
        return { ok: true };
      } catch (error) {
        if (error instanceof StorageError) {
          return { ok: false, reason: error.code === "corrupt" ? "damaged" : "storage" };
        }
        if (error instanceof VaultCryptoError || error instanceof NoteValidationError) {
          return { ok: false, reason: "damaged" };
        }
        return { ok: false, reason: "storage" };
      }
    },
    [open, store],
  );

  const create = useCallback(
    async (passphrase: string): Promise<AccessResult> => {
      if (passphrase.length < MIN_PASSPHRASE_LENGTH) return { ok: false, reason: "too-short" };
      await queueRef.current;
      try {
        const keys = await deriveVault(passphrase);
        if (await store.read(keys.id)) return { ok: false, reason: "exists" };
        const payload = await encryptJson(keys.key, []);
        const t = Date.now();
        await store.write(keys.id, { ...payload, t });
        lastWriteRef.current = t;
        open(keys, [], true);
        return { ok: true };
      } catch (error) {
        if (error instanceof StorageError && error.code === "corrupt") {
          return { ok: false, reason: "damaged" };
        }
        return { ok: false, reason: "storage" };
      }
    },
    [open, store],
  );

  const commit = useCallback(
    (next: Note[]) => {
      notesRef.current = next;
      setNotes(next);
      return persist();
    },
    [persist],
  );

  const exportBackup = useCallback(async (): Promise<string> => {
    const keys = keysRef.current;
    if (!keys) throw new Error("Vault is locked.");
    return JSON.stringify(await encryptJson(keys.key, notesRef.current));
  }, []);

  const previewImport = useCallback(async (file: File): Promise<ImportPreview> => {
    const keys = keysRef.current;
    if (!keys) throw new Error("Vault is locked.");
    if (file.size > MAX_BACKUP_BYTES) throw new ImportError("too-large");
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      throw new ImportError("not-json");
    }
    try {
      assertPayloadShape(parsed);
      const incoming = validateNotes(await decryptJson(keys.key, parsed));
      const { added, skipped } = mergeNotes(notesRef.current, incoming);
      return { incoming, added, skipped };
    } catch (error) {
      if (error instanceof VaultCryptoError) {
        throw new ImportError(
          error.code === "DECRYPT_FAILED" ? "wrong-key" : error.code === "BAD_FORMAT" ? "bad-format" : "bad-content",
        );
      }
      if (error instanceof NoteValidationError) throw new ImportError("bad-content");
      throw error;
    }
  }, []);

  const applyImport = useCallback(
    (incoming: Note[]) => {
      const result = mergeNotes(notesRef.current, incoming);
      commit(result.merged);
      return result;
    },
    [commit],
  );

  const changePassphrase = useCallback(
    async (current: string, next: string): Promise<"ok" | "wrong-current" | "too-short" | "exists" | "storage"> => {
      const old = keysRef.current;
      if (!old) return "storage";
      if (next.length < MIN_PASSPHRASE_LENGTH) return "too-short";
      try {
        if ((await deriveVault(current)).id !== old.id) return "wrong-current";
        const fresh = await deriveVault(next);
        if (fresh.id === old.id) return "exists";
        await queueRef.current;
        if (await store.read(fresh.id)) return "exists";
        const payload = await encryptJson(fresh.key, notesRef.current);
        const t = Date.now();
        await store.write(fresh.id, { ...payload, t });
        // Switch only after the new record is safely written, then remove the old one.
        keysRef.current = fresh;
        lastWriteRef.current = t;
        await store.remove(old.id);
        setSaveState("saved");
        setSaveError(null);
        return "ok";
      } catch {
        return "storage";
      }
    },
    [store],
  );

  const exportMarkdown = useCallback(() => notesToMarkdown(notesRef.current), []);

  const eraseVault = useCallback(async () => {
    const keys = keysRef.current;
    if (!keys) return;
    await queueRef.current;
    await store.remove(keys.id);
    lock("erased");
  }, [lock, store]);

  const eraseEverything = useCallback(async () => {
    await queueRef.current;
    await store.clearAll();
    lock("erased");
  }, [lock, store]);

  // Keep several tabs consistent: adopt newer data, or lock if the vault was erased elsewhere.
  useEffect(() => {
    if (status !== "unlocked" || !store.persistent) return;
    const onStorage = async (event: StorageEvent) => {
      const keys = keysRef.current;
      if (!keys || event.key !== VAULT_PREFIX + keys.id) return;
      if (event.newValue === null) return lock("erased");
      try {
        const record = await store.read(keys.id);
        if (!record || record.t <= lastWriteRef.current) return;
        const next = validateNotes(await decryptJson(keys.key, record));
        lastWriteRef.current = record.t;
        notesRef.current = next;
        setNotes(next);
      } catch {
        lock("changed-elsewhere");
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [lock, status, store]);

  return {
    status,
    notes,
    saveState,
    saveError,
    lockReason,
    persistent: store.persistent,
    hasVaults,
    unlock,
    create,
    lock,
    commit,
    retrySave: persist,
    exportBackup,
    previewImport,
    applyImport,
    changePassphrase,
    exportMarkdown,
    eraseVault,
    eraseEverything,
  };
}

export type VaultSession = ReturnType<typeof useVaultSession>;
