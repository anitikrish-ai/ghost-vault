# Ghost Vault

Account-free, end-to-end encrypted vault built with **Lenso UI** (`@lenso/ui`, `@lenso/tokens`, StyleX) and React 19.

## Run
```sh
npm install
npm run dev        # development
npm run build      # typecheck + production build -> dist/vault.html (single self-contained file)
```

## How it works
- Secret phrase -> PBKDF2 (250k, SHA-256) -> vault id + AES-256-GCM key. Only ciphertext is stored.
- Sync uses the `claude.use("db")` runtime of a published claude.ai artifact. Outside claude.ai it runs local-only
  (in-memory); swap `ref.get/set/delete` in `src/App.tsx` for your own backend to sync elsewhere.
- Features: notes, tags, search, sort, pin, edit, copy, encrypted export/import, auto-lock, wipe, light/dark theme.

## Honest limits
Private, not anonymous: hosting and sign-in providers can still see that you connected. Lose the phrase = data is unrecoverable.
