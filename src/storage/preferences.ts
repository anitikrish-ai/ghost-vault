import { PREFS_KEY } from "./vault-store";
import type { SortMode } from "../domain/notes";

export type ThemeChoice = "system" | "light" | "dark";
/** Milliseconds. 0 means never. */
export type AutoLockMs = 0 | 60_000 | 300_000 | 900_000;

export interface Preferences {
  theme: ThemeChoice;
  autoLock: AutoLockMs;
  lockOnHide: boolean;
  /** Overwrite the clipboard 30 seconds after copying a note. */
  clearClipboard: boolean;
  /** Blur notes while this window is not focused. */
  privacyShield: boolean;
  sort: SortMode;
  view: "grid" | "list";
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "system",
  autoLock: 300_000,
  lockOnHide: false,
  clearClipboard: true,
  privacyShield: true,
  sort: "new",
  view: "grid",
};

const AUTO_LOCK_VALUES: readonly number[] = [0, 60_000, 300_000, 900_000];

export function loadPreferences(): Preferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const p = JSON.parse(raw) as Partial<Preferences>;
    return {
      theme: p.theme === "light" || p.theme === "dark" ? p.theme : "system",
      autoLock: AUTO_LOCK_VALUES.includes(p.autoLock as number)
        ? (p.autoLock as AutoLockMs)
        : DEFAULT_PREFERENCES.autoLock,
      lockOnHide: p.lockOnHide === true,
      clearClipboard: p.clearClipboard !== false,
      privacyShield: p.privacyShield !== false,
      sort: p.sort === "old" || p.sort === "az" ? p.sort : "new",
      view: p.view === "list" ? "list" : "grid",
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: Preferences): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* Preferences are optional. A failure must never block the vault. */
  }
}
