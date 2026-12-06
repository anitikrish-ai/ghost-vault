import type * as React from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback } from "react";
import { Button, Glass, Toast, toast, Meter, SearchField, SegmentedControl, TextArea, TextField, ThemeScope, GlassProvider, useGlassPreferences, Sheet, Menu, AlertDialog, Switch, Slider, Chip, IconSearch } from "@lenso/ui";

declare const claude: { use: (n: string) => Promise<any> };
type Note = { id: string; title: string; body: string; tags: string[]; ts: number; pin: boolean; color?: string };
const enc = new TextEncoder(), dec = new TextDecoder();
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b as ArrayBuffer)).map(x => x.toString(16).padStart(2, "0")).join("");
const b64 = (b: ArrayBuffer | Uint8Array) => { let s = ""; new Uint8Array(b as ArrayBuffer).forEach(c => (s += String.fromCharCode(c))); return btoa(s) };
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rid = () => hex(crypto.getRandomValues(new Uint8Array(6)));

async function derive(p: string) {
  const base = await crypto.subtle.importKey("raw", enc.encode(p), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("ghost-vault-v1"), iterations: 250000 }, base, 384);
  return { id: hex(bits.slice(0, 16)), key: await crypto.subtle.importKey("raw", bits.slice(16), "AES-GCM", false, ["encrypt", "decrypt"]) };
}
const seal = async (k: CryptoKey, o: unknown) => { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, enc.encode(JSON.stringify(o))); return { iv: b64(iv), ct: b64(ct) } };
const unseal = async (k: CryptoKey, d: { iv: string; ct: string }) => JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(d.iv) }, k, unb64(d.ct))));
const panelS: React.CSSProperties = { borderRadius: 26, padding: 18, display: "flex", flexDirection: "column", gap: 12 };
const barS: React.CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "10px 16px", borderRadius: 999 };
const noteS: React.CSSProperties = { padding: 14, borderRadius: 22 };
const score = (v: string) => Math.min(100, Math.min(v.length * 5, 60) + (/[A-Z]/.test(v) ? 10 : 0) + (/\d/.test(v) ? 10 : 0) + (/[^\w]/.test(v) ? 20 : 0));

