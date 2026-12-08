import { useCallback, useEffect, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { tokens } from "@lenso/tokens/tokens.stylex.const";
import { Popover } from "@lenso/ui";
import { Button } from "./ui";
import { KeyIcon, RestoreIcon } from "./icons";
import { DEFAULT_PASSWORD_OPTIONS, entropyBits, generatePassword, type PasswordOptions } from "../lib/password";

const styles = stylex.create({
  panel: { display: "flex", flexDirection: "column", gap: 12, width: 300, maxWidth: "calc(100vw - 48px)" },
  out: {
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontSize: 15,
    lineHeight: 1.4,
    padding: "10px 12px",
    borderRadius: 12,
    backgroundColor: tokens.fillTertiary,
    overflowWrap: "anywhere",
    userSelect: "all",
    minHeight: 24,
  },
  row: { display: "flex", alignItems: "center", gap: 10, fontSize: 14 },
  grow: { flex: 1 },
  range: { width: "100%", accentColor: "var(--lenso-tint)" },
  meta: { fontSize: 12, color: tokens.labelSecondary },
  opts: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 14 },
  actions: { display: "flex", gap: 8, justifyContent: "flex-end" },
});

const OPTION_LABELS: [keyof Omit<PasswordOptions, "length">, string][] = [
  ["lower", "a–z"],
  ["upper", "A–Z"],
  ["digits", "0–9"],
  ["symbols", "!@#"],
];

export function PasswordGenerator({ onInsert }: { onInsert: (value: string) => void }) {
  const [opts, setOpts] = useState<PasswordOptions>(DEFAULT_PASSWORD_OPTIONS);
  const [value, setValue] = useState("");
  const regenerate = useCallback(() => setValue(generatePassword(opts)), [opts]);
  useEffect(regenerate, [regenerate]);

  const toggle = (key: keyof Omit<PasswordOptions, "length">) => {
    const next = { ...opts, [key]: !opts[key] };
    // Never allow every set to be switched off.
    if (next.lower || next.upper || next.digits || next.symbols) setOpts(next);
  };

  return (
    <Popover>
      <Popover.Trigger render={<Button size="sm" variant="bordered" icon={<KeyIcon />} aria-label="Password generator" />}>
        Password
      </Popover.Trigger>
      <Popover.Content>
        <div {...stylex.props(styles.panel)}>
          <Popover.Title>Password generator</Popover.Title>
          <div {...stylex.props(styles.out)} data-testid="generated-password" aria-live="polite">
            {value}
          </div>
          <div {...stylex.props(styles.row)}>
            <label htmlFor="pw-length" {...stylex.props(styles.grow)}>
              Length: {opts.length}
            </label>
            <span {...stylex.props(styles.meta)}>~{entropyBits(opts)} bits</span>
          </div>
          <input
            id="pw-length"
            type="range"
            min={8}
            max={64}
            value={opts.length}
            onChange={(e) => setOpts({ ...opts, length: Number(e.target.value) })}
            {...stylex.props(styles.range)}
          />
          <div {...stylex.props(styles.opts)}>
            {OPTION_LABELS.map(([key, label]) => (
              <label key={key} {...stylex.props(styles.row)}>
                <input type="checkbox" checked={opts[key]} onChange={() => toggle(key)} />
                {label}
              </label>
            ))}
          </div>
          <div {...stylex.props(styles.actions)}>
            <Button size="sm" variant="bordered" icon={<RestoreIcon />} onClick={regenerate}>
              New
            </Button>
            <Popover.Close render={<Button size="sm" variant="prominent" onClick={() => onInsert(value)} />}>Insert</Popover.Close>
          </div>
        </div>
      </Popover.Content>
    </Popover>
  );
}
