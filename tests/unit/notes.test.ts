import { describe, expect, it } from "vitest";
import { filterAndSort, mergeNotes, NoteValidationError, parseTags, validateNotes, type Note } from "../../src/domain/notes";

const mk = (over: Partial<Note>): Note => ({ id: "x", title: "", body: "b", tags: [], ts: 1, pin: false, ...over });

describe("tags", () => {
  it("matches the original parsing and removes duplicates", () => {
    expect(parseTags(" #work, home ,, work, #home ")).toEqual(["work", "home"]);
    expect(parseTags("")).toEqual([]);
  });
});

describe("validateNotes", () => {
  it("accepts the original note shape", () => {
    const notes = validateNotes([{ id: "a", title: "T", body: "B", tags: ["x"], ts: 5, pin: true }]);
    expect(notes[0]).toMatchObject({ id: "a", pin: true });
  });
  it.each([
    "nope",
    [1],
    [{ id: "", body: "x" }],
    [{ id: "a" }],
    [{ id: "a", body: "x", tags: [1] }],
    [{ id: "a", body: "x" }, { id: "a", body: "y" }],
  ])("rejects bad data %#", (bad) => {
    expect(() => validateNotes(bad)).toThrow(NoteValidationError);
  });
});

describe("mergeNotes", () => {
  it("keeps existing notes and appends only new ids", () => {
    const a = mk({ id: "1", body: "mine" });
    const result = mergeNotes([a], [mk({ id: "1", body: "theirs" }), mk({ id: "2" })]);
    expect(result.added).toBe(1);
    expect(result.skipped).toBe(1);
    expect(result.merged.find((n) => n.id === "1")?.body).toBe("mine");
  });
});

describe("filterAndSort", () => {
  const notes = [
    mk({ id: "1", title: "Zebra", ts: 3, tags: ["a"] }),
    mk({ id: "2", title: "Apple", ts: 1, pin: true }),
    mk({ id: "3", title: "Mango", body: "Café secret", ts: 2, tags: ["a", "b"] }),
  ];
  it("puts pinned notes first, then sorts", () => {
    expect(filterAndSort(notes, { query: "", tag: "", sort: "new" }).map((n) => n.id)).toEqual(["2", "1", "3"]);
    expect(filterAndSort(notes, { query: "", tag: "", sort: "az" }).map((n) => n.id)).toEqual(["2", "3", "1"]);
    expect(filterAndSort(notes, { query: "", tag: "", sort: "old" }).map((n) => n.id)).toEqual(["2", "3", "1"]);
  });
  it("filters by tag and by accent-insensitive search", () => {
    expect(filterAndSort(notes, { query: "", tag: "b", sort: "new" }).map((n) => n.id)).toEqual(["3"]);
    expect(filterAndSort(notes, { query: "cafe", tag: "", sort: "new" }).map((n) => n.id)).toEqual(["3"]);
  });
});

import { notesToMarkdown } from "../../src/domain/notes";
import { activeNotes, daysLeftInTrash, moveToTrash, noteStats, purgeExpired, restoreFromTrash, trashedNotes, TRASH_DAYS } from "../../src/domain/notes";
import { parseMarkdown, parseInline, safeHref, stripMarkdown, taskProgress, toggleTask } from "../../src/lib/markdown";
import { generatePassword, entropyBits, randomInt } from "../../src/lib/password";
describe("notesToMarkdown", () => {
  it("lists notes, pinned first, and states it is unencrypted", () => {
    const md = notesToMarkdown([
      { id: "1", title: "B", body: "second", tags: ["x"], ts: 1, pin: false },
      { id: "2", title: "", body: "first", tags: [], ts: 0, pin: true },
    ]);
    expect(md.indexOf("first")).toBeLessThan(md.indexOf("second"));
    expect(md).toContain("not encrypted");
    expect(md).toContain("#x");
  });
});


const mkId = (id: string, extra: Partial<Note> = {}): Note => ({ id, title: id, body: "x", tags: [], ts: 1, pin: false, ...extra });

describe("trash", () => {
  it("moves, restores and purges", () => {
    const day = 86_400_000;
    const now = 100 * day;
    let notes = [mkId("a", { pin: true }), mkId("b")];
    notes = moveToTrash(notes, "a", now);
    expect(activeNotes(notes).map((n) => n.id)).toEqual(["b"]);
    expect(trashedNotes(notes)[0].pin).toBe(false);
    expect(daysLeftInTrash(notes[0], now + 10 * day)).toBe(TRASH_DAYS - 10);
    expect(purgeExpired(notes, now + 29 * day)).toHaveLength(2);
    expect(purgeExpired(notes, now + 31 * day).map((n) => n.id)).toEqual(["b"]);
    expect(restoreFromTrash(notes, "a")[0].del).toBeUndefined();
  });
  it("keeps the del field through validation", () => {
    expect(validateNotes([{ id: "z", body: "b", del: 5 }])[0].del).toBe(5);
    expect(validateNotes([{ id: "z", body: "b", del: "no" }])[0].del).toBeUndefined();
  });
  it("counts words", () => {
    expect(noteStats("")).toEqual({ words: 0, chars: 0, minutes: 0 });
    expect(noteStats("one two  three").words).toBe(3);
  });
});

describe("markdown", () => {
  it("never allows script links", () => {
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("https://example.com")).toBe("https://example.com");
    expect(parseInline("[x](javascript:alert(1))").some((n) => n.t === "link")).toBe(false);
  });
  it("parses blocks and tasks", () => {
    const b = parseMarkdown("# Hi\n\n- [ ] one\n- [x] two\n\n> quote\n\n```\ncode\n```");
    expect(b.map((x) => x.t)).toEqual(["h", "tasks", "quote", "code"]);
    expect(taskProgress("- [ ] a\n- [x] b\n- c")).toEqual({ done: 1, total: 2 });
  });
  it("toggles a task line only", () => {
    expect(toggleTask("a\n- [ ] b", 1)).toBe("a\n- [x] b");
    expect(toggleTask("a\n- [x] b", 1)).toBe("a\n- [ ] b");
    expect(toggleTask("a\nplain", 1)).toBe("a\nplain");
  });
  it("strips markers for previews", () => {
    expect(stripMarkdown("# T\n**b** [l](https://x.y)")).toBe("T\nb l");
  });
});

describe("password generator", () => {
  it("honours length and character sets", () => {
    const p = generatePassword({ length: 24, lower: true, upper: true, digits: true, symbols: true });
    expect(p).toHaveLength(24);
    expect(p).toMatch(/[a-z]/);
    expect(p).toMatch(/[A-Z]/);
    expect(p).toMatch(/[0-9]/);
    expect(p).toMatch(/[^A-Za-z0-9]/);
    expect(generatePassword({ length: 12, lower: false, upper: false, digits: true, symbols: false })).toMatch(/^[2-9]{12}$/);
    expect(generatePassword({ length: 12, lower: false, upper: false, digits: false, symbols: false })).toBe("");
  });
  it("randomInt stays in range and rejects bias", () => {
    for (let i = 0; i < 200; i += 1) expect(randomInt(7)).toBeLessThan(7);
    expect(() => randomInt(0)).toThrow();
    expect(entropyBits({ length: 20, lower: true, upper: true, digits: true, symbols: true })).toBeGreaterThan(100);
  });
});