/* ---------- wallpapers: static vector art (no animation) ---------- */
const svg = (inner: string) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1600 1000' preserveAspectRatio='xMidYMid slice'>${inner}</svg>`);
const lg = (a: string, b: string, id = "g") => `<defs><linearGradient id='${id}' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs><rect width='1600' height='1000' fill='url(#${id})'/>`;
const P = (d: string, f: string, o = 1) => `<path d='${d}' fill='${f}' fill-opacity='${o}'/>`;
const stars = Array.from({ length: 70 }, (_, i) => `<circle cx='${(i * 223) % 1600}' cy='${(i * 137) % 560}' r='${(i % 3) * 0.6 + 0.8}' fill='#fff' fill-opacity='${0.25 + (i % 5) * 0.12}'/>`).join("");
const WALLS: { id: string; label: string; src: string }[] = [
  { id: "sierra", label: "Sierra", src: svg(lg("#1d2b53", "#f2994a") + `<circle cx='1100' cy='520' r='130' fill='#ffd9a0' fill-opacity='.85'/>` + P("M0 640 L260 470 L430 580 L640 400 L900 620 L1120 480 L1380 600 L1600 520 V1000 H0Z", "#5a3a63", .92) + P("M0 760 L220 620 L480 740 L760 590 L1040 760 L1300 640 L1600 740 V1000 H0Z", "#3b2750") + P("M0 880 L300 780 L620 870 L980 760 L1300 860 L1600 800 V1000 H0Z", "#221838")) },
  { id: "sonoma", label: "Sonoma", src: svg(lg("#bcd6ff", "#ffe3cf") + P("M0 640 C300 520 600 700 900 600 S1400 560 1600 640 V1000 H0Z", "#b9a6e6") + P("M0 740 C300 660 700 800 1000 720 S1450 700 1600 740 V1000 H0Z", "#8f7fd0") + P("M0 850 C400 790 800 900 1200 830 S1500 820 1600 850 V1000 H0Z", "#5b4fa8")) },
  { id: "ventura", label: "Ventura", src: svg(lg("#1b1464", "#6d2aa8") + P("M-100 600 C300 350 700 750 1100 500 S1500 200 1700 330 V1000 H-100Z", "#4fb0ff", .55) + P("M-100 700 C300 450 700 900 1100 600 S1500 300 1700 450 V1000 H-100Z", "#ff5e8a", .6) + P("M-100 820 C250 600 650 1000 1050 720 S1500 480 1700 600 V1000 H-100Z", "#ffb36b", .55)) },
  { id: "monterey", label: "Monterey", src: svg(lg("#243b9b", "#a03fc9") + P("M-100 500 C300 700 700 300 1100 560 S1500 760 1700 620 V1000 H-100Z", "#00d4c8", .45) + P("M-100 650 C300 850 700 450 1100 700 S1500 880 1700 760 V1000 H-100Z", "#ff6ea8", .55) + P("M-100 800 C300 950 700 650 1100 850 S1500 960 1700 880 V1000 H-100Z", "#ffa24d", .6)) },
  { id: "tide", label: "Tide", src: svg(lg("#06224f", "#2c8fe6") + P("M0 520 C300 440 600 600 900 520 S1400 460 1600 520 V1000 H0Z", "#1f7fd6", .6) + P("M0 640 C300 570 650 710 950 640 S1400 590 1600 640 V1000 H0Z", "#47a7f0", .55) + P("M0 770 C350 710 700 830 1000 770 S1450 730 1600 770 V1000 H0Z", "#8fd0ff", .5)) },
  { id: "dune", label: "Dune", src: svg(lg("#ffe1b8", "#ff9f7a") + P("M0 700 C300 560 600 760 1000 640 S1450 620 1600 680 V1000 H0Z", "#e07a5f") + P("M0 820 C400 720 800 880 1200 780 S1500 770 1600 800 V1000 H0Z", "#b5523b") + P("M0 920 C400 860 900 960 1300 900 S1500 890 1600 910 V1000 H0Z", "#7a2e2a")) },
  { id: "midnight", label: "Midnight", src: svg(lg("#04050d", "#1d2652") + stars + P("M0 760 C400 680 900 820 1600 700 V1000 H0Z", "#0a0f2c") + P("M0 860 C500 800 1000 900 1600 830 V1000 H0Z", "#060a1e")) },
  { id: "graphite", label: "Graphite", src: svg(lg("#2a2a2f", "#5c5c66") + P("M0 600 C400 480 800 720 1200 560 S1500 520 1600 560 V1000 H0Z", "#fff", .06) + P("M0 760 C400 660 900 860 1300 720 S1500 700 1600 730 V1000 H0Z", "#fff", .08) + P("M0 900 C500 820 1000 960 1600 860 V1000 H0Z", "#000", .25)) },
];
const ACCENTS = ["#007aff", "#34c759", "#ff9500", "#ff2d55", "#af52de", "#5ac8fa", "#ff3b30", "#8e8e93"];
const LABELS = ["", "#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#007aff", "#af52de"];
type Prefs = { theme: "auto" | "light" | "dark"; wall: string; accent: string; dim: number; blur: number; layout: "grid" | "list"; dens: "cozy" | "compact"; ts: number; smooth: boolean; fps: boolean; clip: boolean; priv: boolean; auto: string };
const DEF: Prefs = { theme: "auto", wall: "sierra", accent: "#007aff", dim: 0, blur: 0, layout: "grid", dens: "cozy", ts: 1, smooth: true, fps: false, clip: true, priv: true, auto: "300000" };
const loadPrefs = (): Prefs => { try { return { ...DEF, ...JSON.parse(localStorage.getItem("gv-p") || "{}") } } catch { return DEF } };

const Ic = ({ d, ...p }: { d: string } & React.SVGProps<SVGSVGElement>) => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...p}><path d={d} /></svg>;
const ICON = {
  vault: "M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM12 10v4M9.5 12h5",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  plus: "M12 5v14M5 12h14",
  dots: "M5 12h.01M12 12h.01M19 12h.01",
  lock: "M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM8 11V8a4 4 0 0 1 8 0v3",
  pin: "M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3z",
};

