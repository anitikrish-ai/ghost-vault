import * as stylex from "@stylexjs/stylex";
import { tokens } from "@lenso/tokens/tokens.stylex.const";
import { Button } from "./ui";
import { ArrowLeftIcon } from "./icons";

const styles = stylex.create({
  wrap: { maxWidth: 680, marginInline: "auto", display: "flex", flexDirection: "column", gap: 20 },
  h1: { margin: 0, fontSize: 30, fontWeight: 700, letterSpacing: "-0.02em" },
  h2: { margin: "12px 0 0", fontSize: 17, fontWeight: 600 },
  p: { margin: 0, fontSize: 15, lineHeight: 1.65, color: tokens.labelSecondary },
  note: { margin: 0, fontSize: 13, color: tokens.labelSecondary },
});

type Section = { title: string; body: string[] };

const PRIVACY: Section[] = [
  { title: "What stays on your device", body: [
    "Your notes are encrypted in your browser with a key made from your passphrase. Only the encrypted result is saved, in this browser's local storage. Your passphrase and your notes in plain text are never saved.",
  ] },
  { title: "What is sent anywhere", body: [
    "Ghost Vault does not send your notes, your passphrase or any usage data to a server. It has no account system, no analytics and no advertising. Your browser loads the app files from the site that hosts them, as it does for any web page. The host may keep ordinary server logs that Ghost Vault cannot see or control.",
  ] },
  { title: "Preferences", body: [
    "Your theme, sort order and auto-lock choices are saved in local storage so they persist. They contain no note content.",
  ] },
  { title: "Backups", body: [
    "An exported backup is an encrypted file. It is created on your device and saved by your browser. Ghost Vault does not upload it. Anyone who has both the file and your passphrase can read your notes.",
  ] },
  { title: "Deleting your data", body: [
    "Use Settings, then Erase data, to remove a vault or everything Ghost Vault stores in this browser. Clearing your browser's site data does the same.",
  ] },
];

const TERMS: Section[] = [
  { title: "Use at your own risk", body: [
    "Ghost Vault is provided as is, without any warranty. Software can have bugs and browsers can lose data. You are responsible for the notes you store and for keeping backups.",
  ] },
  { title: "Your passphrase", body: [
    "Your passphrase is the only key. It is never stored and nobody can recover it. If you lose it, your notes and your backups cannot be opened.",
  ] },
  { title: "Shared devices", body: [
    "Lock the vault when you step away. Auto-lock helps, but it cannot protect a device that is already compromised, for example by malware or a malicious browser extension.",
  ] },
  { title: "Acceptable use", body: [
    "Do not use Ghost Vault for anything unlawful. You are responsible for following the laws that apply to you.",
  ] },
  { title: "Changes", body: [
    "These terms and the app may change. Continuing to use a newer version means you accept the terms shown in it.",
  ] },
];

export function LegalPage({ kind, onBack }: { kind: "privacy" | "terms"; onBack: () => void }) {
  const sections = kind === "privacy" ? PRIVACY : TERMS;
  return (
    <article {...stylex.props(styles.wrap)}>
      <div>
        <Button variant="borderless" size="sm" icon={<ArrowLeftIcon />} onClick={onBack}>Back</Button>
      </div>
      <h1 {...stylex.props(styles.h1)}>{kind === "privacy" ? "Privacy" : "Terms"}</h1>
      <p {...stylex.props(styles.note)}>
        This page describes how the app works. It is not legal advice and it does not name an operator or legal entity.
      </p>
      {sections.map((s) => (
        <section key={s.title}>
          <h2 {...stylex.props(styles.h2)}>{s.title}</h2>
          {s.body.map((text) => (
            <p key={text} {...stylex.props(styles.p)}>{text}</p>
          ))}
        </section>
      ))}
    </article>
  );
}
