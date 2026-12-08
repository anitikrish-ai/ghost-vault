import { useEffect, useMemo, useRef, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { tokens } from "@lenso/tokens/tokens.stylex.const";
import { Alert, SearchField, SegmentedControl } from "@lenso/ui";
import { Button } from "./ui";
import {
  activeNotes,
  collectTags,
  filterAndSort,
  moveToTrash,
  newNoteId,
  purgeExpired,
  restoreFromTrash,
  trashedNotes,
  type Note,
} from "../domain/notes";
import { copySecret, CLIPBOARD_CLEAR_MS } from "../lib/clipboard";
import { usePrivacyShield } from "../hooks/usePrivacyShield";
import { CommandPalette, type PaletteAction } from "./CommandPalette";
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
import { CommandIcon, DownloadIcon, EditIcon, LockIcon, PlusIcon, SettingsIcon, TrashIcon } from "./icons";
import { GlassButton } from "./ui";
import { withClass } from "../lib/cx";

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
    borderRadius: 28,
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
    pointerEvents: "none",
  },
  mobileBtn: { pointerEvents: "auto" },
  tabs: { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" },
  trashHint: { margin: 0, fontSize: 13, color: tokens.labelSecondary },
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
  const { notes: allNotes, commit } = session;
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
  const [area, setArea] = useState<"notes" | "trash">("notes");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [foreverNote, setForeverNote] = useState<Note | null>(null);
  const [emptyTrashOpen, setEmptyTrashOpen] = useState(false);
  const shielded = usePrivacyShield(prefs.privacyShield);

  // Notes deleted more than 30 days ago are removed for good once per unlock.
  const purged = useRef(false);
  useEffect(() => {
    if (purged.current) return;
    purged.current = true;
    const kept = purgeExpired(allNotes);
    if (kept !== allNotes) commit(kept);
  }, [allNotes, commit]);

  const notes = useMemo(() => activeNotes(allNotes), [allNotes]);
  const trash = useMemo(() => trashedNotes(allNotes), [allNotes]);
  const pool = area === "trash" ? trash : notes;

  useEffect(() => {
    if (!settingsOpen) return;
    void session.exportBackup().then((t) => {
      const kb = new Blob([t]).size / 1024;
      setSizeLabel(`Encrypted size: ${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB.`);
    });
  }, [settingsOpen, session, allNotes]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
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

  const tags = useMemo(() => collectTags(pool), [pool]);
  const visible = useMemo(() => filterAndSort(pool, { query, tag, sort: prefs.sort }), [pool, query, tag, prefs.sort]);
  const filtering = Boolean(query.trim() || tag);

  const openNew = () => {
    setEditing(null);
    setEditorOpen(true);
  };

  const save = (value: { title: string; body: string; tags: string[] }) => {
    if (editing) {
      commit(allNotes.map((n) => (n.id === editing.id ? { ...n, ...value, ts: Date.now() } : n)));
    } else {
      commit([...allNotes, { id: newNoteId(), ...value, ts: Date.now(), pin: false }]);
    }
    setEditorOpen(false);
    notify(editing ? "Note updated" : "Note saved", "success");
  };

  const copyText = async (note: Note) => {
    try {
      await copySecret(note.body, prefs.clearClipboard ? CLIPBOARD_CLEAR_MS : null);
      notify("Copied to clipboard", "success", prefs.clearClipboard ? "The clipboard clears in 30 seconds." : undefined);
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

  const paletteActions: PaletteAction[] = [
    { id: "new", label: "New note", hint: "N", icon: <PlusIcon />, group: "Actions", run: openNew },
    { id: "settings", label: "Open settings", icon: <SettingsIcon />, group: "Vault", run: () => setSettingsOpen(true) },
    { id: "export", label: "Export encrypted backup", icon: <DownloadIcon />, group: "Vault", run: () => void exportBackup() },
    { id: "trash", label: area === "trash" ? "Show notes" : `Show Trash (${trash.length})`, icon: <TrashIcon />, group: "Vault", run: () => setArea(area === "trash" ? "notes" : "trash") },
    { id: "lock", label: "Lock vault", hint: "L", icon: <LockIcon />, group: "Vault", run: () => session.lock("manual") },
    ...notes.slice(0, 50).map((n) => ({
      id: `note-${n.id}`,
      label: n.title || n.body.slice(0, 48) || "Untitled note",
      icon: <EditIcon />,
      group: "Notes" as const,
      run: () => {
        setArea("notes");
        setEditing(n);
        setEditorOpen(true);
      },
    })),
  ];

  const mergedNote = pending ? `${pending.added} new ${pending.added === 1 ? "note" : "notes"} will be added.` : "";

  return (
    <div {...withClass(stylex.props(styles.wrap), shielded && "gv-shielded")}>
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
          <h1 {...stylex.props(styles.h1)}>{area === "trash" ? "Trash" : "Notes"}</h1>
          <p {...stylex.props(styles.count)} aria-live="polite">
            {pool.length} {pool.length === 1 ? "note" : "notes"}
            {filtering ? `, ${visible.length} shown` : ""}
          </p>
        </div>
        <div {...stylex.props(styles.tabs)}>
          <SegmentedControl
            aria-label="Vault area"
            value={area}
            onValueChange={(v) => {
              if (!v) return;
              setArea(v as "notes" | "trash");
              setQuery("");
              setTag("");
            }}
            items={[
              { value: "notes", label: "Notes" },
              { value: "trash", label: trash.length ? `Trash (${trash.length})` : "Trash" },
            ]}
          />
          <GlassButton isIconOnly aria-label="Quick actions" onClick={() => setPaletteOpen(true)}>
            <CommandIcon />
          </GlassButton>
          <div {...stylex.props(styles.newDesktop)}>
            <GlassButton variant="prominent" icon={<PlusIcon />} onClick={openNew}>
              New note
            </GlassButton>
          </div>
        </div>
      </div>
      {area === "trash" && trash.length > 0 ? (
        <p {...stylex.props(styles.trashHint)}>
          Notes in Trash are deleted for good after 30 days.{" "}
          <Button size="sm" variant="borderless" destructive onClick={() => setEmptyTrashOpen(true)}>
            Empty Trash
          </Button>
        </p>
      ) : null}

      {pool.length > 0 ? (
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
        <div {...withClass(stylex.props(styles.empty), "gv-glass")}>
          <h2 {...stylex.props(styles.emptyTitle)}>
            {pool.length ? "No notes match" : area === "trash" ? "Trash is empty" : "Your vault is empty"}
          </h2>
          <p {...stylex.props(styles.emptyText)}>
            {pool.length
              ? "Try a different search or clear the tag filter."
              : area === "trash"
                ? "Deleted notes wait here for 30 days so you can restore them."
                : "Add your first note. It is encrypted before it is saved on this device."}
          </p>
          {pool.length ? (
            <Button variant="bordered" onClick={() => { setQuery(""); setTag(""); }}>Clear filters</Button>
          ) : area === "notes" ? (
            <GlassButton variant="prominent" icon={<PlusIcon />} onClick={openNew}>New note</GlassButton>
          ) : null}
        </div>
      ) : (
        <div {...stylex.props(styles.grid, prefs.view === "list" && styles.list)}>
          {visible.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              trashed={area === "trash"}
              onEdit={() => { setEditing(note); setEditorOpen(true); }}
              onPin={() => commit(allNotes.map((n) => (n.id === note.id ? { ...n, pin: !n.pin } : n)))}
              onCopy={() => void copyText(note)}
              onDelete={() => (area === "trash" ? setForeverNote(note) : setDeleting(note))}
              onRestore={() => {
                commit(restoreFromTrash(allNotes, note.id));
                notify("Note restored", "success");
              }}
              onTag={setTag}
            />
          ))}
        </div>
      )}

      <div {...stylex.props(styles.spacer)} />
      <div {...stylex.props(styles.mobileBar)}>
        <div {...stylex.props(styles.mobileBtn)}>
          <GlassButton variant="prominent" size="lg" fullWidth icon={<PlusIcon />} onClick={openNew}>New note</GlassButton>
        </div>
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
        title="Move this note to Trash?"
        description="You can restore it from Trash for 30 days. After that it is deleted for good."
        confirmLabel="Move to Trash"
        destructive
        onConfirm={() => {
          if (deleting) commit(moveToTrash(allNotes, deleting.id));
          notify("Moved to Trash");
        }}
      />

      <ConfirmDialog
        open={foreverNote !== null}
        onOpenChange={(o) => !o && setForeverNote(null)}
        title="Delete this note forever?"
        description="This cannot be undone unless you have a backup."
        confirmLabel="Delete forever"
        destructive
        onConfirm={() => {
          if (foreverNote) commit(allNotes.filter((n) => n.id !== foreverNote.id));
          notify("Note deleted");
        }}
      />

      <ConfirmDialog
        open={emptyTrashOpen}
        onOpenChange={setEmptyTrashOpen}
        title="Empty Trash?"
        description={`${trash.length} ${trash.length === 1 ? "note" : "notes"} will be deleted for good. This cannot be undone unless you have a backup.`}
        confirmLabel="Empty Trash"
        destructive
        onConfirm={() => {
          commit(notes);
          notify("Trash emptied");
        }}
      />

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} actions={paletteActions} />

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