function Fps() {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0, n = 0, t0 = performance.now(), alive = true;
    const loop = (t: number) => { if (!alive) return; n++; if (t - t0 >= 1000) { setV(Math.round((n * 1000) / (t - t0))); n = 0; t0 = t } raf = requestAnimationFrame(loop) };
    raf = requestAnimationFrame(loop); return () => { alive = false; cancelAnimationFrame(raf) };
  }, []);
  return <Chip size="sm" variant="soft" color="success"><Chip.Label><span className="fps">{v || "…"} fps</span></Chip.Label></Chip>;
}
function NumSlider({ value, min, max, step, onChange, label }: { value: number; min: number; max: number; step: number; onChange: (n: number) => void; label: string }) {
  return <Slider value={value} min={min} max={max} step={step} onValueChange={(v: any) => onChange(Array.isArray(v) ? v[0] : v)} aria-label={label}><Slider.Control><Slider.Track><Slider.Fill /></Slider.Track><Slider.Thumb /></Slider.Control></Slider>;
}
function TintSlider() { const { tint, setTint } = useGlassPreferences(); return <NumSlider value={tint} min={0} max={1} step={0.05} onChange={setTint} label="Glass tint" /> }
const Row = ({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) => <div className="setrow"><div><div>{title}</div>{sub && <div className="mu">{sub}</div>}</div>{children}</div>;

export default function App() {
  const [p, setP] = useState<Prefs>(loadPrefs);
  const set = <K extends keyof Prefs>(k: K, v: Prefs[K]) => setP(o => ({ ...o, [k]: v }));
  useEffect(() => { try { localStorage.setItem("gv-p", JSON.stringify(p)) } catch {} }, [p]);
  const [custom, setCustom] = useState<string>(() => { try { return localStorage.getItem("gv-wp") || "" } catch { return "" } });
  const [sysDark, setSysDark] = useState(() => matchMedia("(prefers-color-scheme:dark)").matches);
  const [reduceT, setReduceT] = useState(() => matchMedia("(prefers-reduced-transparency:reduce)").matches);
  useEffect(() => { const m = matchMedia("(prefers-color-scheme:dark)"), h = () => setSysDark(m.matches); m.addEventListener?.("change", h); return () => m.removeEventListener?.("change", h) }, []);
  useEffect(() => { const m = matchMedia("(prefers-reduced-transparency:reduce)"), h = () => setReduceT(m.matches); m.addEventListener?.("change", h); return () => m.removeEventListener?.("change", h) }, []);
  const theme: "light" | "dark" = p.theme === "auto" ? (sysDark ? "dark" : "light") : p.theme;
  const wallSrc = p.wall === "custom" && custom ? custom : (WALLS.find(w => w.id === p.wall) || WALLS[0]).src;

  const [db, setDb] = useState<any>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [pass, setPass] = useState(""); const [reveal, setReveal] = useState(false);
  const [lmsg, setLmsg] = useState(""); const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<Note[]>([]);
  const [mode, setMode] = useState<"sync" | "local" | "fail">("local");
  const [title, setTitle] = useState(""), [body, setBody] = useState(""), [tags, setTags] = useState(""), [label, setLabel] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [q, setQ] = useState(""), [tf, setTf] = useState(""), [sort, setSort] = useState("new");
  const [composeOpen, setComposeOpen] = useState(false), [setOpen, setSetOpen] = useState(false);
  const [delId, setDelId] = useState<string | null>(null), [leaving, setLeaving] = useState<string | null>(null), [wipeOpen, setWipeOpen] = useState(false);
  const [blurred, setBlurred] = useState(false);
  const key = useRef<CryptoKey | null>(null), ref = useRef<any>(null), seen = useRef<Record<string, 1>>({});
  const saveT = useRef<any>(null), itemsRef = useRef<Note[]>([]), idle = useRef<any>(null), searchEl = useRef<HTMLInputElement | null>(null), lastEsc = useRef(0), wpFile = useRef<HTMLInputElement | null>(null);

  const say = useCallback((m: string) => { try { toast(m) } catch {} }, []);
  useEffect(() => { (async () => { try { setDb(await claude.use("db")) } catch { setDb(null) } })() }, []);
  useEffect(() => { if (db === null) setLmsg("Cross-device sync is unavailable here, so this session stays local. Sign in to claude.ai on each device to sync.") }, [db]);

  const flush = useCallback(async () => {
    if (!saveT.current || !ref.current || !key.current) return;
    clearTimeout(saveT.current); saveT.current = null;
    try { const o = await seal(key.current, itemsRef.current); await ref.current.set({ iv: o.iv, ct: o.ct, t: Date.now() }) } catch {}
  }, []);
  const lock = useCallback(async () => {
    await flush(); key.current = null; ref.current = null; seen.current = {}; clearTimeout(idle.current);
    itemsRef.current = []; setUnlocked(false); setItems([]); setTitle(""); setBody(""); setTags(""); setLabel(""); setQ(""); setTf(""); setEditing(null); setReveal(false);
    setComposeOpen(false); setSetOpen(false); setBlurred(false);
  }, [flush]);
  useEffect(() => {
    if (!unlocked || p.auto === "0") return;
    const reset = () => { clearTimeout(idle.current); idle.current = setTimeout(lock, +p.auto) };
    reset(); const ev = ["click", "keydown", "touchstart", "pointerdown"];
    ev.forEach(e => addEventListener(e, reset, { passive: true }));
    return () => { clearTimeout(idle.current); ev.forEach(e => removeEventListener(e, reset)) };
  }, [unlocked, p.auto, lock]);
  useEffect(() => {
    const vis = () => { if (document.hidden && unlocked) { if (p.auto === "60000") lock(); else flush() } };
    const bl = () => setBlurred(true), fo = () => setBlurred(false);
    document.addEventListener("visibilitychange", vis); addEventListener("blur", bl); addEventListener("focus", fo);
    return () => { document.removeEventListener("visibilitychange", vis); removeEventListener("blur", bl); removeEventListener("focus", fo) };
  }, [unlocked, p.auto, lock, flush]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement, typing = /INPUT|TEXTAREA/.test(t.tagName) || t.isContentEditable;
      if (e.key === "Escape" && unlocked) { const n = Date.now(); if (n - lastEsc.current < 600) lock(); lastEsc.current = n }
      if (!unlocked || typing) return;
      if (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) { e.preventDefault(); searchEl.current?.focus() }
      if (e.key.toLowerCase() === "n" && !e.metaKey && !e.ctrlKey) { e.preventDefault(); setEditing(null); setComposeOpen(true) }
    };
    addEventListener("keydown", h); return () => removeEventListener("keydown", h);
  }, [unlocked, lock]);

  async function open() {
    if (pass.length < 8) return setLmsg("Use at least 8 characters (longer is safer).");
    setBusy(true); setLmsg("Unlocking…");
    try {
      const { id, key: k } = await derive(pass); key.current = k; let list: Note[] = []; let m: "sync" | "local" = "local";
      if (db) { try { ref.current = db.doc("vaults/" + id); const s = await ref.current.get(); if (s.exists) list = await unseal(k, s.data()); m = "sync" } catch (e: any) { if (e?.name === "OperationError") throw e; ref.current = null } }
      seen.current = {}; itemsRef.current = list; setItems(list); setMode(m); setPass(""); setLmsg(""); setUnlocked(true);
    } catch { setLmsg("Could not unlock. Check your phrase."); key.current = null }
    setBusy(false);
  }
  function persist(upd: Note[] | ((p: Note[]) => Note[])) {
    const next = typeof upd === "function" ? upd(itemsRef.current) : upd;
    itemsRef.current = next; setItems(next); if (!ref.current || !key.current) return;
    clearTimeout(saveT.current); const k = key.current, r = ref.current;
    saveT.current = setTimeout(async () => { saveT.current = null; try { const o = await seal(k, itemsRef.current); await r.set({ iv: o.iv, ct: o.ct, t: Date.now() }); setMode("sync") } catch { setMode("fail") } }, 400);
  }
  const randStr = (n: number) => { const w = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_"; return Array.from(crypto.getRandomValues(new Uint32Array(n)), x => w[x % w.length]).join("") };
  function gen() { const parts = [0, 1, 2, 3, 4].map(() => randStr(5).replace(/[^a-zA-Z0-9]/g, "x")); setPass(parts.join("-")); setReveal(true); setLmsg("Write this phrase down. It cannot be recovered.") }
  function save() {
    const b = body.trim(); if (!b) return say("Nothing to save");
    const tg = tags.split(",").map(s => s.trim().replace(/^#/, "")).filter(Boolean);
    if (editing) { persist(l => l.map(n => n.id === editing ? { ...n, title: title.trim(), body: b, tags: tg, color: label, ts: Date.now() } : n)); setEditing(null) }
    else persist(l => [...l, { id: rid(), title: title.trim(), body: b, tags: tg, color: label, ts: Date.now(), pin: false }]);
    setTitle(""); setBody(""); setTags(""); setLabel(""); setComposeOpen(false); say("Saved");
  }
  function startEdit(n: Note) { setEditing(n.id); setTitle(n.title); setBody(n.body); setTags(n.tags.join(", ")); setLabel(n.color || ""); setComposeOpen(true) }
  function doDelete() { const id = delId; if (!id) return; setDelId(null); setLeaving(id); setTimeout(() => { persist(l => l.filter(n => n.id !== id)); setLeaving(null); say("Deleted") }, 260) }
  async function exportIt() { try { const dl = await claude.use("downloads"); if (!dl || !key.current) return say("Download unavailable"); await dl.save({ filename: "ghost-vault-backup.json", data: JSON.stringify(await seal(key.current, items)) }) } catch { say("Export cancelled") } }
  async function importIt(f?: File) { if (!f || !key.current) return; try { const inc: Note[] = await unseal(key.current, JSON.parse(await f.text())); persist(l => { const ids = new Set(l.map(i => i.id)); return [...l, ...inc.filter(i => !ids.has(i.id))] }); say("Imported " + inc.length) } catch { say("Wrong phrase or bad file") } }
  async function wipe() { setWipeOpen(false); try { if (ref.current) await ref.current.delete() } catch {} await lock(); say("Vault erased") }
  function copy(n: Note) { navigator.clipboard.writeText(n.body).then(() => { say(p.clip ? "Copied · clears in 30 s" : "Copied"); if (p.clip) setTimeout(() => navigator.clipboard.writeText("").catch(() => {}), 30000) }, () => say("Copy blocked")) }
  async function uploadWall(f?: File) {
    if (!f) return;
    try {
      const bmp = await createImageBitmap(f), s = Math.min(1, 1920 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
      c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
      const url = c.toDataURL("image/jpeg", 0.82); setCustom(url); set("wall", "custom");
      try { localStorage.setItem("gv-wp", url) } catch { say("Too large to remember; kept for this session") }
    } catch { say("Couldn’t read that image") }
  }

  const allTags = useMemo(() => Array.from(new Set(items.flatMap(n => n.tags))).sort(), [items]);
  const view = useMemo(() => items.filter(n => (!tf || n.tags.includes(tf)) && (!q || (n.title + " " + n.body + " " + n.tags.join(" ")).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => Number(b.pin) - Number(a.pin) || (sort === "old" ? a.ts - b.ts : sort === "az" ? (a.title || a.body).localeCompare(b.title || b.body) : b.ts - a.ts)), [items, q, tf, sort]);
  let k = 0;
  useLayoutEffect(() => { view.forEach(n => { seen.current[n.id] = 1 }) });
  const sc = score(pass);
  const wd = Math.min(0.85, p.dim + (theme === "dark" ? 0.28 : 0));
  const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);
  const rootStyle = { ["--ac" as any]: p.accent, ["--ts" as any]: p.ts, ["--wd" as any]: wd, ["--pad" as any]: p.dens === "compact" ? "12px" : "16px" } as React.CSSProperties;

  return (
    <GlassProvider><ThemeScope theme={theme} glassRefraction={p.smooth || reduceT ? "off" : "on"}>
      <div className={"root " + theme + (p.priv && blurred && unlocked ? " priv" : "")} style={rootStyle} data-lenso-backdrop>
        <div className="wall" style={{ backgroundImage: `url("${wallSrc}")`, filter: p.blur ? `blur(${p.blur}px)` : undefined }} />
        {unlocked && <div className="edge" />}
        <div className="wrap">
          {!unlocked ? (
            <div className="enter lock">
              <div className="big"><span className="ghost">👻</span> Ghost Vault</div>
              <p className="mu" style={{ color: "#fff", textShadow: "0 1px 6px rgba(0,0,0,.5)" }}>No account, no name. Your secret phrase is the only key, and everything is encrypted on your device first.</p>
              <Glass style={panelS}>
                <TextField fullWidth><TextField.Input type={reveal ? "text" : "password"} glass placeholder="Secret phrase (long & unique)" autoComplete="off" value={pass} onChange={e => setPass(e.target.value)} onKeyDown={e => e.key === "Enter" && open()} /></TextField>
                <Meter value={sc} min={0} max={100} aria-label="Phrase strength"><Meter.Track><Meter.Fill /></Meter.Track></Meter>
                <div className="row"><div className="sp"><Button variant="prominent" tint={p.accent} fullWidth isLoading={busy} onClick={open}>Open / create vault</Button></div><Button variant="bordered" onClick={gen}>Generate</Button></div>
                <div className="mu">Same phrase on another device opens the same vault. Lose it and nobody can recover your data.</div>
                {lmsg && <div className="mu">{lmsg}</div>}
              </Glass>
            </div>
          ) : (
            <div className="enter">
              <div className="nav"><Glass style={barS}>
                <h1 className="title">Vault <Chip size="sm" variant="soft" color={mode === "sync" ? "success" : "warning"}><Chip.Label>{mode === "sync" ? "Synced" : mode === "fail" ? "Sync failed" : "Local only"}</Chip.Label></Chip>{p.fps && <Fps />}</h1>
                <div className="row" style={{ gap: 2, flexWrap: "nowrap" }}>
                  <Menu>
                    <Menu.Trigger render={<Button isIconOnly variant="borderless" aria-label="More" icon={<Ic d={ICON.dots} />} />} />
                    <Menu.Content>
                      <Menu.Action onClick={exportIt}>Export backup</Menu.Action>
                      <Menu.Action onClick={() => document.getElementById("imp")?.click()}>Import backup</Menu.Action>
                      <Menu.Action onClick={() => setWipeOpen(true)}>Erase vault…</Menu.Action>
                    </Menu.Content>
                  </Menu>
                  <Button isIconOnly variant="borderless" aria-label="Lock now" icon={<Ic d={ICON.lock} />} onClick={lock} />
                </div>
              </Glass></div>
              <input id="imp" type="file" accept=".json,application/json" hidden onChange={e => { importIt(e.target.files?.[0]); e.target.value = "" }} />
              <div className="big">Notes</div>
              <div className="row" style={{ marginTop: 6 }}>
                <div className="sp"><SearchField fullWidth><SearchField.Group><SearchField.SearchIcon /><SearchField.Input ref={searchEl as any} placeholder="Search" value={q} onValueChange={(v: string) => setQ(v)} /><SearchField.ClearButton /></SearchField.Group></SearchField></div>
                <SegmentedControl aria-label="Sort" value={sort} onValueChange={(v: string | null) => v && setSort(v)} items={[{ value: "new", label: "Newest" }, { value: "old", label: "Oldest" }, { value: "az", label: "A–Z" }]} />
              </div>
              {allTags.length > 0 && <div className="row" style={{ marginTop: 10 }}>{allTags.map(t => <Button key={t} size="sm" variant={tf === t ? "prominent" : "bordered"} tint={tf === t ? p.accent : undefined} onClick={() => setTf(tf === t ? "" : t)}>#{t}</Button>)}</div>}
              {!view.length ? (
                <div className="empty enter">
                  <Ic d={ICON.vault} strokeWidth={1.3} style={{ width: 72, height: 72 }} />
                  <h2>{items.length ? "No Results" : "No Notes Yet"}</h2>
                  <div className="mu">{items.length ? "Try a different search or tag." : "Everything you add is encrypted on this device before it’s saved."}</div>
                  {!items.length && <Button variant="prominent" tint={p.accent} onClick={() => { setEditing(null); setComposeOpen(true) }}>Add First Note</Button>}
                </div>
              ) : (
                <div className={"grid" + (p.layout === "list" ? " list" : "")}>
                  {view.map(n => {
                    const fresh = !seen.current[n.id];
                    return (
                      <div key={n.id} className={"card" + (leaving === n.id ? " out" : "")} style={fresh ? ({ ["--i" as any]: k++ }) : { animation: "none" }}>
                        <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap", alignItems: "flex-start" }}>
                          <h3>{n.color && <span className="dot" style={{ background: n.color, marginRight: 8 }} />}{n.pin ? "📌 " : ""}{n.title || "Untitled"}</h3>
                          <Menu>
                            <Menu.Trigger render={<Button isIconOnly size="sm" variant="borderless" aria-label="Note actions" icon={<Ic d={ICON.dots} />} />} />
                            <Menu.Content>
                              <Menu.Action onClick={() => copy(n)}>Copy</Menu.Action>
                              <Menu.Action onClick={() => persist(l => l.map(i => i.id === n.id ? { ...i, pin: !i.pin } : i))}>{n.pin ? "Unpin" : "Pin"}</Menu.Action>
                              <Menu.Action onClick={() => startEdit(n)}>Edit</Menu.Action>
                              <Menu.Action onClick={() => setDelId(n.id)}>Delete…</Menu.Action>
                            </Menu.Content>
                          </Menu>
                        </div>
                        <pre>{n.body}</pre>
                        <div className="chips">{n.tags.map(t => <Chip key={t} size="sm" variant="soft"><Chip.Label>#{t}</Chip.Label></Chip>)}<span className="mu">{new Date(n.ts).toLocaleDateString()} · {words(n.body)} words</span></div>
                      </div>
                    );
                  })}
                </div>
              )}
              <p className="mu" style={{ textAlign: "center", marginTop: 26, color: "#fff", textShadow: "0 1px 4px rgba(0,0,0,.5)" }}>End-to-end encrypted · AES-256-GCM</p>

              <div className="tabs">
                <Glass style={{ borderRadius: 999, padding: 5, display: "flex", gap: 2 }}>
                  <button className="tb" aria-current="page" onClick={() => scrollTo({ top: 0, behavior: "smooth" })}><Ic d={ICON.vault} />Vault</button>
                  <button className="tb" onClick={() => setSetOpen(true)}><Ic d={ICON.gear} />Settings</button>
                </Glass>
                <Glass style={{ borderRadius: 999, padding: 5 }}><Button isIconOnly size="lg" variant="prominent" tint={p.accent} aria-label="New note" icon={<Ic d={ICON.plus} strokeWidth={2.2} />} onClick={() => { setEditing(null); setComposeOpen(true) }} /></Glass>
              </div>

              <Sheet open={composeOpen} onOpenChange={(o: boolean) => { setComposeOpen(o); if (!o) { setEditing(null) } }}>
                <Sheet.Backdrop />
                <Sheet.Content>
                  <Sheet.Handle />
                  <Sheet.Header><Sheet.Title>{editing ? "Edit Note" : "New Note"}</Sheet.Title><Sheet.Description>Encrypted on this device before it is saved.</Sheet.Description></Sheet.Header>
                  <Sheet.Body><div className="col">
                    <TextField fullWidth><TextField.Input placeholder="Title" value={title} onChange={e => setTitle(e.target.value)} /></TextField>
                    <TextArea fullWidth rows={6} placeholder="Write or paste anything…" value={body} onChange={e => setBody(e.target.value)} />
                    <TextField fullWidth><TextField.Input placeholder="Tags, comma separated" value={tags} onChange={e => setTags(e.target.value)} /></TextField>
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <div className="cdots" role="group" aria-label="Color label">{LABELS.map(c => <button key={c || "none"} className="cd" aria-label={c || "No label"} aria-pressed={label === c} onClick={() => setLabel(c)} style={{ background: c || "transparent", boxShadow: c ? undefined : "inset 0 0 0 2px var(--cardb)" }} />)}</div>
                      <Button size="sm" variant="bordered" onClick={() => setBody(b => (b ? b + "\n" : "") + randStr(20))}>Insert password</Button>
                    </div>
                  </div></Sheet.Body>
                  <Sheet.Footer><Button variant="prominent" tint={p.accent} fullWidth onClick={save}>{editing ? "Update" : "Save"}</Button></Sheet.Footer>
                </Sheet.Content>
              </Sheet>

              <Sheet open={setOpen} onOpenChange={setSetOpen}>
                <Sheet.Backdrop />
                <Sheet.Content>
                  <Sheet.Handle />
                  <Sheet.Header><Sheet.Title>Settings</Sheet.Title></Sheet.Header>
                  <Sheet.Body><div className="col" style={{ gap: 4 }}>
                    <div className="sec">Appearance</div>
                    <SegmentedControl aria-label="Theme" value={p.theme} onValueChange={(v: string | null) => v && set("theme", v as Prefs["theme"])} items={[{ value: "auto", label: "Auto" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
                    <div className="acc" role="group" aria-label="Accent color" style={{ marginTop: 10 }}>{ACCENTS.map(a => <button key={a} className="ac" aria-label={"Accent " + a} aria-pressed={p.accent === a} onClick={() => set("accent", a)} style={{ background: a }} />)}</div>

                    <div className="sec">Wallpaper</div>
                    <div className="swatches">
                      {WALLS.map(w => <button key={w.id} className="sw" aria-pressed={p.wall === w.id} onClick={() => set("wall", w.id)} style={{ backgroundImage: `url("${w.src}")` }}>{w.label}</button>)}
                      {custom && <button className="sw" aria-pressed={p.wall === "custom"} onClick={() => set("wall", "custom")} style={{ backgroundImage: `url("${custom}")` }}>Yours</button>}
                      <button className="sw" onClick={() => wpFile.current?.click()} style={{ background: "var(--fill)", color: "var(--fg)", textShadow: "none", justifyContent: "center", alignItems: "center" }}>＋ Upload</button>
                    </div>
                    <input ref={wpFile} type="file" accept="image/*" hidden onChange={e => { uploadWall(e.target.files?.[0]); e.target.value = "" }} />
                    <div className="grp" style={{ marginTop: 8 }}>
                      <div className="setrow"><div style={{ flex: "0 0 70px" }}>Dim</div><div style={{ flex: 1 }}><NumSlider value={p.dim} min={0} max={0.7} step={0.05} onChange={v => set("dim", v)} label="Wallpaper dim" /></div></div>
                      <div className="setrow"><div style={{ flex: "0 0 70px" }}>Blur</div><div style={{ flex: 1 }}><NumSlider value={p.blur} min={0} max={30} step={1} onChange={v => set("blur", v)} label="Wallpaper blur" /></div></div>
                    </div>

                    <div className="sec">Layout</div>
                    <div className="grp">
                      <div className="setrow"><div>Notes view</div><SegmentedControl aria-label="Layout" value={p.layout} onValueChange={(v: string | null) => v && set("layout", v as Prefs["layout"])} items={[{ value: "grid", label: "Grid" }, { value: "list", label: "List" }]} /></div>
                      <div className="setrow"><div>Density</div><SegmentedControl aria-label="Density" value={p.dens} onValueChange={(v: string | null) => v && set("dens", v as Prefs["dens"])} items={[{ value: "cozy", label: "Cozy" }, { value: "compact", label: "Compact" }]} /></div>
                      <div className="setrow"><div style={{ flex: "0 0 90px" }}>Text size</div><div style={{ flex: 1 }}><NumSlider value={p.ts} min={0.85} max={1.35} step={0.05} onChange={v => set("ts", v)} label="Text size" /></div></div>
                    </div>

                    <div className="sec">Performance</div>
                    <div className="grp">
                      <Row title="Smooth mode" sub="Flat glass for max frame rate on 120/144 Hz+ screens."><Switch checked={p.smooth} onCheckedChange={(v: boolean) => set("smooth", v)} aria-label="Smooth mode" /></Row>
                      <Row title="Show live FPS" sub="Your screen’s real frame rate."><Switch checked={p.fps} onCheckedChange={(v: boolean) => set("fps", v)} aria-label="Show FPS" /></Row>
                      <div className="setrow"><div style={{ flex: "0 0 90px" }}>Glass tint</div><div style={{ flex: 1 }}><TintSlider /></div></div>
                    </div>

                    <div className="sec">Privacy</div>
                    <div className="grp">
                      <Row title="Clear clipboard after copy" sub="Wipes it 30 seconds later."><Switch checked={p.clip} onCheckedChange={(v: boolean) => set("clip", v)} aria-label="Clear clipboard" /></Row>
                      <Row title="Hide notes when window loses focus" sub="Blurs content in app switchers and screen shares."><Switch checked={p.priv} onCheckedChange={(v: boolean) => set("priv", v)} aria-label="Privacy blur" /></Row>
                      <div className="setrow"><div>Auto-lock</div><SegmentedControl aria-label="Auto-lock" value={p.auto} onValueChange={(v: string | null) => v && set("auto", v)} items={[{ value: "0", label: "Never" }, { value: "60000", label: "1m" }, { value: "300000", label: "5m" }, { value: "900000", label: "15m" }]} /></div>
                    </div>
                    <div className="mu" style={{ padding: "10px 6px" }}>Shortcuts: N new note · / search · Esc twice = instant lock</div>
                  </div></Sheet.Body>
                  <Sheet.Footer><Sheet.Close render={<Button variant="prominent" tint={p.accent} fullWidth>Done</Button>} /></Sheet.Footer>
                </Sheet.Content>
              </Sheet>

              <AlertDialog open={!!delId} onOpenChange={(o: boolean) => { if (!o) setDelId(null) }}>
                <AlertDialog.Backdrop /><AlertDialog.Content>
                  <AlertDialog.Header><AlertDialog.Title>Delete this note?</AlertDialog.Title><AlertDialog.Description>This can’t be undone.</AlertDialog.Description></AlertDialog.Header>
                  <AlertDialog.Footer><AlertDialog.Close>Cancel</AlertDialog.Close><AlertDialog.Action variant="destructive" onClick={doDelete}>Delete</AlertDialog.Action></AlertDialog.Footer>
                </AlertDialog.Content>
              </AlertDialog>
              <AlertDialog open={wipeOpen} onOpenChange={setWipeOpen}>
                <AlertDialog.Backdrop /><AlertDialog.Content>
                  <AlertDialog.Header><AlertDialog.Title>Erase the whole vault?</AlertDialog.Title><AlertDialog.Description>Every note is deleted from all devices. This can’t be undone.</AlertDialog.Description></AlertDialog.Header>
                  <AlertDialog.Footer><AlertDialog.Close>Cancel</AlertDialog.Close><AlertDialog.Action variant="destructive" onClick={wipe}>Erase</AlertDialog.Action></AlertDialog.Footer>
                </AlertDialog.Content>
              </AlertDialog>
            </div>
          )}
        </div>
        <Toast.Region side="top" align="center" />
      </div>
    </ThemeScope></GlassProvider>
  );
}
