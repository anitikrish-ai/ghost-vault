# Ghost Vault

Account-free, end-to-end encrypted notes vault. One self-contained HTML file —
no build step, no framework, no dependencies.

## Run it
Just open `vault.html` in a browser. There's nothing to install or build.

## How it works
- Your secret phrase -> PBKDF2 (250,000 iterations, SHA-256) -> a vault id and an
  AES-256-GCM key, entirely in your browser. Only ciphertext is ever written out.
- On claude.ai, sync uses the artifact's own `claude.use("db")` runtime, addressed
  by a hash of your phrase (`vaults/<id>`) — so the vault is keyed by the phrase
  itself, not by whose account opens the page. Outside claude.ai (or for anyone
  who declines sync) it runs local-only on that device. To sync through your own
  backend elsewhere, swap the `S.db` / `S.ref` calls in the `<script>` block for
  your own storage API — the `get()/set()/delete()` shape is all it expects.
- Follows Apple HIG: glass is reserved for floating chrome (nav bar, tab bar,
  sheets); note cards are plain solid surfaces; one tinted primary action per
  screen; 44px touch targets; respects Reduce Motion / Reduce Transparency.

## Features
Notes with tags + a color label · search · sort (Newest/Oldest/A–Z) · tag
filter · pin · edit · delete (in-page confirmation, not a browser popup) · copy
with auto-clearing clipboard · encrypted export/import · auto-lock · double-Esc
panic lock · privacy blur on focus loss · keyboard shortcuts (N, /, double-Esc)
· Auto/Light/Dark theme · 8 static wallpapers + wallpaper dim · 8 accent colors
· grid/list layout · cozy/compact density · adjustable text size · Smooth mode
(flattens the glass blur for higher frame rates on 120/144Hz+ screens) · live
FPS counter.

## Honest limits
- Private, not anonymous: on claude.ai, reaching the sync store still requires
  being signed in (any account, not necessarily the same one across devices).
  Hosting and sign-in providers can see that a device connected; they cannot
  see what you stored, since everything is ciphertext.
- Lose the phrase and the data is unrecoverable — there is no reset.
- No wallpaper upload in this build; the 8 built-in wallpapers are static
  vector art with no network or file-system dependency.
