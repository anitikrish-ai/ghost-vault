import { bytesToHex } from "../crypto/vault-crypto";

export interface Note {
  id: string;
  title: string;
  body: string;
  tags: string[];
  /** Last modified, epoch milliseconds. */
  ts: number;
  pin: boolean;
  /** Epoch ms when moved to Trash. Absent means the note is active. */
  del?: number;
}

/** Notes stay in Trash this long before they are removed for good. */
export const TRASH_DAYS = 30;
const DAY_MS = 86_400_000;

export type SortMode = "new" | "old" | "az";

export function newNoteId(): string {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(6)));
}

/** Splits "a, #b, c" into clean unique tags. Matches the original parsing. */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input.split(",")) {
    const tag = raw.trim().replace(/^#/, "").trim();
    if (tag && !seen.has(tag)) {
      seen.add(tag);
      out.push(tag);
    }
  }
  return out;
}

export function formatTags(tags: readonly string[]): string {
  return tags.join(", ");
}

export class NoteValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NoteValidationError";
  }
}

const MAX_NOTES = 50_000;

/** Validates untrusted decrypted data and returns clean notes. */
export function validateNotes(value: unknown): Note[] {
  if (!Array.isArray(value)) throw new NoteValidationError("Notes must be a list.");
  if (value.length > MAX_NOTES) throw new NoteValidationError("Too many notes.");
  const ids = new Set<string>();
  return value.map((item, index) => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      throw new NoteValidationError(`Note ${index + 1} is not valid.`);
    }
    const n = item as Record<string, unknown>;
    if (typeof n.id !== "string" || n.id.length === 0 || n.id.length > 128) {
      throw new NoteValidationError(`Note ${index + 1} has an invalid id.`);
    }
    if (ids.has(n.id)) throw new NoteValidationError(`Note ${index + 1} repeats an id.`);
    ids.add(n.id);
    if (typeof n.body !== "string") throw new NoteValidationError(`Note ${index + 1} has no text.`);
    const title = n.title === undefined || n.title === null ? "" : n.title;
    if (typeof title !== "string") throw new NoteValidationError(`Note ${index + 1} has a bad title.`);
    const tags = n.tags === undefined ? [] : n.tags;
    if (!Array.isArray(tags) || !tags.every((t) => typeof t === "string")) {
      throw new NoteValidationError(`Note ${index + 1} has bad tags.`);
    }
    const ts = typeof n.ts === "number" && Number.isFinite(n.ts) ? n.ts : Date.now();
    const note: Note = {
      id: n.id,
      title,
      body: n.body,
      tags: [...new Set(tags as string[])],
      ts,
      pin: n.pin === true,
    };
    if (typeof n.del === "number" && Number.isFinite(n.del)) note.del = n.del;
    return note;
  });
}

export interface MergeResult {
  merged: Note[];
  added: number;
  skipped: number;
}

/** Original import behaviour: append incoming notes whose id is not already present. */
export function mergeNotes(existing: readonly Note[], incoming: readonly Note[]): MergeResult {
  const known = new Set(existing.map((n) => n.id));
  const fresh = incoming.filter((n) => !known.has(n.id));
  return {
    merged: [...existing, ...fresh],
    added: fresh.length,
    skipped: incoming.length - fresh.length,
  };
}

export const isTrashed = (n: Note): boolean => typeof n.del === "number";

export function activeNotes(notes: readonly Note[]): Note[] {
  return notes.filter((n) => !isTrashed(n));
}

export function trashedNotes(notes: readonly Note[]): Note[] {
  return notes.filter(isTrashed).sort((a, b) => (b.del ?? 0) - (a.del ?? 0));
}

/** Removes notes that have been in Trash longer than TRASH_DAYS. Returns the same array when nothing expired. */
export function purgeExpired(notes: readonly Note[], now = Date.now()): Note[] {
  const keep = notes.filter((n) => !isTrashed(n) || now - (n.del as number) < TRASH_DAYS * DAY_MS);
  return keep.length === notes.length ? (notes as Note[]) : keep;
}

export function daysLeftInTrash(note: Note, now = Date.now()): number {
  if (!isTrashed(note)) return TRASH_DAYS;
  return Math.max(0, Math.ceil(TRASH_DAYS - (now - (note.del as number)) / DAY_MS));
}

export function moveToTrash(notes: readonly Note[], id: string, now = Date.now()): Note[] {
  return notes.map((n) => (n.id === id ? { ...n, del: now, pin: false } : n));
}

export function restoreFromTrash(notes: readonly Note[], id: string): Note[] {
  return notes.map((n) => {
    if (n.id !== id) return n;
    const { del: _del, ...rest } = n;
    return rest;
  });
}

export interface NoteStats {
  words: number;
  chars: number;
  /** Whole minutes at 220 wpm, never below 1 for non-empty text. */
  minutes: number;
}

export function noteStats(text: string): NoteStats {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  return { words, chars: text.length, minutes: words === 0 ? 0 : Math.max(1, Math.round(words / 220)) };
}

export function collectTags(notes: readonly Note[]): string[] {
  return [...new Set(notes.flatMap((n) => n.tags))].sort((a, b) => collator.compare(a, b));
}

const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function filterAndSort(
  notes: readonly Note[],
  options: { query: string; tag: string; sort: SortMode },
): Note[] {
  const q = fold(options.query.trim());
  const list = notes.filter((n) => {
    if (options.tag && !n.tags.includes(options.tag)) return false;
    if (!q) return true;
    return fold(`${n.title} ${n.body} ${n.tags.join(" ")}`).includes(q);
  });
  return list.sort((a, b) => {
    const pinned = Number(b.pin) - Number(a.pin);
    if (pinned !== 0) return pinned;
    if (options.sort === "old") return a.ts - b.ts;
    if (options.sort === "az") return collator.compare(a.title || a.body, b.title || b.body);
    return b.ts - a.ts;
  });
}

/** Readable, UNENCRYPTED Markdown export. Callers must warn the person first. */
export function notesToMarkdown(all: readonly Note[]): string {
  const notes = activeNotes(all);
  const sorted = [...notes].sort((a, b) => Number(b.pin) - Number(a.pin) || b.ts - a.ts);
  const body = sorted
    .map((n) => {
      const head = `## ${n.title || "Untitled note"}${n.pin ? " (pinned)" : ""}`;
      const meta = [new Date(n.ts).toISOString(), n.tags.length ? n.tags.map((t) => `#${t}`).join(" ") : ""]
        .filter(Boolean)
        .join("  |  ");
      return `${head}\n\n${meta}\n\n${n.body}`;
    })
    .join("\n\n---\n\n");
  return `# Ghost Vault export\n\n${notes.length} ${notes.length === 1 ? "note" : "notes"}. This file is not encrypted.\n\n${body}\n`;
}
