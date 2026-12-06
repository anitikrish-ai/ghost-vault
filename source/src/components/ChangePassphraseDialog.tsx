import { useState } from "react";
import { Modal, TextField } from "@lenso/ui";
import { Button } from "./ui";
import { generatePassphrase } from "../crypto/vault-crypto";
import { SparkIcon } from "./icons";
import { copy } from "../copy";

type Result = "ok" | "wrong-current" | "too-short" | "exists" | "storage";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (current: string, next: string) => Promise<Result>;
  onDone: () => void;
}

export function ChangePassphraseDialog({ open, onOpenChange, onChange, onDone }: Props) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setCurrent("");
    setNext("");
    setConfirm("");
    setReveal(false);
    setError(null);
  };
  const close = (o: boolean) => {
    if (!o) reset();
    onOpenChange(o);
  };

  const submit = async () => {
    setError(null);
    if (next !== confirm) return setError(copy.mismatch);
    setBusy(true);
    const r = await onChange(current, next);
    setBusy(false);
    if (r === "ok") {
      reset();
      onDone();
      return;
    }
    setError(
      r === "wrong-current"
        ? "The current passphrase is not correct."
        : r === "too-short"
          ? copy.tooShort
          : r === "exists"
            ? "Choose a different passphrase. This one is the same or already used by another vault on this device."
            : copy.storage,
    );
  };

  const type = reveal ? "text" : "password";
  return (
    <Modal open={open} onOpenChange={close}>
      <Modal.Backdrop />
      <Modal.Content size="md">
        <Modal.Close aria-label="Close" />
        <Modal.Header>
          <Modal.Title>Change passphrase</Modal.Title>
          <Modal.Description>Your notes are re-encrypted with the new passphrase. Older backups still need the old one.</Modal.Description>
        </Modal.Header>
        <Modal.Body>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <TextField fullWidth layout="stacked">
              <TextField.Label>Current passphrase</TextField.Label>
              <TextField.Input variant="secondary" type={type} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
            </TextField>
            <TextField fullWidth layout="stacked">
              <TextField.Label>New passphrase</TextField.Label>
              <TextField.Input variant="secondary" type={type} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
            </TextField>
            <TextField fullWidth layout="stacked">
              <TextField.Label>Confirm new passphrase</TextField.Label>
              <TextField.Input variant="secondary" type={type} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </TextField>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Button type="button" size="sm" variant="bordered" icon={<SparkIcon />} onClick={() => { const p = generatePassphrase(); setNext(p); setConfirm(p); setReveal(true); }}>Generate</Button>
              <Button type="button" size="sm" variant="borderless" aria-pressed={reveal} onClick={() => setReveal((v) => !v)}>{reveal ? "Hide" : "Show"}</Button>
            </div>
            <p role="alert" hidden={!error} style={{ margin: 0, fontSize: 13, color: "var(--lenso-status-error-text)" }}>{error}</p>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="bordered" onClick={() => close(false)}>Cancel</Button>
          <Button variant="prominent" isLoading={busy} disabled={!current || !next || !confirm} onClick={() => void submit()}>Change passphrase</Button>
        </Modal.Footer>
      </Modal.Content>
    </Modal>
  );
}
