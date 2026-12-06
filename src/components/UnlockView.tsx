import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import * as stylex from "@stylexjs/stylex";
import { tokens } from "@lenso/tokens/tokens.stylex.const";
import { Accordion, Alert, Meter, SegmentedControl, Switch, TextField } from "@lenso/ui";
import { Button } from "./ui";
import { copy } from "../copy";
import { generatePassphrase, passphraseScore, strengthLabel, MIN_PASSPHRASE_LENGTH } from "../crypto/vault-crypto";
import type { AccessResult, LockReason } from "../hooks/useVaultSession";
import { EyeIcon, EyeOffIcon, SparkIcon } from "./icons";

const styles = stylex.create({
  wrap: {
    maxWidth: 460,
    marginInline: "auto",
    display: "flex",
    flexDirection: "column",
    gap: 24,
    paddingBlock: { default: 24, "@media (max-width: 640px)": 4 },
  },
  intro: { display: "flex", flexDirection: "column", gap: 8 },
  h1: {
    margin: 0,
    fontSize: { default: 32, "@media (max-width: 640px)": 28 },
    lineHeight: 1.12,
    letterSpacing: "-0.025em",
    fontWeight: 700,
    textWrap: "balance",
  },
  lead: { margin: 0, fontSize: 16, lineHeight: 1.5, color: tokens.labelSecondary },
  panel: {
    display: "flex",
    flexDirection: "column",
    gap: 16,
    padding: { default: 24, "@media (max-width: 640px)": 16 },
    borderRadius: 8,
    backgroundColor: tokens.backgroundGroupedSecondary,
    boxShadow: tokens.surfaceShadow,
  },
  labelRow: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 },
  error: { margin: 0, fontSize: 13, lineHeight: 1.4, color: tokens.statusErrorText },
  hint: { margin: 0, fontSize: 13, lineHeight: 1.45, color: tokens.labelSecondary },
  actions: { display: "flex", gap: 8, flexWrap: "wrap" },
  grow: { flex: "1 1 180px" },
  meterRow: { display: "flex", flexDirection: "column", gap: 6 },
  switchText: { textAlign: "start", alignItems: "center", gap: 12, fontSize: 14, lineHeight: 1.4 },
  faq: { margin: 0, fontSize: 14, lineHeight: 1.55, color: tokens.labelSecondary },
});

type Mode = "unlock" | "create";

interface Props {
  persistent: boolean;
  hasVaults: boolean | null;
  lockReason: LockReason | null;
  onUnlock: (passphrase: string) => Promise<AccessResult>;
  onCreate: (passphrase: string) => Promise<AccessResult>;
}

