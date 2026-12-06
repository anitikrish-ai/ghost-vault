# Lenso UI research

Findings verified on 6 December 2026 against a real clone and the real npm packages.

## Repository

| Item | Value |
| --- | --- |
| Repository | https://github.com/LioRael/lenso-ui (cloned with Git, shallow, into a separate reference directory) |
| Branch | `main` |
| Commit | `b6df3ad1a3ed65299903b95db1ee008b966a7077` ("chore(release): version packages (#113)", 2 Dec 2026) |
| Toolchain in repo | Bun workspace, Turbo, oxlint, oxfmt, Fumadocs docs app |

Documents read: `README.md`, `AGENTS.md`, `DESIGN.md`, `CONTRIBUTING.md`, `RELEASE.md` (skimmed for release rules), `.agents/skills/lenso-ui/` (SKILL and references: setup, theming, forms, overlays, composition, debugging, query) and `.agents/skills/lenso-ui-design/` (SKILL and references). Component usage was checked against `apps/docs/src/demos/en/*` and the published `.d.ts` files.

## Packages published on npm and used

| Package | Version | Peer / notable dependencies |
| --- | --- | --- |
| `@lenso/ui` | 0.12.1 | peers `react` and `react-dom` `>=19.2.0 <20`; depends on `@ui-sdk/react` 0.1.0-beta.8, `@lenso/glass`, `@lenso/tokens`, `@lenso/primitives` |
| `@lenso/tokens` | 0.12.1 | `@stylexjs/stylex` 0.19.1 |
| `@lenso/glass` | 0.3.1 (transitive) | peer `react` |
| `@lenso/primitives` | 0.10.0 (transitive) | peer `react` |
| `@stylexjs/stylex` / `@stylexjs/unplugin` | 0.19.1 | pinned to the versions in the Lenso catalog |
| React / React DOM | 19.3.1 | same as the Lenso catalog |
| Vite | 8.4.1 with `@vitejs/plugin-react` 6.3.1 | |

All are available on the public npm registry, so no vendoring or tarballs were needed. The skill text I started with listed 0.11.4; the registry and repo are newer (0.12.1), and 0.12.1 is what is installed.

## Integration facts

- Styling is StyleX, compiled at build time by `@stylexjs/unplugin` (`stylex.vite(...)`). There is no Tailwind.
- `@lenso/tokens/styles.css` must be imported once in the rendering entry; the app must sit inside `ThemeScope`.
- Vite needs `optimizeDeps.exclude` for the `@lenso/*` packages and `resolve.dedupe` for React.
- Components are imported from `@lenso/ui`. Interaction props are native (`onClick`, `open` / `onOpenChange`, `value` / `onValueChange`); there is no `onPress`.
- Overlays use `Content` parts (`Modal.Content`, `AlertDialog.Content`, `Menu.Content`); there are no Portal, Positioner or Popup parts.
- Theme customisation is through `defineTheme`, `themeToCSS` and `tintOverrides` from `@lenso/tokens`. Shape tokens are `shape-content` and `shape-field`.
- Design contract (`DESIGN.md`): task first, semantic tokens, one owner per gap, glass only for floating or navigation controls, ordinary form surface for fields.

## Components used by Ghost Vault

Button, TextField, TextArea, SearchField, SegmentedControl, Switch, Meter, Modal, AlertDialog, Menu, Toast (`createToaster`), Tooltip, Card or Surface, Alert, EmptyState, Separator, Kbd, Typography parts and `ThemeScope`. Exact imports are verified by the TypeScript build; anything the type checker rejected was replaced, not guessed.

## Limits found

- `@lenso/glass` uses WebGL/optical effects; Ghost Vault uses plain surfaces for content and keeps glass out of text-heavy areas.
- Upstream UI SDK is a beta (`0.1.0-beta.8`), so versions are pinned exactly.
