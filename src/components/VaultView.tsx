import { useEffect, useMemo, useRef, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { tokens } from "@lenso/tokens/tokens.stylex.const";
import { Alert, SearchField, SegmentedControl } from "@lenso/ui";
import { Button } from "./ui";
import { collectTags, filterAndSort, newNoteId, type Note } from "../domain/notes";
import type { VaultSession } from "../hooks/useVaultSession";
import type { Preferences } from "../storage/preferences";
import { backupFilename, downloadTextFile } from "../lib/download";
import { notify } from "../lib/toaster";
import { copy } from "../copy";
import { ConfirmDialog } from "./ConfirmDialog";
import { NoteCard } from "./NoteCard";
import { NoteEditor } from "./NoteEditor";
import { SettingsModal } from "./SettingsModal";
import { ChangePassphraseDialog } from "./ChangePassphraseDialog";
import { canUseShortcut } from "../lib/shortcuts";
import { PlusIcon } from "./icons";

const styles = stylex.create({
  wrap: { display: "flex", flexDirection: "column", gap: 20 },
  head: { display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, flexWrap: "wrap" },
  h1: { margin: 0, fontSize: { default: 28, "@media (max-width: 640px)": 24 }, fontWeight: 700, letterSpacing: "-0.02em" },
  count: { margin: "2px 0 0", fontSize: 14, color: tokens.labelSecondary },
  newDesktop: { display: { default: "block", "@media (max-width: 640px)": "none" } },
  tools: { display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" },
  search: { flex: "1 1 260px", minWidth: 0 },
  tags: { display: "flex", gap: 6, flexWrap: "wrap" },
  list: { gridTemplateColumns: "1fr" },
  grid: { display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))" },
  empty: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    gap: 12,
    padding: { default: "56px 24px", "@media (max-width: 640px)": "40px 16px" },
    borderRadius: 8,
    backgroundColor: tokens.backgroundGroupedSecondary,
    boxShadow: tokens.surfaceShadow,
  },
  emptyTitle: { margin: 0, fontSize: 18, fontWeight: 600 },
  emptyText: { margin: 0, maxWidth: 360, fontSize: 14, lineHeight: 1.5, color: tokens.labelSecondary },
  mobileBar: {
    display: { default: "none", "@media (max-width: 640px)": "block" },
    position: "fixed",
    insetInline: 0,
    bottom: 0,
    zIndex: 9,
    padding: 12,
    paddingBottom: "calc(12px + env(safe-area-inset-bottom, 0px))",
    backgroundColor: tokens.backgroundGroupedPrimary,
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: tokens.separator,
  },
  spacer: { display: { default: "none", "@media (max-width: 640px)": "block" }, height: 72 },
});

interface Props {
  session: VaultSession;
  prefs: Preferences;
  onPrefs: (patch: Partial<Preferences>) => void;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  importRequest: number;
  onEraseVault: () => Promise<void>;
  onEraseAll: () => Promise<void>;
}

