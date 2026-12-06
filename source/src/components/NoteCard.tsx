import * as stylex from "@stylexjs/stylex";
import { tokens } from "@lenso/tokens/tokens.stylex.const";
import { Tooltip } from "@lenso/ui";
import { Button } from "./ui";
import type { Note } from "../domain/notes";
import { CopyIcon, EditIcon, PinIcon, TrashIcon } from "./icons";

const styles = stylex.create({
  card: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    minWidth: 0,
    padding: 16,
    borderRadius: 8,
    backgroundColor: tokens.backgroundGroupedSecondary,
    boxShadow: tokens.surfaceShadow,
    color: tokens.labelPrimary,
  },
  head: { display: "flex", alignItems: "flex-start", gap: 8, minWidth: 0 },
  title: {
    margin: 0,
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    lineHeight: 1.3,
    fontWeight: 600,
    overflowWrap: "anywhere",
  },
  untitled: { color: tokens.labelSecondary, fontWeight: 500 },
  pinned: { color: tokens.tintText, flexShrink: 0, marginTop: 2, display: "inline-flex" },
  preview: {
    margin: 0,
    fontSize: 14,
    lineHeight: 1.5,
    color: tokens.labelSecondary,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    display: "-webkit-box",
    WebkitLineClamp: 5,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
  },
  tags: { display: "flex", flexWrap: "wrap", gap: 4 },
  foot: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
  date: { fontSize: 12, color: tokens.labelSecondary },
  tools: { display: "flex", gap: 2, marginInlineStart: -8 },
});

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

function Tool({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <Tooltip.Trigger render={<Button size="sm" variant="borderless" isIconOnly aria-label={label} onClick={onClick} />}>
        {children}
      </Tooltip.Trigger>
      <Tooltip.Content>{label}</Tooltip.Content>
    </Tooltip>
  );
}

interface Props {
  note: Note;
  onEdit: () => void;
  onPin: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onTag: (tag: string) => void;
}

export function NoteCard({ note, onEdit, onPin, onCopy, onDelete, onTag }: Props) {
  return (
    <article {...stylex.props(styles.card)} aria-label={note.title || "Untitled note"}>
      <div {...stylex.props(styles.head)}>
        <h3 {...stylex.props(styles.title, !note.title && styles.untitled)}>{note.title || "Untitled note"}</h3>
        {note.pin ? (
          <span {...stylex.props(styles.pinned)} role="img" aria-label="Pinned">
            <PinIcon filled />
          </span>
        ) : null}
      </div>
      <p {...stylex.props(styles.preview)}>{note.body}</p>
      {note.tags.length ? (
        <div {...stylex.props(styles.tags)}>
          {note.tags.map((tag) => (
            <Button key={tag} size="sm" variant="borderless" onClick={() => onTag(tag)} aria-label={`Filter by tag ${tag}`}>
              #{tag}
            </Button>
          ))}
        </div>
      ) : null}
      <div {...stylex.props(styles.foot)}>
        <span {...stylex.props(styles.date)}>{dateFormat.format(note.ts)}</span>
        <div {...stylex.props(styles.tools)}>
          <Tool label={note.pin ? "Unpin note" : "Pin note"} onClick={onPin}>
            <PinIcon filled={note.pin} />
          </Tool>
          <Tool label="Copy note text" onClick={onCopy}>
            <CopyIcon />
          </Tool>
          <Tool label="Edit note" onClick={onEdit}>
            <EditIcon />
          </Tool>
          <Tool label="Delete note" onClick={onDelete}>
            <TrashIcon />
          </Tool>
        </div>
      </div>
    </article>
  );
}
