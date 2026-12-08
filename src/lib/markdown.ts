/**
 * Tiny, dependency-free Markdown parser. It returns a plain tree, never HTML,
 * so the renderer can build React elements and nothing is ever injected as markup.
 */
export type Inline =
  | { t: "text"; v: string }
  | { t: "bold"; c: Inline[] }
  | { t: "em"; c: Inline[] }
  | { t: "code"; v: string }
  | { t: "link"; href: string; c: Inline[] };

export type Block =
  | { t: "h"; level: 1 | 2 | 3; c: Inline[] }
  | { t: "p"; c: Inline[] }
  | { t: "quote"; c: Inline[] }
  | { t: "code"; v: string }
  | { t: "hr" }
  | { t: "ul"; items: { c: Inline[]; line: number }[] }
  | { t: "ol"; items: { c: Inline[]; line: number }[] }
  | { t: "tasks"; items: { c: Inline[]; done: boolean; line: number }[] };

/** Only web and mail links are allowed. javascript: and data: are dropped. */
export function safeHref(raw: string): string | null {
  const href = raw.trim();
  return /^(https?:\/\/|mailto:)/i.test(href) ? href : null;
}

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let i = 0;
  let buf = "";
  const flush = () => {
    if (buf) out.push({ t: "text", v: buf });
    buf = "";
  };
  while (i < src.length) {
    const rest = src.slice(i);
    let m: RegExpMatchArray | null;
    if ((m = rest.match(/^`([^`\n]+)`/))) {
      flush();
      out.push({ t: "code", v: m[1] });
      i += m[0].length;
    } else if ((m = rest.match(/^\*\*([^*\n]+)\*\*/)) || (m = rest.match(/^__([^_\n]+)__/))) {
      flush();
      out.push({ t: "bold", c: parseInline(m[1]) });
      i += m[0].length;
    } else if ((m = rest.match(/^\*([^*\n]+)\*/)) || (m = rest.match(/^_([^_\n]+)_/))) {
      flush();
      out.push({ t: "em", c: parseInline(m[1]) });
      i += m[0].length;
    } else if ((m = rest.match(/^\[([^\]\n]+)\]\(([^)\s]+)\)/))) {
      const href = safeHref(m[2]);
      flush();
      if (href) out.push({ t: "link", href, c: parseInline(m[1]) });
      else out.push({ t: "text", v: m[1] });
      i += m[0].length;
    } else if ((m = rest.match(/^https?:\/\/[^\s<>()]+/))) {
      flush();
      const url = m[0].replace(/[.,;:!?]+$/, "");
      out.push({ t: "link", href: url, c: [{ t: "text", v: url }] });
      i += url.length;
    } else {
      buf += src[i];
      i += 1;
    }
  }
  flush();
  return out;
}

export function parseMarkdown(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  const isSpecial = (l: string) =>
    /^(#{1,3}\s|>\s?|```|[-*]\s|\d+[.)]\s|---+\s*$|\*\*\*+\s*$)/.test(l);
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }
    let m: RegExpMatchArray | null;
    if (line.startsWith("```")) {
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith("```")) code.push(lines[i++]);
      i += 1;
      blocks.push({ t: "code", v: code.join("\n") });
    } else if ((m = line.match(/^(#{1,3})\s+(.*)$/))) {
      blocks.push({ t: "h", level: m[1].length as 1 | 2 | 3, c: parseInline(m[2].trim()) });
      i += 1;
    } else if (/^(---+|\*\*\*+)\s*$/.test(line)) {
      blocks.push({ t: "hr" });
      i += 1;
    } else if (/^>\s?/.test(line)) {
      const q: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push({ t: "quote", c: parseInline(q.join(" ")) });
    } else if (/^[-*]\s+\[( |x|X)\]\s/.test(line)) {
      const items: { c: Inline[]; done: boolean; line: number }[] = [];
      while (i < lines.length && (m = lines[i].match(/^[-*]\s+\[( |x|X)\]\s+(.*)$/))) {
        items.push({ c: parseInline(m[2]), done: m[1] !== " ", line: i });
        i += 1;
      }
      blocks.push({ t: "tasks", items });
    } else if (/^[-*]\s+/.test(line)) {
      const items: { c: Inline[]; line: number }[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i]) && !/^[-*]\s+\[( |x|X)\]\s/.test(lines[i])) {
        items.push({ c: parseInline(lines[i].replace(/^[-*]\s+/, "")), line: i });
        i += 1;
      }
      blocks.push({ t: "ul", items });
    } else if (/^\d+[.)]\s+/.test(line)) {
      const items: { c: Inline[]; line: number }[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i])) {
        items.push({ c: parseInline(lines[i].replace(/^\d+[.)]\s+/, "")), line: i });
        i += 1;
      }
      blocks.push({ t: "ol", items });
    } else {
      const para: string[] = [line];
      i += 1;
      while (i < lines.length && lines[i].trim() && !isSpecial(lines[i])) para.push(lines[i++]);
      blocks.push({ t: "p", c: parseInline(para.join(" ")) });
    }
  }
  return blocks;
}

/** Flips the checkbox on a given source line. Returns the text unchanged if that line is not a task. */
export function toggleTask(src: string, line: number): string {
  const lines = src.split("\n");
  const m = lines[line]?.match(/^([-*]\s+\[)( |x|X)(\]\s.*)$/);
  if (!m) return src;
  lines[line] = `${m[1]}${m[2] === " " ? "x" : " "}${m[3]}`;
  return lines.join("\n");
}

/** Counts "- [ ]" and "- [x]" items for the card progress badge. */
export function taskProgress(src: string): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const l of src.split("\n")) {
    const m = l.match(/^[-*]\s+\[( |x|X)\]\s/);
    if (m) {
      total += 1;
      if (m[1] !== " ") done += 1;
    }
  }
  return { done, total };
}

/** Plain-text preview for cards: strips the most common Markdown markers. */
export function stripMarkdown(src: string): string {
  return src
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^[-*]\s+\[( |x|X)\]\s+/gm, (_s, c: string) => (c === " " ? "☐ " : "☑ "))
    .replace(/^[-*]\s+/gm, "• ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/(\*\*|__|`)/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
