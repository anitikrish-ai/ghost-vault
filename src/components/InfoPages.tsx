import * as stylex from "@stylexjs/stylex";
import { tokens } from "@lenso/tokens/tokens.stylex.const";
import { Button } from "./ui";
import { ArrowLeftIcon } from "./icons";

const styles = stylex.create({
  wrap: { maxWidth: 720, marginInline: "auto", display: "flex", flexDirection: "column", gap: 16 },
  h1: { margin: 0, fontSize: 30, fontWeight: 700, letterSpacing: "-0.02em" },
  lead: { margin: 0, fontSize: 17, lineHeight: 1.55, color: tokens.labelSecondary },
  h2: { margin: "16px 0 0", fontSize: 18, fontWeight: 600 },
  p: { margin: "6px 0 0", fontSize: 15, lineHeight: 1.65, color: tokens.labelSecondary },
  list: { margin: "8px 0 0", paddingInlineStart: 20, fontSize: 15, lineHeight: 1.7, color: tokens.labelSecondary },
  table: { width: "100%", borderCollapse: "collapse", marginTop: 8, fontSize: 14 },
  th: { textAlign: "start", padding: "8px 12px 8px 0", color: tokens.labelSecondary, fontWeight: 500, width: "36%", verticalAlign: "top" },
  td: { padding: "8px 0", color: tokens.labelPrimary, overflowWrap: "anywhere" },
  row: { borderTopWidth: 1, borderTopStyle: "solid", borderTopColor: tokens.separator },
  kbd: {
    display: "inline-block",
    minWidth: 22,
    textAlign: "center",
    padding: "1px 6px",
    borderRadius: 6,
    fontSize: 13,
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    backgroundColor: tokens.backgroundGroupedSecondary,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: tokens.separator,
  },
});

function Page({ title, lead, onBack, children }: { title: string; lead: string; onBack: () => void; children: React.ReactNode }) {
  return (
    <article {...stylex.props(styles.wrap)}>
      <div>
        <Button variant="borderless" size="sm" icon={<ArrowLeftIcon />} onClick={onBack}>Back</Button>
      </div>
      <h1 {...stylex.props(styles.h1)}>{title}</h1>
      <p {...stylex.props(styles.lead)}>{lead}</p>
      {children}
    </article>
  );
}

const K = ({ children }: { children: string }) => <kbd {...stylex.props(styles.kbd)}>{children}</kbd>;

export function SecurityPage({ onBack }: { onBack: () => void }) {
  const rows: [string, string][] = [
    ["Key derivation", "PBKDF2 with SHA-256, 250,000 iterations, 384 bits of output"],
    ["Salt", "Fixed text, the same for every vault. This keeps old backups compatible, so a long passphrase matters."],
    ["Vault ID", "The first 16 bytes of the derived output. It names your vault in storage and is not a key."],
    ["Encryption key", "The last 32 bytes, used as an AES-256-GCM key that the browser cannot export"],
    ["Per save", "A new random 12 byte IV, and an authentication tag that detects any change to the data"],
    ["Backup format", "A JSON file with two fields, iv and ct, both base64"],
    ["Where it runs", "Entirely in your browser using the Web Crypto API"],
  ];
  return (
    <Page title="How Ghost Vault protects your notes" lead="Your passphrase is turned into a key in your browser. The key encrypts your notes before anything is saved." onBack={onBack}>
      <h2 {...stylex.props(styles.h2)}>The technical details</h2>
      <table {...stylex.props(styles.table)}>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k} {...stylex.props(styles.row)}>
              <th scope="row" {...stylex.props(styles.th)}>{k}</th>
              <td {...stylex.props(styles.td)}>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 {...stylex.props(styles.h2)}>What this protects against</h2>
      <ul {...stylex.props(styles.list)}>
        <li>Someone who copies your browser storage or a backup file but does not know your passphrase.</li>
        <li>Anyone reading your notes through the host or network, because notes never leave your browser.</li>
        <li>Silent edits to saved data, which fail the authentication check.</li>
      </ul>
      <h2 {...stylex.props(styles.h2)}>What it does not protect against</h2>
      <ul {...stylex.props(styles.list)}>
        <li>Malware, a malicious browser extension or someone watching you type.</li>
        <li>A weak or reused passphrase. A fast computer can guess short phrases offline.</li>
        <li>Notes you copy to the clipboard or export as Markdown, which are not encrypted.</li>
      </ul>
      <h2 {...stylex.props(styles.h2)}>Good habits</h2>
      <ul {...stylex.props(styles.list)}>
        <li>Use the generator, or a long phrase you have not used anywhere else.</li>
        <li>Export an encrypted backup now and then, and store it away from this device.</li>
        <li>Lock the vault when you leave. Keep auto-lock on.</li>
      </ul>
    </Page>
  );
}

export function HelpPage({ onBack }: { onBack: () => void }) {
  const faq: [string, string][] = [
    ["How do I move my notes to another device?", "Export a backup in Settings. On the other device, create a vault with the same passphrase, then import the file."],
    ["Why does my passphrase open nothing?", "Each passphrase is its own vault, and vaults live in one browser. Check for typos, and make sure you are using the browser where you created it."],
    ["Can I use my old Ghost Vault backups?", "Yes. The backup format is unchanged. Create a vault with the passphrase that made the backup, then import it."],
    ["What happens if I clear my browser data?", "Your vault is deleted with it. Keep a recent backup."],
    ["Can I change my passphrase?", "Yes, in Settings under Passphrase. Your notes are re-encrypted. Old backups still need the old passphrase."],
    ["Does importing overwrite my notes?", "No. Import only adds notes that are not already in the vault."],
  ];
  const keys: [string, string][] = [
    ["N", "New note"],
    ["/", "Focus search"],
    ["L", "Lock the vault"],
    ["?", "Open this page"],
    ["Ctrl or Cmd + Enter", "Save the note you are editing"],
    ["Esc", "Close a dialog"],
  ];
  return (
    <Page title="Help" lead="Quick answers and shortcuts." onBack={onBack}>
      <h2 {...stylex.props(styles.h2)}>Keyboard shortcuts</h2>
      <p {...stylex.props(styles.p)}>Shortcuts work in the vault when you are not typing in a field.</p>
      <table {...stylex.props(styles.table)}>
        <tbody>
          {keys.map(([k, v]) => (
            <tr key={k} {...stylex.props(styles.row)}>
              <th scope="row" {...stylex.props(styles.th)}><K>{k}</K></th>
              <td {...stylex.props(styles.td)}>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 {...stylex.props(styles.h2)}>Common questions</h2>
      {faq.map(([q, a]) => (
        <div key={q}>
          <h3 style={{ margin: "14px 0 0", fontSize: 15, fontWeight: 600 }}>{q}</h3>
          <p {...stylex.props(styles.p)}>{a}</p>
        </div>
      ))}
    </Page>
  );
}
