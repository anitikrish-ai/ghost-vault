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
