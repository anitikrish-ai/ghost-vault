import { describe, expect, it } from "vitest";
import {
  base64ToBytes,
  decryptJson,
  deriveVault,
  encryptJson,
  generatePassphrase,
  passphraseScore,
  PASSPHRASE_ALPHABET,
  VaultCryptoError,
} from "../../src/crypto/vault-crypto";

// ---- Reference implementation: a line for line copy of the ORIGINAL app logic ----
const enc = new TextEncoder();
const dec = new TextDecoder();
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
const b64 = (b: ArrayBuffer | Uint8Array) => {
  let s = "";
  new Uint8Array(b).forEach((x) => (s += String.fromCharCode(x)));
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function originalDerive(phrase: string) {
  const t = await crypto.subtle.importKey("raw", enc.encode(phrase), "PBKDF2", false, ["deriveBits"]);
  const n = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: enc.encode("ghost-vault-v1"), iterations: 25e4 },
    t,
    384,
  );
  return { id: hex(n.slice(0, 16)), key: await crypto.subtle.importKey("raw", n.slice(16), "AES-GCM", false, ["encrypt", "decrypt"]) };
}
const originalEncrypt = async (key: CryptoKey, v: unknown) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(v)));
  return { iv: b64(iv), ct: b64(ct) };
};
const originalDecrypt = async (key: CryptoKey, p: { iv: string; ct: string }) =>
  JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(p.iv) }, key, unb64(p.ct))));

const PHRASE = "correct horse battery staple 42!";
const NOTES = [{ id: "a1b2c3d4e5f6", title: "Bank", body: "PIN 1234", tags: ["money"], ts: 1700000000000, pin: true }];

describe("compatibility with the original Ghost Vault", () => {
  it("derives the same vault id and a key that interoperates", async () => {
    const [mine, original] = await Promise.all([deriveVault(PHRASE), originalDerive(PHRASE)]);
    expect(mine.id).toBe(original.id);
    expect(mine.id).toMatch(/^[0-9a-f]{32}$/);
    // original encrypts -> new code decrypts
    expect(await decryptJson(mine.key, await originalEncrypt(original.key, NOTES))).toEqual(NOTES);
    // new code encrypts -> original decrypts
    expect(await originalDecrypt(original.key, await encryptJson(mine.key, NOTES))).toEqual(NOTES);
  });

  it("produces the original payload shape: only iv (12 bytes) and ct", async () => {
    const { key } = await deriveVault(PHRASE);
    const payload = await encryptJson(key, NOTES);
    expect(Object.keys(payload).sort()).toEqual(["ct", "iv"]);
    expect(base64ToBytes(payload.iv)).toHaveLength(12);
  });

  it("uses a fresh IV for every encryption", async () => {
    const { key } = await deriveVault(PHRASE);
    const a = await encryptJson(key, NOTES);
    const b = await encryptJson(key, NOTES);
    expect(a.iv).not.toBe(b.iv);
    expect(a.ct).not.toBe(b.ct);
  });
});

describe("failure handling", () => {
  it("rejects a wrong passphrase without leaking content", async () => {
    const right = await deriveVault(PHRASE);
    const wrong = await deriveVault(PHRASE + "x");
    expect(wrong.id).not.toBe(right.id);
    const payload = await encryptJson(right.key, NOTES);
    await expect(decryptJson(wrong.key, payload)).rejects.toMatchObject({ code: "DECRYPT_FAILED" });
  });

  it("detects tampering (GCM authentication)", async () => {
    const { key } = await deriveVault(PHRASE);
    const payload = await encryptJson(key, NOTES);
    const bytes = base64ToBytes(payload.ct);
    bytes[0] ^= 1;
    const tampered = { iv: payload.iv, ct: btoa(String.fromCharCode(...bytes)) };
    await expect(decryptJson(key, tampered)).rejects.toBeInstanceOf(VaultCryptoError);
  });

  it.each([
    null,
    "text",
    [],
    {},
    { iv: 1, ct: 2 },
    { iv: "AAAA", ct: "AAAA" },
    { iv: "not base64!!", ct: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" },
  ])("rejects malformed payload %#", async (bad) => {
    const { key } = await deriveVault(PHRASE);
    await expect(decryptJson(key, bad)).rejects.toMatchObject({ code: "BAD_FORMAT" });
  });
});

describe("passphrase helpers", () => {
  it("generates five groups of five characters from the original alphabet", () => {
    for (let i = 0; i < 50; i += 1) {
      const p = generatePassphrase();
      expect(p).toMatch(/^[^-]{5}(-[^-]{5}){4}$/);
      for (const ch of p.replaceAll("-", "")) expect(PASSPHRASE_ALPHABET).toContain(ch);
    }
    expect(PASSPHRASE_ALPHABET).toHaveLength(55);
  });

  it("scores like the original strength meter", () => {
    expect(passphraseScore("")).toBe(0);
    expect(passphraseScore("abcdefgh")).toBe(40);
    expect(passphraseScore("Abcdefg1!")).toBe(45 + 10 + 10 + 20);
    expect(passphraseScore(generatePassphrase())).toBe(100);
  });
});
