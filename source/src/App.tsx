import { useEffect, useMemo, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { Menu, ThemeScope, Toast, Tooltip } from "@lenso/ui";
import { Button } from "./components/ui";
import { createVaultStore } from "./storage/vault-store";
import { useVaultSession } from "./hooks/useVaultSession";
import { useAutoLock } from "./hooks/useAutoLock";
import { usePreferences, useResolvedTheme } from "./hooks/usePreferences";
import { useHashRoute } from "./hooks/useHashRoute";
import { Shell } from "./components/Shell";
import { UnlockView } from "./components/UnlockView";
import { VaultView } from "./components/VaultView";
import { LegalPage } from "./components/LegalPage";
import { HelpPage, SecurityPage } from "./components/InfoPages";
import { canUseShortcut } from "./lib/shortcuts";
import { DownloadIcon, LockIcon, MoonIcon, MoreIcon, SettingsIcon, SunIcon, UploadIcon } from "./components/icons";
import { toaster, notify } from "./lib/toaster";
import { backupFilename, downloadTextFile } from "./lib/download";
import { copy } from "./copy";

const styles = stylex.create({
  status: {
    display: { default: "inline-flex", "@media (max-width: 640px)": "none" },
    alignItems: "center",
    gap: 6,
    fontSize: 13,
    color: "var(--lenso-label-secondary)",
    marginInlineEnd: 4,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "var(--lenso-status-success-indicator)" },
  dotWarn: { backgroundColor: "var(--lenso-status-warning-indicator)" },
  dotErr: { backgroundColor: "var(--lenso-status-error-indicator)" },
  lockLabel: { display: { default: "inline", "@media (max-width: 380px)": "none" } },
});

export default function App() {
  const store = useMemo(() => createVaultStore(), []);
  const session = useVaultSession(store);
  const { prefs, update, reset } = usePreferences();
  const checkVaults = session.hasVaults;
  const theme = useResolvedTheme(prefs.theme);
  const [route, go] = useHashRoute();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hasVaults, setHasVaults] = useState<boolean | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (session.status !== "locked") {
      setHasVaults(null); // never reuse an answer from before this session
      return;
    }
    let current = true;
    void checkVaults().then((value) => current && setHasVaults(value));
    return () => {
      current = false;
    };
  }, [session.status, checkVaults]);

  const locked = session.status === "locked";
  useAutoLock({
    enabled: !locked,
    idleMs: prefs.autoLock,
    lockOnHide: prefs.lockOnHide,
    onLock: (reason) => {
      setSettingsOpen(false);
      session.lock(reason);
    },
  });

  const lockNow = () => {
    setSettingsOpen(false);
    session.lock("manual");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!canUseShortcut(e)) return;
      if (e.key === "?") go("help");
      else if ((e.key === "l" || e.key === "L") && !locked) {
        setSettingsOpen(false);
        session.lock("manual");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const saveLabel = session.persistent ? copy.saveStates[session.saveState] : "Temporary session";
  const dotClass = !session.persistent || session.saveState === "saving" ? styles.dotWarn : session.saveState === "error" ? styles.dotErr : null;

  const actions = locked ? (
    <ThemeToggle theme={theme} onToggle={() => update({ theme: theme === "dark" ? "light" : "dark" })} />
  ) : (
    <>
      <span {...stylex.props(styles.status)} role="status">
        <span {...stylex.props(styles.dot, dotClass)} />
        {saveLabel}
      </span>
      <ThemeToggle theme={theme} onToggle={() => update({ theme: theme === "dark" ? "light" : "dark" })} />
      <Menu>
        <Menu.Trigger render={<Button variant="borderless" isIconOnly aria-label="More actions" />}>
          <MoreIcon />
        </Menu.Trigger>
        <Menu.Content>
          <Menu.Item onClick={() => setSettingsOpen(true)}>
            <SettingsIcon /> <Menu.Item.Label>Settings</Menu.Item.Label>
          </Menu.Item>
          <Menu.Item
            onClick={async () => {
              try {
                downloadTextFile(backupFilename(), await session.exportBackup());
                notify("Backup exported", "success", "Keep the file safe. It opens only with this passphrase.");
              } catch {
                notify("Export failed", "danger");
              }
            }}
          >
            <DownloadIcon /> <Menu.Item.Label>Export backup</Menu.Item.Label>
          </Menu.Item>
          <Menu.Item onClick={() => setSettingsOpen(true)}>
            <UploadIcon /> <Menu.Item.Label>Import backup</Menu.Item.Label>
          </Menu.Item>
        </Menu.Content>
      </Menu>
      <Button variant="prominent" icon={<LockIcon />} onClick={lockNow}>
        <span {...stylex.props(styles.lockLabel)}>Lock</span>
      </Button>
    </>
  );

  return (
    <ThemeScope theme={theme} glassRefraction="off">
      <Shell actions={actions} onNavigate={go}>
        {route === "security" ? (
          <SecurityPage onBack={() => go("home")} />
        ) : route === "help" ? (
          <HelpPage onBack={() => go("home")} />
        ) : route !== "home" ? (
          <LegalPage kind={route} onBack={() => go("home")} />
        ) : locked ? (
          <UnlockView
            persistent={session.persistent}
            hasVaults={hasVaults}
            lockReason={session.lockReason}
            onUnlock={session.unlock}
            onCreate={session.create}
          />
        ) : (
          <VaultView
            session={session}
            prefs={prefs}
            onPrefs={update}
            settingsOpen={settingsOpen}
            setSettingsOpen={setSettingsOpen}
            importRequest={0}
            onEraseVault={async () => {
              await session.eraseVault();
              notify("Vault erased");
            }}
            onEraseAll={async () => {
              await session.eraseEverything();
              reset();
              notify("All Ghost Vault data erased");
            }}
          />
        )}
      </Shell>
      <Toast.Region toaster={toaster} side="top" align="center">
        {() => (
          <Toast>
            <Toast.Content>
              <Toast.Title />
              <Toast.Description />
            </Toast.Content>
            <Toast.Close aria-label="Dismiss notification" />
          </Toast>
        )}
      </Toast.Region>
    </ThemeScope>
  );
}

function ThemeToggle({ theme, onToggle }: { theme: "light" | "dark"; onToggle: () => void }) {
  const label = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  return (
    <Tooltip>
      <Tooltip.Trigger render={<Button variant="borderless" isIconOnly aria-label={label} onClick={onToggle} />}>
        {theme === "dark" ? <SunIcon /> : <MoonIcon />}
      </Tooltip.Trigger>
      <Tooltip.Content>{label}</Tooltip.Content>
    </Tooltip>
  );
}
