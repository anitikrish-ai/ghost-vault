import { describe, expect, it } from "vitest";
import { LocalStorageVaultStore, MemoryVaultStore, StorageError, VAULT_PREFIX } from "../../src/storage/vault-store";

class FakeStorage implements Storage {
  data = new Map<string, string>();
  failWrites: DOMException | null = null;
  get length() { return this.data.size; }
  clear() { this.data.clear(); }
  getItem(k: string) { return this.data.get(k) ?? null; }
  key(i: number) { return [...this.data.keys()][i] ?? null; }
  removeItem(k: string) { this.data.delete(k); }
  setItem(k: string, v: string) { if (this.failWrites) throw this.failWrites; this.data.set(k, v); }
}
const rec = { iv: "AAAAAAAAAAAAAAAA", ct: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", t: 5 };

describe("LocalStorageVaultStore", () => {
  it("round-trips records and lists ids", async () => {
    const s = new LocalStorageVaultStore(new FakeStorage());
    await s.write("abc", rec);
    expect(await s.read("abc")).toEqual(rec);
    expect(await s.listIds()).toEqual(["abc"]);
    await s.remove("abc");
    expect(await s.read("abc")).toBeNull();
  });
  it("reports quota and corruption distinctly", async () => {
    const fake = new FakeStorage();
    const s = new LocalStorageVaultStore(fake);
    fake.failWrites = new DOMException("full", "QuotaExceededError");
    await expect(s.write("a", rec)).rejects.toMatchObject({ code: "quota" });
    fake.failWrites = null;
    fake.data.set(VAULT_PREFIX + "bad", "{not json");
    await expect(s.read("bad")).rejects.toBeInstanceOf(StorageError);
  });
  it("clearAll only removes Ghost Vault keys", async () => {
    const fake = new FakeStorage();
    fake.data.set("other-app", "keep");
    const s = new LocalStorageVaultStore(fake);
    await s.write("a", rec);
    await s.clearAll();
    expect([...fake.data.keys()]).toEqual(["other-app"]);
  });
  it("never stores anything but the ciphertext record", async () => {
    const fake = new FakeStorage();
    await new LocalStorageVaultStore(fake).write("a", rec);
    expect(JSON.parse(fake.getItem(VAULT_PREFIX + "a")!)).toEqual(rec);
  });
});

describe("MemoryVaultStore", () => {
  it("is not persistent", async () => {
    const s = new MemoryVaultStore();
    expect(s.persistent).toBe(false);
    await s.write("a", rec);
    expect(await s.read("a")).toEqual(rec);
  });
});
