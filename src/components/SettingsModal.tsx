import { useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { tokens } from "@lenso/tokens/tokens.stylex.const";
import { Modal, SegmentedControl, Separator, Switch, TextField } from "@lenso/ui";
import { Button } from "./ui";
import type { AutoLockMs, Preferences } from "../storage/preferences";
import { ConfirmDialog } from "./ConfirmDialog";
import { DownloadIcon, UploadIcon } from "./icons";

const styles = stylex.create({
  section: { display: "flex", flexDirection: "column", gap: 10, paddingBlock: 4 },
  h: { margin: 0, fontSize: 15, fontWeight: 600 },
  p: { margin: 0, fontSize: 13, lineHeight: 1.5, color: tokens.labelSecondary },
  sw: { textAlign: "start", alignItems: "center", gap: 12, fontSize: 14 },
  row: { display: "flex", gap: 8, flexWrap: "wrap" },
  stack: { display: "flex", flexDirection: "column", gap: 16 },
});

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prefs: Preferences;
  onPrefs: (patch: Partial<Preferences>) => void;
  onExport: () => void;
  onImport: () => void;
  onEraseVault: () => Promise<void>;
  onEraseAll: () => Promise<void>;
  persistent: boolean;
  onChangePassphrase: () => void;
  onExportMarkdown: () => void;
  sizeLabel: string;
}