export function VaultView({ session, prefs, onPrefs, settingsOpen, setSettingsOpen, onEraseVault, onEraseAll }: Props) {
  const { notes, commit } = session;
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [editing, setEditing] = useState<Note | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [deleting, setDeleting] = useState<Note | null>(null);
  const [pending, setPending] = useState<{ incoming: Note[]; added: number; skipped: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [mdConfirm, setMdConfirm] = useState(false);
  const [passDialog, setPassDialog] = useState(false);
  const [sizeLabel, setSizeLabel] = useState("");

  useEffect(() => {
    if (!settingsOpen) return;
    void session.exportBackup().then((t) => {
      const kb = new Blob([t]).size / 1024;
      setSizeLabel(`Encrypted size: ${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB.`);
    });
  }, [settingsOpen, session, notes]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!canUseShortcut(e)) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setEditing(null);
        setEditorOpen(true);
      } else if (e.key === "/") {
        const input = document.querySelector<HTMLInputElement>('input[aria-label="Search notes"]');
        if (input) {
          e.preventDefault();
          input.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const tags = useMemo(() => collectTags(notes), [notes]);
  const visible = useMemo(() => filterAndSort(notes, { query, tag, sort: prefs.sort }), [notes, query, tag, prefs.sort]);
  const filtering = Boolean(query.trim() || tag);

  const openNew = () => {
    setEditing(null);
    setEditorOpen(true);
  };

  const save = (value: { title: string; body: string; tags: string[] }) => {
    if (editing) {
      commit(notes.map((n) => (n.id === editing.id ? { ...n, ...value, ts: Date.now() } : n)));
    } else {
      commit([...notes, { id: newNoteId(), ...value, ts: Date.now(), pin: false }]);
    }
    setEditorOpen(false);
    notify(editing ? "Note updated" : "Note saved", "success");
  };

  const copyText = async (note: Note) => {
    try {
      await navigator.clipboard.writeText(note.body);
      notify("Copied to clipboard", "success");
    } catch {
      notify("Copy was blocked by the browser", "danger");
    }
  };

  const exportBackup = async () => {
    try {
      downloadTextFile(backupFilename(), await session.exportBackup());
      notify("Backup exported", "success", "Keep the file safe. It opens only with this passphrase.");
    } catch {
      notify("Export failed", "danger");
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPending(await session.previewImport(file));
    } catch (error) {
      const reason = (error as { reason?: keyof typeof copy.importErrors }).reason;
      notify("Import failed", "danger", reason ? copy.importErrors[reason] : "The file could not be read.");
    }
  };

  const mergedNote = pending ? `${pending.added} new ${pending.added === 1 ? "note" : "notes"} will be added.` : "";

  return (
    <div {...stylex.props(styles.wrap)}>
      {session.saveState === "error" ? (
        <Alert status="danger" role="alert">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Your latest changes are not saved</Alert.Title>
            <Alert.Description>
              {session.saveError === "quota" ? "Browser storage is full." : copy.storage} Export a backup so nothing is lost.
            </Alert.Description>
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              <Button size="sm" variant="prominent" onClick={() => void session.retrySave()}>Try again</Button>
              <Button size="sm" variant="bordered" onClick={exportBackup}>Export backup</Button>
            </div>
          </Alert.Content>
        </Alert>
      ) : null}
      {!session.persistent ? (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Temporary session</Alert.Title>
            <Alert.Description>{copy.storageOff}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      <div {...stylex.props(styles.head)}>
        <div>
          <h1 {...stylex.props(styles.h1)}>Notes</h1>
          <p {...stylex.props(styles.count)} aria-live="polite">
            {notes.length} {notes.length === 1 ? "note" : "notes"}
            {filtering ? `, ${visible.length} shown` : ""}
          </p>
        </div>
        <div {...stylex.props(styles.newDesktop)}>
          <Button variant="prominent" icon={<PlusIcon />} onClick={openNew}>New note</Button>
        </div>
      </div>

      {notes.length > 0 ? (
        <>
          <div {...stylex.props(styles.tools)}>
            <div {...stylex.props(styles.search)}>
              <SearchField fullWidth>
                <SearchField.Group>
                  <SearchField.SearchIcon />
                  <SearchField.Input aria-label="Search notes" placeholder="Search notes" value={query} onValueChange={setQuery} />
                  <SearchField.ClearButton aria-label="Clear search" />
                </SearchField.Group>
              </SearchField>
            </div>
            <SegmentedControl
              aria-label="Sort notes"
              value={prefs.sort}
              onValueChange={(v) => v && onPrefs({ sort: v as Preferences["sort"] })}
              items={[
                { value: "new", label: "Newest" },
                { value: "old", label: "Oldest" },
                { value: "az", label: "A to Z" },
              ]}
            />
          </div>
          {tags.length > 0 ? (
            <div {...stylex.props(styles.tags)} role="group" aria-label="Filter by tag">
              {tags.map((t) => (
                <Button key={t} size="sm" variant={tag === t ? "prominent" : "bordered"} aria-pressed={tag === t} onClick={() => setTag(tag === t ? "" : t)}>
                  #{t}
                </Button>
              ))}
            </div>
          ) : null}
        </>
      ) : null}

      {visible.length === 0 ? (
        <div {...stylex.props(styles.empty)}>
          <h2 {...stylex.props(styles.emptyTitle)}>{notes.length ? "No notes match" : "Your vault is empty"}</h2>
          <p {...stylex.props(styles.emptyText)}>
            {notes.length
              ? "Try a different search or clear the tag filter."
              : "Add your first note. It is encrypted before it is saved on this device."}
          </p>
          {notes.length ? (
            <Button variant="bordered" onClick={() => { setQuery(""); setTag(""); }}>Clear filters</Button>
          ) : (
            <Button variant="prominent" icon={<PlusIcon />} onClick={openNew}>New note</Button>
          )}
        </div>
      ) : (
        <div {...stylex.props(styles.grid, prefs.view === "list" && styles.list)}>
          {visible.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              onEdit={() => { setEditing(note); setEditorOpen(true); }}
              onPin={() => commit(notes.map((n) => (n.id === note.id ? { ...n, pin: !n.pin } : n)))}
              onCopy={() => void copyText(note)}
              onDelete={() => setDeleting(note)}
              onTag={setTag}
            />
          ))}
        </div>
      )}

      <div {...stylex.props(styles.spacer)} />
      <div {...stylex.props(styles.mobileBar)}>
        <Button variant="prominent" size="lg" fullWidth icon={<PlusIcon />} onClick={openNew}>New note</Button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="visually-hidden"
        tabIndex={-1}
        aria-label="Choose a backup file"
        data-testid="import-input"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <NoteEditor open={editorOpen} note={editing} onClose={() => setEditorOpen(false)} onSave={save} />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this note?"
        description="The note is removed from this vault. This cannot be undone unless you have a backup."
        confirmLabel="Delete note"
        destructive
        onConfirm={() => {
          if (deleting) commit(notes.filter((n) => n.id !== deleting.id));
          notify("Note deleted");
        }}
      />

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title="Import this backup?"
        description={
          pending
            ? `${mergedNote} ${pending.skipped} already in this vault will be skipped. Existing notes are never changed or removed.`
            : ""
        }
        confirmLabel={pending && pending.added === 0 ? "Close" : "Import notes"}
        onConfirm={() => {
          if (!pending) return;
          const result = session.applyImport(pending.incoming);
          notify(`Imported ${result.added} ${result.added === 1 ? "note" : "notes"}`, "success");
        }}
      />

      <SettingsModal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        prefs={prefs}
        onPrefs={onPrefs}
        persistent={session.persistent}
        onExport={() => void exportBackup()}
        onImport={() => { setSettingsOpen(false); window.setTimeout(() => fileRef.current?.click(), 50); }}
        onEraseVault={onEraseVault}
        onEraseAll={onEraseAll}
        sizeLabel={sizeLabel}
        onExportMarkdown={() => setMdConfirm(true)}
        onChangePassphrase={() => setPassDialog(true)}
      />

      <ConfirmDialog
        open={mdConfirm}
        onOpenChange={setMdConfirm}
        title="Export notes as readable text?"
        description="The Markdown file is not encrypted. Anyone who gets the file can read every note. Store it somewhere safe and delete it when you are done."
        confirmLabel="Export Markdown"
        onConfirm={() => {
          downloadTextFile(backupFilename().replace("backup", "notes").replace(".json", ".md"), session.exportMarkdown(), "text/markdown");
          notify("Markdown exported", "success");
        }}
      />

      <ChangePassphraseDialog
        open={passDialog}
        onOpenChange={setPassDialog}
        onChange={session.changePassphrase}
        onDone={() => {
          setPassDialog(false);
          notify("Passphrase changed", "success", "Use the new passphrase next time you unlock.");
        }}
      />
    </div>
  );
}
