/** All user facing wording lives here so it stays consistent. No dashes in copy. */
export const copy = {
  appName: "Ghost Vault",
  tagline: "Private notes, locked by your passphrase.",
  unlockIntro:
    "Your notes are encrypted in this browser before they are saved. Only your passphrase can open them.",
  noMatch:
    "No vault on this device matches that passphrase. Check it for typos, or create a new vault with it.",
  exists: "A vault with this passphrase already exists on this device. Unlock it instead.",
  tooShort: "Use at least 8 characters. A longer passphrase is safer.",
  mismatch: "The two passphrases do not match.",
  damaged:
    "This vault could not be opened. The saved data may be damaged. If you have a backup, create a new vault and import it.",
  storage:
    "Ghost Vault could not use this browser's storage. Check that storage is allowed for this site and try again.",
  storageOff:
    "Browser storage is blocked, so this session is temporary. Nothing will be saved. Export a backup before you close the tab.",
  importErrors: {
    "too-large": "This file is too large to be a Ghost Vault backup.",
    "not-json": "This file is not a Ghost Vault backup.",
    "bad-format": "This file is not a Ghost Vault backup.",
    "wrong-key":
      "This backup could not be opened. It was made with a different passphrase, or the file is damaged.",
    "bad-content": "This backup opened, but its contents are not valid. Nothing was imported.",
  },
  lockReasons: {
    manual: "",
    idle: "Locked after a period of inactivity.",
    hidden: "Locked because the tab was hidden.",
    erased: "The vault was erased.",
    "changed-elsewhere": "Locked because the vault changed in another tab and could not be read.",
  },
  saveStates: {
    idle: "Ready",
    saving: "Saving",
    saved: "Encrypted and saved",
    error: "Not saved",
  },
} as const;