export function UnlockView({ persistent, hasVaults, lockReason, onUnlock, onCreate }: Props) {
  const [mode, setMode] = useState<Mode>("unlock");
  const [passphrase, setPassphrase] = useState("");
  const [confirm, setConfirm] = useState("");
  const [reveal, setReveal] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const modeChosen = useRef(false);
  const errorId = useId();
  const hintId = useId();

  // First visit on this device starts on "Create vault".
  useEffect(() => {
    if (hasVaults === false && !modeChosen.current) setMode("create");
  }, [hasVaults]);

  const score = passphraseScore(passphrase);
  const label = strengthLabel(score);
  const creating = mode === "create";

  const reset = (next: Mode) => {
    modeChosen.current = true;
    setMode(next);
    setError(null);
    setNotFound(false);
    setConfirm("");
    setUnderstood(false);
  };

  const fail = (result: Extract<AccessResult, { ok: false }>) => {
    setNotFound(false);
    switch (result.reason) {
      case "too-short":
        return setError(copy.tooShort);
      case "not-found":
        setError(null);
        return setNotFound(true);
      case "exists":
        return setError(copy.exists);
      case "damaged":
        return setError(copy.damaged);
      default:
        return setError(copy.storage);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setNotFound(false);
    if (passphrase.length < MIN_PASSPHRASE_LENGTH) return setError(copy.tooShort);
    if (creating && passphrase !== confirm) return setError(copy.mismatch);
    setBusy(true);
    const result = await (creating ? onCreate(passphrase) : onUnlock(passphrase));
    setBusy(false);
    if (!result.ok) return fail(result);
    // The session now owns the secret. Clear the form state.
    setPassphrase("");
    setConfirm("");
    setReveal(false);
  };

  const generate = () => {
    const phrase = generatePassphrase();
    setPassphrase(phrase);
    setConfirm(phrase);
    setReveal(true);
    setError(null);
  };

  const describedBy = [error ? errorId : null, creating ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div {...stylex.props(styles.wrap)}>
      <div {...stylex.props(styles.intro)}>
        <h1 {...stylex.props(styles.h1)}>{copy.tagline}</h1>
        <p {...stylex.props(styles.lead)}>{copy.unlockIntro}</p>
      </div>

      {lockReason && copy.lockReasons[lockReason] ? (
        <Alert status="accent">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>{copy.lockReasons[lockReason]}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      {!persistent ? (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Temporary session</Alert.Title>
            <Alert.Description>{copy.storageOff}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      <form {...stylex.props(styles.panel)} onSubmit={submit} noValidate aria-label="Unlock or create a vault">
        <SegmentedControl
          aria-label="Choose an action"
          value={mode}
          onValueChange={(value) => value && reset(value as Mode)}
          items={[
            { value: "unlock", label: "Unlock" },
            { value: "create", label: "Create vault" },
          ]}
        />

        <TextField fullWidth layout="stacked">
          <div {...stylex.props(styles.labelRow)}>
            <TextField.Label>Passphrase</TextField.Label>
            <Button
              type="button"
              size="sm"
              variant="borderless"
              onClick={() => setReveal((v) => !v)}
              aria-pressed={reveal}
              icon={reveal ? <EyeOffIcon /> : <EyeIcon />}
            >
              {reveal ? "Hide" : "Show"}
            </Button>
          </div>
          <TextField.Input
            name="passphrase"
            type={reveal ? "text" : "password"}
            autoComplete={creating ? "new-password" : "current-password"}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            placeholder={creating ? "A long, unique phrase" : "Your passphrase"}
          />
        </TextField>

        {creating ? (
          <>
            <TextField fullWidth layout="stacked">
              <TextField.Label>Confirm passphrase</TextField.Label>
              <TextField.Input
                name="confirm"
                type={reveal ? "text" : "password"}
                autoComplete="new-password"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Type it again"
              />
            </TextField>

            <div {...stylex.props(styles.meterRow)}>
              <Meter
                value={score}
                min={0}
                max={100}
                aria-label="Passphrase strength estimate"
                color={label === "strong" ? "success" : label === "fair" ? "warning" : "danger"}
              >
                <Meter.Label>Strength estimate</Meter.Label>
                <Meter.Output>{() => (label === "empty" ? "" : label[0]!.toUpperCase() + label.slice(1))}</Meter.Output>
                <Meter.Track>
                  <Meter.Fill />
                </Meter.Track>
              </Meter>
              <p id={hintId} {...stylex.props(styles.hint)}>
                Longer is stronger. A generated passphrase has about 144 bits of randomness.
              </p>
            </div>

            <Switch checked={understood} onCheckedChange={setUnderstood}>
              <Switch.Content xstyle={styles.switchText}>
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
                I understand that nobody can recover this passphrase.
              </Switch.Content>
            </Switch>
          </>
        ) : null}

        <p
          id={errorId}
          role="alert"
          {...stylex.props(styles.error)}
          hidden={!error}
        >
          {error}
        </p>

        {notFound ? (
          <Alert status="warning" role="alert">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>No matching vault</Alert.Title>
              <Alert.Description>{copy.noMatch}</Alert.Description>
              <div style={{ marginTop: 12 }}>
                <Button
                  type="button"
                  size="sm"
                  variant="bordered"
                  onClick={() => {
                    modeChosen.current = true;
                    setMode("create");
                    setNotFound(false);
                    setConfirm("");
                  }}
                >
                  Create a vault with this passphrase
                </Button>
              </div>
            </Alert.Content>
          </Alert>
        ) : null}

        <div {...stylex.props(styles.actions)}>
          <div {...stylex.props(styles.grow)}>
            <Button
              type="submit"
              variant="prominent"
              size="lg"
              fullWidth
              isLoading={busy}
              disabled={creating && (!understood || !passphrase || !confirm)}
            >
              {creating ? "Create vault" : "Unlock"}
            </Button>
          </div>
          {creating ? (
            <Button type="button" variant="bordered" size="lg" icon={<SparkIcon />} onClick={generate} disabled={busy}>
              Generate
            </Button>
          ) : null}
        </div>
      </form>

      <Accordion>
        <Accordion.Item value="where">
          <Accordion.Heading>
            <Accordion.Trigger>
              Where is my data stored?
              <Accordion.Indicator />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body>
              <p {...stylex.props(styles.faq)}>
                Only in this browser, as encrypted data. Ghost Vault has no server and no account. Use a
                backup file to move your notes to another device.
              </p>
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="forgot">
          <Accordion.Heading>
            <Accordion.Trigger>
              What if I forget my passphrase?
              <Accordion.Indicator />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body>
              <p {...stylex.props(styles.faq)}>
                Your notes cannot be recovered. The passphrase is the only key and it is never stored. Keep it
                somewhere safe, such as a password manager.
              </p>
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion>
    </div>
  );
}
