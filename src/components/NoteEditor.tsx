import { useEffect, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { Modal, SegmentedControl, TextArea, TextField } from "@lenso/ui";
import { tokens } from "@lenso/tokens/tokens.stylex.const";
import { Button } from "./ui";
import { formatTags, noteStats, parseTags, type Note } from "../domain/notes";
import { toggleTask } from "../lib/markdown";
import { MarkdownView } from "./MarkdownView";
import { PasswordGenerator } from "./PasswordGenerator";
import { ChecklistIcon } from "./icons";
import { ConfirmDialog } from "./ConfirmDialog";

const styles = stylex.create({
  form: { display: "flex", flexDirection: "column", gap: 16 },
  body: { minHeight: 200 },
  bar: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "space-between", marginBottom: 8 },
  barTools: { display: "flex", gap: 8, flexWrap: "wrap" },
  stats: { margin: "6px 0 0", fontSize: 12, color: tokens.labelSecondary },
  preview: {
    minHeight: 200,
    boxSizing: "border-box",
    padding: "12px 14px",
    borderRadius: 14,
    backgroundColor: tokens.fillTertiary,
  },
  previewEmpty: { color: tokens.labelSecondary, fontSize: 14, margin: 0 },
});

interface Props {
  open: boolean;
  note: Note | null;
  onClose: () => void;
  onSave: (value: { title: string; body: string; tags: string[] }) => void;
}

export function NoteEditor({ open, note, onClose, onSave }: Props) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [showError, setShowError] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [mode, setMode] = useState<"write" | "preview">("write");

  useEffect(() => {
    if (open) {
      setTitle(note?.title ?? "");
      setBody(note?.body ?? "");
      setTags(note ? formatTags(note.tags) : "");
      setShowError(false);
      setMode("write");
    }
  }, [open, note]);

  const dirty =
    title !== (note?.title ?? "") || body !== (note?.body ?? "") || tags !== (note ? formatTags(note.tags) : "");

  const requestClose = () => (dirty ? setDiscard(true) : onClose());

  const insert = (text: string) => {
    setBody((b) => (b && !b.endsWith("\n") ? `${b}\n${text}` : `${b}${text}`));
    setShowError(false);
  };
  const stats = noteStats(body);

  const save = () => {
    if (!body.trim()) return setShowError(true);
    onSave({ title: title.trim(), body, tags: parseTags(tags) });
  };

  return (
    <>
      <Modal open={open} onOpenChange={(next) => !next && requestClose()}>
        <Modal.Backdrop />
        <Modal.Content size="lg">
          <Modal.Close aria-label="Close editor" />
          <Modal.Header>
            <Modal.Title>{note ? "Edit note" : "New note"}</Modal.Title>
            <Modal.Description>Saved encrypted on this device when you select Save.</Modal.Description>
          </Modal.Header>
          <Modal.Body>
            <div
              {...stylex.props(styles.form)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  save();
                }
              }}
            >
              <TextField fullWidth layout="stacked">
                <TextField.Label>Title (optional)</TextField.Label>
                <TextField.Input variant="secondary" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Untitled note" />
              </TextField>
              <div>
                <div {...stylex.props(styles.bar)}>
                  <SegmentedControl
                    aria-label="Editor mode"
                    value={mode}
                    onValueChange={(v) => v && setMode(v as "write" | "preview")}
                    items={[
                      { value: "write", label: "Write" },
                      { value: "preview", label: "Preview" },
                    ]}
                  />
                  {mode === "write" ? (
                    <div {...stylex.props(styles.barTools)}>
                      <Button size="sm" variant="bordered" icon={<ChecklistIcon />} onClick={() => insert("- [ ] ")}>
                        Checklist
                      </Button>
                      <PasswordGenerator onInsert={insert} />
                    </div>
                  ) : null}
                </div>
                {mode === "write" ? (
                  <TextArea
                    variant="secondary"
                    fullWidth
                    rows={9}
                    aria-label="Note text"
                    placeholder="Write or paste text, links, or secrets. Markdown works: **bold**, # headings, - [ ] tasks."
                    value={body}
                    onValueChange={(v) => {
                      setBody(v);
                      if (v.trim()) setShowError(false);
                    }}
                    aria-invalid={showError ? true : undefined}
                    xstyle={styles.body}
                  />
                ) : (
                  <div {...stylex.props(styles.preview)} data-testid="note-preview">
                    {body.trim() ? (
                      <MarkdownView source={body} onToggleTask={(line) => setBody((b) => toggleTask(b, line))} />
                    ) : (
                      <p {...stylex.props(styles.previewEmpty)}>Nothing to preview yet.</p>
                    )}
                  </div>
                )}
                <p {...stylex.props(styles.stats)} aria-live="off">
                  {stats.words} {stats.words === 1 ? "word" : "words"} · {stats.chars} characters
                  {stats.words > 40 ? ` · ${stats.minutes} min read` : ""}
                </p>
                {showError ? (
                  <p role="alert" style={{ margin: "6px 0 0", fontSize: 13, color: "var(--lenso-status-error-text)" }}>
                    Write something before saving.
                  </p>
                ) : null}
              </div>
              <TextField fullWidth layout="stacked">
                <TextField.Label>Tags</TextField.Label>
                <TextField.Input variant="secondary" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="work, ideas" />
                <TextField.Description>Separate tags with commas.</TextField.Description>
              </TextField>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="bordered" onClick={requestClose}>
              Cancel
            </Button>
            <Button variant="prominent" onClick={save}>
              {note ? "Save changes" : "Save note"}
            </Button>
          </Modal.Footer>
        </Modal.Content>
      </Modal>
      <ConfirmDialog
        open={discard}
        onOpenChange={setDiscard}
        title="Discard your changes?"
        description="You have unsaved changes. If you close now, they will be lost."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        destructive
        onConfirm={onClose}
      />
    </>
  );
}
