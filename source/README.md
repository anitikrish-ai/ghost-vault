# Ghost Vault

A private notes vault that encrypts everything in your browser. No account, no server, no tracking.
Built with React, TypeScript, Vite and [Lenso UI](https://github.com/LioRael/lenso-ui) (`@lenso/ui` 0.12.1, StyleX).

## Scripts
| Command | Purpose |
| --- | --- |
| `npm install` | Install dependencies (lockfile: `package-lock.json`) |
| `npm run dev` | Dev server |
| `npm run build` | Typecheck and production build into `dist/` |
| `npm run preview` | Serve `dist/` on port 4173 |
| `npm test` | Unit tests (crypto compatibility, storage, notes) |
| `npm run test:e2e` | Playwright tests against the preview server (needs `playwright` and a Chromium) |
| `npm run lint` | oxlint |
| `npm run theme` | Regenerate `src/styles/ghost-theme.css` |

## Features
Create or unlock vaults, notes with tags, pin, search and sort, encrypted backup export and import, Markdown export, change passphrase, auto-lock, light and dark themes, grid or list layout, keyboard shortcuts, Security, Help, Privacy and Terms pages.

## Layout
`src/crypto` (isolated cryptography), `src/storage` (all persistence), `src/domain` (notes), `src/hooks` (session, auto-lock, prefs), `src/components` (UI), `docs/` (research and analysis).

## Cryptography (unchanged from the original app)
PBKDF2-SHA-256, 250,000 iterations, salt `ghost-vault-v1`, 384 bits: bytes 0-15 vault id, 16-47 AES-256-GCM key. Random 12 byte IV per save. Backup file is exactly `{ "iv", "ct" }` in base64, so old and new backups are interchangeable.

## Security headers
`index.html` carries a strict CSP meta tag. `public/_headers` (Netlify, Cloudflare Pages) and `public/vercel.json` add the same policy plus `frame-ancestors`. `style-src-attr 'unsafe-inline'` is required because Lenso sets CSS variables through style attributes.
