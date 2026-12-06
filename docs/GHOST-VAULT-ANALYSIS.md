# Ghost Vault analysis (original `Ghost_Vault.html`)

The original is a single Vite-built HTML file (about 642 KB). It bundles React 19, an early Lenso UI build and the application. The app is one component (`lg`) plus a small crypto module. The original file was not modified.

## Cryptography (recovered exactly)

| Aspect | Original behaviour |
| --- | --- |
| Key derivation | PBKDF2, hash SHA-256, 250,000 iterations, fixed salt `ghost-vault-v1` (UTF-8), 384 bits output |
| Split | bytes 0 to 15: vault id (32 hex chars). bytes 16 to 47: AES-256-GCM key (non-extractable `CryptoKey`) |
| Cipher | AES-GCM, random 12-byte IV per save, no additional data |
| Plaintext | `JSON.stringify(notes)` where `notes` is an array |
| Serialization | `{ "iv": base64(iv), "ct": base64(ciphertext + tag) }` |
| Stored document | `{ iv, ct, t: Date.now() }` under `vaults/<vaultId>` in the Claude artifact `db` capability |
| Backup file | `ghost-vault-backup.json` containing exactly `{ "iv", "ct" }`, encrypted with the current session key |
| Import | decrypt with the current session key, then append notes whose `id` is not already present |
| Passphrase | at least 8 characters; generator makes 5 groups of 5 characters from a 55 character alphabet (no `i l o I O 0 1`), joined with `-`; strength bar (length x5 up to 60, +10 uppercase, +10 digit, +20 symbol) |

Note model: `{ id: 12 hex chars, title, body, tags: string[], ts: epoch ms, pin: boolean }`.

## Screens and behaviour

- **Unlock screen:** one phrase field (show when generated), strength bar, "Open / create vault" and "Generate". There is no separate create step: any phrase opens a vault; a new phrase opens an empty one.
- **Vault screen:** sticky bar (sync status, Theme, Export, Import, Wipe with tap-again confirmation, Lock). Composer (title, body, comma separated tags, Save or Update). Search, sort (Newest, Oldest, A to Z), auto-lock choice (No lock, 1m, 5m, 15m), tag chips as filters, note cards with Copy, Pin or Unpin, Edit, Delete (tap again). Item count footer. Toast messages.
- **Pinned notes** sort first. Search matches title, body and tags (case-insensitive).
- **Auto-lock:** idle timer reset by click, keydown, touchstart, mousemove. The "1m" mode also locks when the tab becomes hidden. Lock clears the key, notes and form state.
- **Theme:** follows `prefers-color-scheme` at start, manual toggle afterwards.

## Platform specific dependencies

1. `claude.use("db")` is a runtime capability that exists only inside Claude artifacts. It is why the original could "sync across devices". Outside that runtime it is absent, so the original falls back to **memory only**: nothing survives a reload.
2. `claude.use("downloads")` is also an artifact capability used for export. A normal browser uses a Blob download instead.

## Limitations of the original

1. A wrong phrase silently opens a different, empty vault (the vault id is derived from the phrase), so a typo looks like data loss.
2. No persistence without the artifact runtime.
3. Import only works with the same phrase and has no validation of decrypted content, so a malformed payload can crash rendering.
4. Fixed, public salt (acceptable only because the phrase is high entropy; weak phrases are guessable offline).
5. Destructive actions confirm only by tapping twice; delete and wipe cannot be undone.
6. Aurora gradients, emoji, pill controls and always-moving backgrounds; some copy is unclear ("Wipe", "Cross-device sync is unavailable here").
7. Sort comparator and search ignore accents; no keyboard shortcuts; limited labels for assistive technology.
8. Clipboard write is not cleared after use.

## Required improvements (and compatibility decisions)

- Keep KDF, salt, iteration count, key split, IV size, JSON plaintext and `{iv, ct}` format unchanged so old backups import and new backups open in the old app.
- Replace the artifact `db` with encrypted local storage (`localStorage`, ciphertext only, keyed by vault id). Cross-device sync is **not** reproduced because it depends on a Claude-only runtime; encrypted backup files replace it and this is documented as a behavioural change.
- Distinguish "create" from "unlock" on this device: an unknown phrase asks for confirmation before creating a new vault, which prevents typo-created empty vaults.
- Validate backups (shape, base64, IV length, authentication, note schema) before merging; never overwrite existing notes silently.
- Safe handling when storage is unavailable or full; real confirmation dialogs; sturdier auto-lock; accessible labels; responsive layout; rewritten English copy; Privacy and Terms pages.

## Additions in this version

Security and Help pages, change passphrase (re-encrypts under the new vault id, old record removed only after the new one is written), unencrypted Markdown export behind a warning, keyboard shortcuts (N, /, L, ?), grid or list layout, and an encrypted size readout in Settings. None of these change the backup or crypto format.
