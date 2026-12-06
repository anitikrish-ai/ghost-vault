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
- Follows Apple HIG: glass only on floating controls (nav bar, tab bar, sheets), standard-material cards for content, one tinted primary action per view, 44 pt targets, large titles, Reduce Motion / Reduce Transparency / Increase Contrast support.
- Features: notes with tags + color labels, search, sort, grid/list, pin, edit, copy (auto-clears clipboard), password inserter, encrypted export/import, auto-lock, double-Esc panic lock, privacy blur on focus loss, keyboard shortcuts (N, /), Auto/Light/Dark, 8 vector wallpapers + upload your own (dim/blur), 8 accent colors, text size, density, Smooth mode, live FPS meter.
- Lenso components used: Glass, Button, TextField, TextArea, SearchField, SegmentedControl, Meter, Sheet, Menu, AlertDialog, Switch, Slider, Chip, Toast, ThemeScope, GlassProvider.

## Honest limits
Private, not anonymous: hosting and sign-in providers can still see that you connected. Lose the phrase = data is unrecoverable.
