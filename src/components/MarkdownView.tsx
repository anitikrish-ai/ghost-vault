import type { ReactNode } from "react";
import { parseMarkdown, type Block, type Inline } from "../lib/markdown";

function renderInline(nodes: Inline[]): ReactNode[] {
  return nodes.map((n, i) => {
    switch (n.t) {
      case "text":
        return n.v;
      case "bold":
        return <strong key={i}>{renderInline(n.c)}</strong>;
      case "em":
        return <em key={i}>{renderInline(n.c)}</em>;
      case "code":
        return <code key={i}>{n.v}</code>;
      case "link":
        return (
          <a key={i} href={n.href} target="_blank" rel="noopener noreferrer nofollow">
            {renderInline(n.c)}
          </a>
        );
    }
  });
}

interface Props {
  source: string;
  /** When given, task checkboxes become interactive and report the source line to flip. */
  onToggleTask?: (line: number) => void;
}

/** Renders parsed Markdown as React elements. Nothing is ever inserted as raw HTML. */
export function MarkdownView({ source, onToggleTask }: Props) {
  const blocks: Block[] = parseMarkdown(source);
  return (
    <div className="gv-md">
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h": {
            const Tag = (`h${b.level}` as "h1" | "h2" | "h3");
            return <Tag key={i}>{renderInline(b.c)}</Tag>;
          }
          case "p":
            return <p key={i}>{renderInline(b.c)}</p>;
          case "quote":
            return <blockquote key={i}>{renderInline(b.c)}</blockquote>;
          case "code":
            return (
              <pre key={i}>
                <code>{b.v}</code>
              </pre>
            );
          case "hr":
            return <hr key={i} />;
          case "ul":
            return (
              <ul key={i}>
                {b.items.map((it) => (
                  <li key={it.line}>{renderInline(it.c)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i}>
                {b.items.map((it) => (
                  <li key={it.line}>{renderInline(it.c)}</li>
                ))}
              </ol>
            );
          case "tasks":
            return (
              <ul key={i} className="gv-tasks">
                {b.items.map((it) => (
                  <li key={it.line} className={`gv-task${it.done ? " done" : ""}`}>
                    <input
                      type="checkbox"
                      checked={it.done}
                      disabled={!onToggleTask}
                      onChange={() => onToggleTask?.(it.line)}
                      aria-label={it.c.map((c) => (c.t === "text" ? c.v : "")).join("") || "Task"}
                    />
                    <span>{renderInline(it.c)}</span>
                  </li>
                ))}
              </ul>
            );
        }
      })}
    </div>
  );
}
