import type * as React from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback } from "react";
import { Button, Glass, Toast, toast, Meter, SearchField, SegmentedControl, TextArea, TextField, ThemeScope, GlassProvider } from "@lenso/ui";

declare const claude: { use: (n: string) => Promise<any> };
type Note = { id: string; title: string; body: string; tags: string[]; ts: number; pin: boolean };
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

export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">(() => (matchMedia("(prefers-color-scheme:light)").matches ? "light" : "dark"));
  const [db, setDb] = useState<any>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [pass, setPass] = useState(""); const [reveal, setReveal] = useState(false);
  const [lmsg, setLmsg] = useState(""); const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<Note[]>([]);
  const [mode, setMode] = useState<"sync" | "local" | "fail">("local");
  const [title, setTitle] = useState(""), [body, setBody] = useState(""), [tags, setTags] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [q, setQ] = useState(""), [tf, setTf] = useState(""), [sort, setSort] = useState("new");
  const [auto, setAuto] = useState("300000");
  const [confirm, setConfirm] = useState<string | null>(null), [leaving, setLeaving] = useState<string | null>(null);
  const [wipeC, setWipeC] = useState(false);
  const key = useRef<CryptoKey | null>(null), ref = useRef<any>(null), seen = useRef<Record<string, 1>>({});
  const saveT = useRef<any>(null), itemsRef = useRef<Note[]>([]), idle = useRef<any>(null), bodyEl = useRef<HTMLElement | null>(null);

  const say = useCallback((m: string) => { try { toast(m) } catch {} }, []);
  useEffect(() => { (async () => { try { setDb(await claude.use("db")) } catch { setDb(null) } })() }, []);
  useEffect(() => { if (db === null) setLmsg("Cross-device sync is unavailable here, so this session stays local. Sign in to claude.ai on each device to sync.") }, [db]);

  const flush = useCallback(async () => {
    if (!saveT.current || !ref.current || !key.current) return;
    clearTimeout(saveT.current); saveT.current = null;
    try { const o = await seal(key.current, itemsRef.current); await ref.current.set({ iv: o.iv, ct: o.ct, t: Date.now() }) } catch {}
  }, []);
  const lock = useCallback(async () => {
    await flush();
    key.current = null; ref.current = null; seen.current = {}; clearTimeout(idle.current);
    itemsRef.current = []; setUnlocked(false); setItems([]); setTitle(""); setBody(""); setTags(""); setQ(""); setTf(""); setEditing(null); setReveal(false);
  }, [flush]);
  useEffect(() => {
    if (!unlocked || auto === "0") return;
    const reset = () => { clearTimeout(idle.current); idle.current = setTimeout(lock, +auto) };
    reset(); const ev = ["click", "keydown", "touchstart", "mousemove"];
    ev.forEach(e => addEventListener(e, reset, { passive: true }));
    return () => { clearTimeout(idle.current); ev.forEach(e => removeEventListener(e, reset)) };
  }, [unlocked, auto, lock]);
  useEffect(() => { const h = () => { if (document.hidden && unlocked) { if (auto === "60000") lock(); else flush() } }; document.addEventListener("visibilitychange", h); return () => document.removeEventListener("visibilitychange", h) }, [unlocked, auto, lock, flush]);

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
  function gen() {
    const w = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; const p: string[] = [];
    for (let i = 0; i < 5; i++) { const r = crypto.getRandomValues(new Uint32Array(5)); p.push(Array.from(r, x => w[x % w.length]).join("")) }
    setPass(p.join("-")); setReveal(true); setLmsg("Write this phrase down. It cannot be recovered.");
  }
  function save() {
    const b = body.trim(); if (!b) return say("Nothing to save");
    const tg = tags.split(",").map(s => s.trim().replace(/^#/, "")).filter(Boolean);
    if (editing) { persist(p => p.map(n => n.id === editing ? { ...n, title: title.trim(), body: b, tags: tg, ts: Date.now() } : n)); setEditing(null) }
    else persist(p => [...p, { id: rid(), title: title.trim(), body: b, tags: tg, ts: Date.now(), pin: false }]);
    setTitle(""); setBody(""); setTags(""); say("Saved");
  }
  function del(id: string) {
    if (confirm !== id) { setConfirm(id); setTimeout(() => setConfirm(c => (c === id ? null : c)), 2500); return }
    setLeaving(id); setTimeout(() => { persist(p => p.filter(n => n.id !== id)); setLeaving(null); setConfirm(null) }, 300);
  }
  async function exportIt() { try { const dl = await claude.use("downloads"); if (!dl || !key.current) return say("Download unavailable"); await dl.save({ filename: "ghost-vault-backup.json", data: JSON.stringify(await seal(key.current, items)) }) } catch { say("Export cancelled") } }
  async function importIt(f?: File) { if (!f || !key.current) return; try { const inc: Note[] = await unseal(key.current, JSON.parse(await f.text())); persist(p => { const ids = new Set(p.map(i => i.id)); return [...p, ...inc.filter(i => !ids.has(i.id))] }); say("Imported " + inc.length) } catch { say("Wrong phrase or bad file") } }
  async function wipe() { if (!wipeC) { setWipeC(true); setTimeout(() => setWipeC(false), 3000); return } setWipeC(false); try { if (ref.current) await ref.current.delete() } catch {} lock(); say("Vault erased") }

  const allTags = useMemo(() => Array.from(new Set(items.flatMap(n => n.tags))).sort(), [items]);
  const view = useMemo(() => items.filter(n => (!tf || n.tags.includes(tf)) && (!q || (n.title + " " + n.body + " " + n.tags.join(" ")).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => Number(b.pin) - Number(a.pin) || (sort === "old" ? a.ts - b.ts : sort === "az" ? (a.title || a.body).localeCompare(b.title || b.body) : b.ts - a.ts)), [items, q, tf, sort]);
  let k = 0;
  useLayoutEffect(() => { view.forEach(n => { seen.current[n.id] = 1 }) });
  const sc = score(pass);

  return (
    <GlassProvider><ThemeScope theme={theme}>
      <div className={"root " + theme} data-lenso-backdrop>
        <div className="aur"><i /><i /><i /></div>
        <div className="wrap">
          {!unlocked ? (
            <div className="view enter lock">
              <h1 className="title"><span className="ghost">👻</span> Ghost Vault</h1>
              <p className="mu">No account, no name. Your secret phrase is the only key, and everything is encrypted on your device first.</p>
              <Glass style={panelS}>
                <TextField fullWidth><TextField.Input type={reveal ? "text" : "password"} glass elastic placeholder="Secret phrase (long & unique)" autoComplete="off" value={pass} onChange={e => setPass(e.target.value)} onKeyDown={e => e.key === "Enter" && open()} /></TextField>
                <Meter value={sc} min={0} max={100} aria-label="Phrase strength"><Meter.Track><Meter.Fill /></Meter.Track></Meter>
                <div className="row"><div className="sp"><Button variant="prominent" fullWidth isLoading={busy} onClick={open}>Open / create vault</Button></div><Button variant="bordered" onClick={gen}>Generate</Button></div>
                <div className="mu">Same phrase on another device opens the same vault. Lose it and nobody can recover your data.</div>
                {lmsg && <div className="mu">{lmsg}</div>}
              </Glass>
            </div>
          ) : (
            <div className="view enter">
              <div className="bar"><Glass style={barS}>
                <h1 className="title">👻 Ghost Vault <span className={"st" + (mode === "sync" ? " ok" : "")}>{mode === "sync" ? "● synced" : mode === "fail" ? "⚠ sync failed" : "○ local only"}</span></h1>
                <div className="row">
                  <Button size="sm" variant="bordered" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>Theme</Button>
                  <Button size="sm" variant="bordered" onClick={exportIt}>Export</Button>
                  <Button size="sm" variant="bordered" onClick={() => document.getElementById("imp")?.click()}>Import</Button>
                  <Button size="sm" variant="bordered" destructive onClick={wipe}>{wipeC ? "Tap again to erase" : "Wipe"}</Button>
                  <Button size="sm" variant="prominent" onClick={lock}>Lock</Button>
                </div>
              </Glass></div>
              <input id="imp" type="file" accept=".json,application/json" hidden onChange={e => { importIt(e.target.files?.[0]); e.target.value = "" }} />
              <Glass style={panelS}>
                <TextField fullWidth><TextField.Input glass placeholder="Title (optional)" value={title} onChange={e => setTitle(e.target.value)} /></TextField>
                <TextArea fullWidth glass rows={4} placeholder="Paste text, notes, links, passwords…" value={body} onChange={e => setBody(e.target.value)} ref={bodyEl as any} />
                <div className="row"><div className="sp"><TextField fullWidth><TextField.Input glass placeholder="tags, comma separated" value={tags} onChange={e => setTags(e.target.value)} /></TextField></div>
                  <Button variant="prominent" onClick={save}>{editing ? "Update" : "Save"}</Button></div>
              </Glass>
              <div className="row" style={{ marginTop: 14 }}>
                <div className="sp"><SearchField fullWidth><SearchField.Group><SearchField.SearchIcon /><SearchField.Input placeholder="Search…" value={q} onValueChange={(v: string) => setQ(v)} /><SearchField.ClearButton /></SearchField.Group></SearchField></div>
                <SegmentedControl glass elastic aria-label="Sort" value={sort} onValueChange={(v: string | null) => v && setSort(v)} items={[{ value: "new", label: "Newest" }, { value: "old", label: "Oldest" }, { value: "az", label: "A–Z" }]} />
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <SegmentedControl glass size="sm" aria-label="Auto-lock" value={auto} onValueChange={(v: string | null) => v && setAuto(v)} items={[{ value: "0", label: "No lock" }, { value: "60000", label: "1m" }, { value: "300000", label: "5m" }, { value: "900000", label: "15m" }]} />
                {allTags.map(t => <Button key={t} size="sm" variant={tf === t ? "prominent" : "bordered"} onClick={() => setTf(tf === t ? "" : t)}>#{t}</Button>)}
              </div>
              <div className="grid">
                {!view.length && <div className="mu" style={{ gridColumn: "1/-1" }}>{items.length ? "No matches." : "Your vault is empty. Add something above."}</div>}
                {view.map(n => {
                  const fresh = !seen.current[n.id];
                  return (
                    <div key={n.id} className={"note" + (leaving === n.id ? " out" : "")} style={fresh ? ({ ["--i" as any]: k++ }) : { animation: "none" }}><Glass style={noteS}>
                      <h3>{n.pin ? "📌 " : ""}{n.title || "Untitled"}</h3>
                      <pre>{n.body}</pre>
                      <div className="tags">{n.tags.map(t => <Button key={t} size="sm" variant="borderless" onClick={() => setTf(t)}>#{t}</Button>)}<span className="mu">{new Date(n.ts).toLocaleString()}</span></div>
                      <div className="row">
                        <Button size="sm" variant="bordered" onClick={() => navigator.clipboard.writeText(n.body).then(() => say("Copied"), () => say("Copy blocked"))}>Copy</Button>
                        <Button size="sm" variant="bordered" onClick={() => persist(p => p.map(i => i.id === n.id ? { ...i, pin: !i.pin } : i))}>{n.pin ? "Unpin" : "Pin"}</Button>
                        <Button size="sm" variant="bordered" onClick={() => { setEditing(n.id); setTitle(n.title); setBody(n.body); setTags(n.tags.join(", ")); scrollTo({ top: 0, behavior: "smooth" }) }}>Edit</Button>
                        <Button size="sm" variant="bordered" destructive onClick={() => del(n.id)}>{confirm === n.id ? "Confirm?" : "Delete"}</Button>
                      </div>
                    </Glass></div>
                  );
                })}
              </div>
              <p className="mu">{items.length} item{items.length === 1 ? "" : "s"} · end-to-end encrypted (AES-256-GCM)</p>
            </div>
          )}
        </div>
        <Toast.Region side="bottom" align="center" />
      </div>
    </ThemeScope></GlassProvider>
  );
}
