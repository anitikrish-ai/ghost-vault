import type { ReactNode } from "react";
import * as stylex from "@stylexjs/stylex";
import { tokens } from "@lenso/tokens/tokens.stylex.const";
import { Glass, Link } from "@lenso/ui";
import { BrandMark } from "./BrandMark";
import { copy } from "../copy";
import type { Route } from "../hooks/useHashRoute";

const styles = stylex.create({
  page: {
    position: "relative",
    minHeight: "100dvh",
    display: "flex",
    flexDirection: "column",
    color: tokens.labelPrimary,
  },
  content: { position: "relative", zIndex: 1, flex: 1, display: "flex", flexDirection: "column", minHeight: "100dvh" },
  headerWrap: {
    position: "sticky",
    top: 0,
    zIndex: 10,
    boxSizing: "border-box",
    width: "100%",
    maxWidth: 1080,
    marginInline: "auto",
    paddingTop: "calc(10px + env(safe-area-inset-top, 0px))",
    paddingInline: { default: 24, "@media (max-width: 640px)": 12 },
    pointerEvents: "none",
  },
  header: {
    pointerEvents: "auto",
    boxSizing: "border-box",
    minHeight: 56,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderRadius: 28,
    paddingInline: { default: 20, "@media (max-width: 640px)": 14 },
    paddingBlock: 6,
  },
  brand: {
    display: "inline-flex",
    alignItems: "center",
    gap: 10,
    fontSize: 17,
    letterSpacing: "-0.01em",
    color: tokens.labelPrimary,
    textDecoration: "none",
    background: "none",
    border: "none",
    padding: 0,
    cursor: "pointer",
    font: "inherit",
    fontWeight: 650,
  },
  brandMark: { color: tokens.tintText, display: "inline-flex" },
  actions: { display: "flex", alignItems: "center", gap: 8, minWidth: 0 },
  main: {
    flex: 1,
    boxSizing: "border-box",
    width: "100%",
    maxWidth: 1080,
    marginInline: "auto",
    paddingInline: { default: 24, "@media (max-width: 640px)": 16 },
    paddingBlock: { default: 32, "@media (max-width: 640px)": 20 },
  },
  footer: {
    boxSizing: "border-box",
    width: "100%",
    maxWidth: 1080,
    marginInline: "auto",
    paddingInline: { default: 24, "@media (max-width: 640px)": 16 },
    paddingBlock: 20,
    paddingBottom: "calc(20px + env(safe-area-inset-bottom, 0px))",
    display: "flex",
    flexWrap: "wrap",
    gap: "8px 20px",
    alignItems: "center",
    justifyContent: "space-between",
    fontSize: 13,
    color: tokens.labelSecondary,
  },
  footerLinks: { display: "flex", gap: 16, flexWrap: "wrap" },
});

interface ShellProps {
  children: ReactNode;
  actions?: ReactNode;
  onNavigate: (route: Route) => void;
}

export function Shell({ children, actions, onNavigate }: ShellProps) {
  return (
    <div {...stylex.props(styles.page)}>
      <div className="gv-ambient" data-lenso-backdrop="" aria-hidden="true" />
      <div {...stylex.props(styles.content)}>
      <div {...stylex.props(styles.headerWrap)}>
        <Glass render={<header />} xstyle={styles.header}>
          <button type="button" {...stylex.props(styles.brand)} onClick={() => onNavigate("home")}>
            <span {...stylex.props(styles.brandMark)}>
              <BrandMark />
            </span>
            {copy.appName}
          </button>
          <div {...stylex.props(styles.actions)}>{actions}</div>
        </Glass>
      </div>
      <main id="main" {...stylex.props(styles.main)}>
        {children}
      </main>
      <footer {...stylex.props(styles.footer)}>
        <span>Your notes never leave this browser.</span>
        <nav aria-label="Legal" {...stylex.props(styles.footerLinks)}>
          <Link href="#security">Security</Link>
          <Link href="#help">Help</Link>
          <Link href="#privacy">Privacy</Link>
          <Link href="#terms">Terms</Link>
        </nav>
      </footer>
      </div>
    </div>
  );
}