export function SettingsModal({ open, onOpenChange, prefs, onPrefs, onExport, onImport, onEraseVault, onEraseAll, persistent, onChangePassphrase, onExportMarkdown, sizeLabel }: Props) {
  const [erase, setErase] = useState<null | "vault" | "all">(null);
  const [typed, setTyped] = useState("");
  const close = () => {
    setErase(null);
    setTyped("");
  };
  return (
    <>
      <Modal open={open} onOpenChange={onOpenChange}>
        <Modal.Backdrop />
        <Modal.Content size="lg">
          <Modal.Close aria-label="Close settings" />
          <Modal.Header>
            <Modal.Title>Settings</Modal.Title>
            <Modal.Description>Appearance, locking and your data.</Modal.Description>
          </Modal.Header>
          <Modal.Body>
            <div {...stylex.props(styles.stack)}>
              <section {...stylex.props(styles.section)} aria-labelledby="set-appearance">
                <h3 id="set-appearance" {...stylex.props(styles.h)}>Appearance</h3>
                <SegmentedControl
                  aria-label="Theme"
                  value={prefs.theme}
                  onValueChange={(v) => v && onPrefs({ theme: v as Preferences["theme"] })}
                  items={[
                    { value: "system", label: "System" },
                    { value: "light", label: "Light" },
                    { value: "dark", label: "Dark" },
                  ]}
                />
                <SegmentedControl
                  aria-label="Note layout"
                  value={prefs.view}
                  onValueChange={(v) => v && onPrefs({ view: v as Preferences["view"] })}
                  items={[
                    { value: "grid", label: "Grid" },
                    { value: "list", label: "List" },
                  ]}
                />
              </section>
              <Separator />
              <section {...stylex.props(styles.section)} aria-labelledby="set-lock">
                <h3 id="set-lock" {...stylex.props(styles.h)}>Auto-lock</h3>
                <p {...stylex.props(styles.p)}>Lock the vault after you stop using it. Locking clears your notes from memory.</p>
                <SegmentedControl
                  aria-label="Lock after"
                  value={String(prefs.autoLock)}
                  onValueChange={(v) => {
                    if (!v) return;
                    const ms = Number(v) as AutoLockMs;
                    onPrefs(ms === 60_000 ? { autoLock: ms, lockOnHide: true } : { autoLock: ms });
                  }}
                  items={[
                    { value: "0", label: "Never" },
                    { value: "60000", label: "1 min" },
                    { value: "300000", label: "5 min" },
                    { value: "900000", label: "15 min" },
                  ]}
                />
                <Switch checked={prefs.lockOnHide} onCheckedChange={(v) => onPrefs({ lockOnHide: v })}>
                  <Switch.Content xstyle={styles.sw}>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                    Also lock when this tab is hidden
                  </Switch.Content>
                </Switch>
              </section>
              <Separator />
              <section {...stylex.props(styles.section)} aria-labelledby="set-privacy">
                <h3 id="set-privacy" {...stylex.props(styles.h)}>Privacy</h3>
                <Switch checked={prefs.privacyShield} onCheckedChange={(v) => onPrefs({ privacyShield: v })}>
                  <Switch.Content xstyle={styles.sw}>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                    Blur notes when this window loses focus
                  </Switch.Content>
                </Switch>
                <Switch checked={prefs.clearClipboard} onCheckedChange={(v) => onPrefs({ clearClipboard: v })}>
                  <Switch.Content xstyle={styles.sw}>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                    Clear the clipboard 30 seconds after copying a note
                  </Switch.Content>
                </Switch>
              </section>
              <Separator />
              <section {...stylex.props(styles.section)} aria-labelledby="set-backup">
                <h3 id="set-backup" {...stylex.props(styles.h)}>Backup</h3>
                <p {...stylex.props(styles.p)}>
                  A backup is an encrypted file. It opens only with this vault's passphrase. Importing adds notes and never deletes or replaces existing ones.
                </p>
                <div {...stylex.props(styles.row)}>
                  <Button variant="bordered" icon={<DownloadIcon />} onClick={onExport}>Export backup</Button>
                  <Button variant="bordered" icon={<UploadIcon />} onClick={onImport}>Import backup</Button>
                  <Button variant="bordered" icon={<DownloadIcon />} onClick={onExportMarkdown}>Export as Markdown</Button>
                </div>
                <p {...stylex.props(styles.p)}>Markdown export is readable text and is not encrypted. {sizeLabel}</p>
              </section>
              <Separator />
              <section {...stylex.props(styles.section)} aria-labelledby="set-pass">
                <h3 id="set-pass" {...stylex.props(styles.h)}>Passphrase</h3>
                <p {...stylex.props(styles.p)}>Re-encrypt this vault with a new passphrase. You will stay unlocked.</p>
                <div {...stylex.props(styles.row)}>
                  <Button variant="bordered" onClick={onChangePassphrase}>Change passphrase</Button>
                </div>
              </section>
              <Separator />
              <section {...stylex.props(styles.section)} aria-labelledby="set-security">
                <h3 id="set-security" {...stylex.props(styles.h)}>How your notes are protected</h3>
                <p {...stylex.props(styles.p)}>
                  Your passphrase is stretched with PBKDF2 (SHA-256, 250,000 rounds) into a vault ID and an AES-256-GCM key. Every save uses a new random IV. Encryption happens in this browser and only ciphertext is stored. The salt is fixed so older backups keep working, which is why a long passphrase matters.
                </p>
                {!persistent ? <p {...stylex.props(styles.p)}>Storage is blocked in this browser, so this session is temporary.</p> : null}
              </section>
              <Separator />
              <section {...stylex.props(styles.section)} aria-labelledby="set-danger">
                <h3 id="set-danger" {...stylex.props(styles.h)}>Erase data</h3>
                <p {...stylex.props(styles.p)}>Erasing cannot be undone. Export a backup first.</p>
                <div {...stylex.props(styles.row)}>
                  <Button variant="bordered" destructive onClick={() => setErase("vault")}>Erase this vault</Button>
                  <Button variant="bordered" destructive onClick={() => setErase("all")}>Erase all data on this device</Button>
                </div>
              </section>
            </div>
          </Modal.Body>
        </Modal.Content>
      </Modal>
      <ConfirmDialog
        open={erase !== null}
        onOpenChange={(o) => !o && close()}
        title={erase === "all" ? "Erase all Ghost Vault data?" : "Erase this vault?"}
        description={
          erase === "all"
            ? "This removes every vault and every setting stored by Ghost Vault in this browser."
            : "This permanently removes this vault and all of its notes from this device."
        }
        confirmLabel="Erase permanently"
        destructive
        confirmDisabled={typed !== "ERASE"}
        onConfirm={async () => {
          const kind = erase;
          close();
          onOpenChange(false);
          await (kind === "all" ? onEraseAll() : onEraseVault());
        }}
      >
        <TextField fullWidth layout="stacked">
          <TextField.Label>Type ERASE to confirm</TextField.Label>
          <TextField.Input variant="secondary" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        </TextField>
      </ConfirmDialog>
    </>
  );
}
