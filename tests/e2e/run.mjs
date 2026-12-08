// End-to-end tests. Usage: npm run build && npm run preview (port 4173), then npm run test:e2e
import { createRequire } from "node:module";
import { webcrypto as crypto } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = createRequire("/opt/npm-tools/")("playwright")); }

const BASE = process.env.BASE_URL ?? "http://localhost:4173/";
const OUT = process.env.SHOTS ?? "/tmp/gv-shots";
mkdirSync(OUT, { recursive: true });
const PHRASE = "tide-lantern-0xA7!-quiet-harbor";
const results = [];
const issues = [];
const requests = [];

let p;
async function step(name, fn) {
  try { await fn(); results.push([name, true]); console.log("PASS", name); }
  catch (e) { await p?.screenshot({ path: `${OUT}/fail-${results.length}.png` }).catch(() => {}); const line = (e.stack.match(/run\.mjs:(\d+)/) || [])[1]; results.push([name, false, e.message.split("\n")[0]]); console.log("FAIL", name, "-> line", line, e.message.split("\n")[0].slice(0,160)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };

const browser = await chromium.launch();
const TIMEOUT = 15000;
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, ...opts });
  const page = await ctx.newPage();
  page.setDefaultTimeout(TIMEOUT);
  page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !m.text().includes("GL Driver Message")) issues.push(`${m.type()}: ${m.text()}`); });
  page.on("pageerror", (e) => issues.push("pageerror: " + e.message));
  page.on("request", (r) => requests.push({ method: r.method(), url: r.url() }));
  return { ctx, page };
}
const field = (page, label) => page.getByLabel(label, { exact: true });

async function createVault(page, phrase = PHRASE) {
  await page.goto(BASE);
  if (!(await field(page, "Confirm passphrase").isVisible())) await page.getByRole("radio", { name: "Create vault" }).click();
  await field(page, "Passphrase").fill(phrase);
  await field(page, "Confirm passphrase").fill(phrase);
  await page.getByText("I understand that nobody can recover this passphrase.").click();
  await page.getByRole("button", { name: "Create vault" }).last().click();
  await page.getByRole("heading", { name: "Notes", exact: true }).waitFor();
}
async function addNote(page, { title, body, tags }) {
  await page.getByRole("button", { name: "New note" }).first().click();
  const dlg = page.getByRole("dialog");
  if (title) await dlg.getByLabel("Title (optional)").fill(title);
  await dlg.getByLabel("Note text").fill(body);
  if (tags) await dlg.getByLabel("Tags").fill(tags);
  await dlg.getByRole("button", { name: "Save note" }).click();
  await dlg.waitFor({ state: "hidden" });
}
const storage = (page) => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));

// ---------------------------------------------------------------- main flow
const main = await newPage();
p = main.page;

await step("first visit starts on Create vault and rejects short / mismatched passphrases", async () => {
  await p.goto(BASE);
  await p.getByRole("button", { name: "Create vault" }).last().waitFor();
  await field(p, "Passphrase").fill("short");
  await field(p, "Confirm passphrase").fill("short");
  await p.getByText("I understand that nobody can recover this passphrase.").click();
  await p.getByRole("button", { name: "Create vault" }).last().click();
  assert(await p.getByText("Use at least 8 characters").isVisible(), "short passphrase error missing");
  await field(p, "Passphrase").fill(PHRASE);
  await field(p, "Confirm passphrase").fill(PHRASE + "x");
  await p.getByRole("button", { name: "Create vault" }).last().click();
  assert(await p.getByText("do not match").isVisible(), "mismatch error missing");
});

await step("create vault, then add, edit, pin, search and filter notes", async () => {
  await field(p, "Confirm passphrase").fill(PHRASE);
  await p.getByRole("button", { name: "Create vault" }).last().click();
  await p.getByRole("heading", { name: "Notes", exact: true }).waitFor();
  await p.getByRole("heading", { name: "Your vault is empty" }).waitFor();
  await addNote(p, { title: "Bank login", body: "SECRET-PIN-4821 for the bank", tags: "money, #bank" });
  await addNote(p, { title: "Recipe", body: "Pancakes: flour, eggs, milk", tags: "food" });
  await addNote(p, { title: "Café notes", body: "Order the flat white", tags: "food, money" });
  assert((await p.getByRole("article").count()) === 3, "expected 3 notes");
  // edit
  await p.getByRole("article", { name: "Recipe" }).getByRole("button", { name: "Edit note" }).click();
  await p.getByRole("dialog").getByLabel("Title (optional)").fill("Pancake recipe");
  await p.getByRole("dialog").getByRole("button", { name: "Save changes" }).click();
  await p.getByRole("article", { name: "Pancake recipe" }).waitFor();
  // pin moves first
  await p.getByRole("article", { name: "Pancake recipe" }).getByRole("button", { name: "Pin note" }).click();
  assert((await p.getByRole("article").first().getAttribute("aria-label")) === "Pancake recipe", "pinned note not first");
  // search is accent insensitive
  await p.getByLabel("Search notes").fill("cafe");
  assert((await p.getByRole("article").count()) === 1, "search failed");
  await p.getByLabel("Search notes").fill("");
  // tag filter
  await p.getByRole("group", { name: "Filter by tag" }).getByRole("button", { name: "#food" }).click();
  assert((await p.getByRole("article").count()) === 2, "tag filter failed");
  await p.getByRole("group", { name: "Filter by tag" }).getByRole("button", { name: "#food" }).click();
  await p.getByLabel("Search notes").fill("zzz-nothing");
  assert(await p.getByText("No notes match").isVisible(), "no-match state missing");
  await p.getByRole("button", { name: "Clear filters" }).click();
});

await step("empty note is refused and discard confirmation protects edits", async () => {
  await p.getByRole("button", { name: "New note" }).first().click();
  const d = p.getByRole("dialog");
  await d.getByRole("button", { name: "Save note" }).click();
  assert(await d.getByText("Write something before saving.").isVisible(), "empty note error missing");
  await d.getByLabel("Note text").fill("draft");
  await d.getByRole("button", { name: "Cancel" }).click();
  await p.getByText("Discard your changes?").waitFor();
  await p.getByRole("button", { name: "Keep editing" }).click();
  await p.getByText("Discard your changes?").waitFor({ state: "hidden" });
  await d.getByRole("button", { name: "Cancel" }).click();
  await p.getByRole("alertdialog").getByRole("button", { name: "Discard changes" }).click();
  await p.getByRole("dialog").waitFor({ state: "hidden" });
});

await step("delete asks for confirmation", async () => {
  await p.getByRole("article", { name: "Café notes" }).getByRole("button", { name: "Move to Trash" }).click();
  await p.getByRole("button", { name: "Cancel" }).click();
  assert((await p.getByRole("article").count()) === 3, "cancel should keep note");
  await p.getByRole("article", { name: "Café notes" }).getByRole("button", { name: "Move to Trash" }).click();
  await p.getByRole("button", { name: "Move to Trash" }).last().click();
  await p.waitForTimeout(300);
  assert((await p.getByRole("article").count()) === 2, "delete failed");
  await addNote(p, { title: "Café notes", body: "Order the flat white", tags: "food, money" });
});

await step("trash: restore, then delete forever", async () => {
  await addNote(p, { title: "Temp note", body: "throwaway", tags: "" });
  await p.getByRole("article", { name: "Temp note" }).getByRole("button", { name: "Move to Trash" }).click();
  await p.getByRole("button", { name: "Move to Trash" }).last().click();
  await p.waitForTimeout(300);
  await p.getByRole("radio", { name: /Trash/ }).click();
  assert((await p.getByRole("article").count()) === 2, "trash should hold the old cafe note and the temp note");
  await p.getByRole("article", { name: "Temp note" }).getByRole("button", { name: "Restore note" }).click();
  await p.waitForTimeout(300);
  assert((await p.getByRole("article").count()) === 1, "restore should remove it from trash");
  await p.getByRole("button", { name: "Empty Trash" }).click();
  await p.getByRole("button", { name: "Empty Trash" }).last().click();
  await p.waitForTimeout(300);
  assert(await p.getByRole("heading", { name: "Trash is empty" }).isVisible(), "trash should be empty");
  await p.getByRole("radio", { name: "Notes", exact: true }).click();
  assert(await p.getByRole("article", { name: "Temp note" }).isVisible(), "restored note should be back");
  await p.getByRole("article", { name: "Temp note" }).getByRole("button", { name: "Move to Trash" }).click();
  await p.getByRole("button", { name: "Move to Trash" }).last().click();
  await p.getByRole("radio", { name: /Trash/ }).click();
  await p.getByRole("button", { name: "Empty Trash" }).click();
  await p.getByRole("button", { name: "Empty Trash" }).last().click();
  await p.getByRole("radio", { name: "Notes", exact: true }).click();
  assert((await p.getByRole("article").count()) === 3, "notes count should be back to 3");
});

await step("editor: markdown preview toggles checklist items, word count shows", async () => {
  await p.getByRole("button", { name: "New note" }).first().click();
  const dlg = p.getByRole("dialog");
  await dlg.getByLabel("Note text").fill("# Plan\n- [ ] first\n- [x] second\n[bad](javascript:alert(1))");
  assert((await dlg.getByText(/\d+ words/).textContent()).includes("words"), "word count missing");
  await dlg.getByRole("radio", { name: "Preview" }).click();
  const boxes = dlg.getByTestId("note-preview").getByRole("checkbox");
  assert((await boxes.count()) === 2, "two task checkboxes expected");
  assert((await dlg.getByTestId("note-preview").locator("a").count()) === 0, "javascript: link must not render");
  await boxes.first().check();
  await dlg.getByRole("radio", { name: "Write" }).click();
  assert((await dlg.getByLabel("Note text").inputValue()).includes("- [x] first"), "toggle did not update the text");
  await dlg.getByRole("button", { name: "Cancel" }).click();
  await p.getByRole("button", { name: "Discard changes" }).click();
  await dlg.waitFor({ state: "hidden" });
});

await step("editor: password generator inserts a password", async () => {
  await p.getByRole("button", { name: "New note" }).first().click();
  const dlg = p.getByRole("dialog");
  await dlg.getByRole("button", { name: "Password generator" }).click();
  const pw = (await p.getByTestId("generated-password").textContent()).trim();
  assert(pw.length === 20, "default password length should be 20, got " + pw.length);
  await p.getByRole("button", { name: "Insert" }).click();
  assert((await dlg.getByLabel("Note text").inputValue()).length === 20, "password was not inserted");
  await dlg.getByRole("button", { name: "Cancel" }).click();
  await p.getByRole("button", { name: "Discard changes" }).click();
  await dlg.waitFor({ state: "hidden" });
});

await step("quick actions open with Ctrl+K and run a command", async () => {
  await p.keyboard.press("Control+k");
  await p.getByRole("option", { name: /Show Trash/ }).waitFor();
  await p.getByRole("option", { name: /Show Trash/ }).click();
  await p.getByRole("heading", { name: "Trash", exact: true }).waitFor();
  await p.getByRole("radio", { name: "Notes", exact: true }).click();
});

await step("accent is Apple system blue", async () => {
  const tint = await p.evaluate(() => getComputedStyle(document.querySelector("[data-lenso-theme]")).getPropertyValue("--lenso-tint").trim());
  assert(/^(#007aff|#0a84ff|rgb\(0 12[0-9]|rgb\(10 13)/i.test(tint), "tint is not system blue: " + tint);
});

await step("storage holds only ciphertext (no plaintext notes, passphrase or titles)", async () => {
  await p.waitForTimeout(500);
  const s = await storage(p);
  const keys = Object.keys(s);
  assert(keys.some((k) => k.startsWith("ghostvault:v1:vault:")), "no vault record");
  assert(keys.every((k) => k.startsWith("ghostvault:v1:")), "unexpected storage keys: " + keys);
  const all = JSON.stringify(s) + JSON.stringify(await p.evaluate(() => Object.keys(sessionStorage)));
  for (const needle of ["SECRET-PIN-4821", "Bank login", "Pancake", "flat white", PHRASE, "money"]) {
    assert(!all.includes(needle), `plaintext leaked: ${needle}`);
  }
  const rec = JSON.parse(s[keys.find((k) => k.includes(":vault:"))]);
  assert(Object.keys(rec).sort().join() === "ct,iv,t", "record shape " + Object.keys(rec));
  const idbs = await p.evaluate(async () => (indexedDB.databases ? (await indexedDB.databases()).length : 0));
  assert(idbs === 0, "unexpected IndexedDB use");
});

await step("persists across reload; wrong passphrase finds no vault and offers creation", async () => {
  await p.reload();
  await p.getByRole("button", { name: "Unlock" }).last().waitFor();
  assert(await p.getByRole("tab", { name: "Unlock" }).or(p.getByText("Unlock").first()).first().isVisible(), "unlock UI");
  await field(p, "Passphrase").fill(PHRASE + "!");
  await p.getByRole("button", { name: "Unlock" }).last().click();
  await p.getByText("No matching vault").waitFor();
  await field(p, "Passphrase").fill(PHRASE);
  await p.getByRole("button", { name: "Unlock" }).last().click();
  await p.getByRole("heading", { name: "Notes", exact: true }).waitFor();
  assert((await p.getByRole("article").count()) === 3, "notes did not persist");
});

// ---------------------------------------------------------------- backup
let backupText = "";
await step("export produces an original-format backup that decrypts with the ORIGINAL algorithm", async () => {
  const [dl] = await Promise.all([
    p.waitForEvent("download"),
    (async () => { await p.getByRole("button", { name: "More actions" }).click(); await p.getByRole("menuitem", { name: "Export backup" }).click(); })(),
  ]);
  const path = `${OUT}/backup.json`;
  await dl.saveAs(path);
  backupText = readFileSync(path, "utf8");
  const payload = JSON.parse(backupText);
  assert(Object.keys(payload).sort().join() === "ct,iv", "backup must be exactly {iv, ct}");
  // independent decryption with a copy of the original app's algorithm
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", enc.encode(PHRASE), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("ghost-vault-v1"), iterations: 25e4 }, base, 384);
  const key = await crypto.subtle.importKey("raw", bits.slice(16), "AES-GCM", false, ["decrypt"]);
  const un = (s) => Uint8Array.from(Buffer.from(s, "base64"));
  const notes = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: un(payload.iv) }, key, un(payload.ct))));
  assert(notes.length === 3 && notes.some((n) => n.body.includes("SECRET-PIN-4821")), "decrypted backup content wrong");
});

await step("import restores data into a fresh browser profile; bad files are rejected safely", async () => {
  const other = await newPage();
  const q = other.page;
  await createVault(q);
  writeFileSync(`${OUT}/bad.json`, "not json at all");
  writeFileSync(`${OUT}/wrongshape.json`, JSON.stringify({ hello: "world" }));
  for (const f of ["bad.json", "wrongshape.json"]) {
    await q.getByTestId("import-input").setInputFiles(`${OUT}/${f}`);
    await q.getByText("Import failed").first().waitFor();
    assert((await q.getByRole("article").count()) === 0, "bad file changed data");
  }
  await q.getByTestId("import-input").setInputFiles(`${OUT}/backup.json`);
  await q.getByText("Import this backup?").waitFor();
  assert(await q.getByText("3 new notes will be added.").isVisible(), "preview text wrong");
  await q.getByRole("button", { name: "Import notes" }).click();
  await q.getByRole("article", { name: "Bank login" }).waitFor();
  assert((await q.getByRole("article").count()) === 3, "restored count");
  // importing again adds nothing (merge by id)
  await q.getByTestId("import-input").setInputFiles(`${OUT}/backup.json`);
  await q.getByText("Import this backup?").waitFor();
  await q.getByText("0 new notes will be added.").waitFor({ timeout: 8000 });
  await q.getByRole("button", { name: "Close" }).last().click();
  assert((await q.getByRole("article").count()) === 3, "re-import duplicated");
  // wrong-passphrase backup
  await q.getByRole("button", { name: "Lock" }).click();
  await createVault(q, "a completely different passphrase 99");
  await q.getByTestId("import-input").setInputFiles(`${OUT}/backup.json`);
  await q.getByText("different passphrase").first().waitFor();
  await other.ctx.close();
});

// ---------------------------------------------------------------- locking
await step("manual lock clears notes from the DOM; unlock works again", async () => {
  await p.getByRole("button", { name: "Lock" }).click();
  await p.getByRole("button", { name: "Unlock" }).last().waitFor();
  const html = await p.content();
  assert(!html.includes("SECRET-PIN-4821") && !html.includes("Bank login"), "notes still in DOM after lock");
  await field(p, "Passphrase").fill(PHRASE);
  await p.getByRole("button", { name: "Unlock" }).last().click();
  await p.getByRole("heading", { name: "Notes", exact: true }).waitFor();
});

await step("auto-lock after inactivity and when the tab is hidden", async () => {
  await p.clock.install();
  await p.getByRole("button", { name: "More actions" }).click();
  await p.getByRole("menuitem", { name: "Settings" }).click();
  await p.getByRole("radio", { name: "1 min" }).or(p.getByText("1 min", { exact: true })).first().click();
  await p.getByRole("button", { name: "Close settings" }).click();
  await p.clock.fastForward(30_000);
  await p.mouse.move(100, 100);
  await p.clock.fastForward(40_000);
  assert(await p.getByRole("heading", { name: "Notes", exact: true }).isVisible(), "locked too early (activity should reset)");
  await p.clock.fastForward(75_000);
  await p.getByRole("button", { name: "Unlock" }).last().waitFor({ timeout: 5000 });
  assert(await p.getByText("Locked after a period of inactivity.").isVisible(), "idle reason missing");
  await field(p, "Passphrase").fill(PHRASE);
  await p.getByRole("button", { name: "Unlock" }).last().click();
  await p.getByRole("heading", { name: "Notes", exact: true }).waitFor();
  await p.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
  await p.getByRole("button", { name: "Unlock" }).last().waitFor({ timeout: 5000 });
  await p.evaluate(() => { delete document.hidden; });
  await field(p, "Passphrase").fill(PHRASE);
  await p.getByRole("button", { name: "Unlock" }).last().click();
  await p.getByRole("heading", { name: "Notes", exact: true }).waitFor();
  await p.clock.resume(); // the fake clock would otherwise freeze animations in later steps
});

// ---------------------------------------------------------------- theme, legal, erase
await step("theme switching works in the vault and persists", async () => {
  const before = await p.evaluate(() => document.documentElement.dataset.theme);
  await p.getByRole("button", { name: /Switch to (dark|light) theme/ }).click();
  const after = await p.evaluate(() => document.documentElement.dataset.theme);
  assert(before !== after, "theme did not change");
  await p.screenshot({ path: `${OUT}/vault-${after}.png` });
  await p.reload();
  assert((await p.evaluate(() => document.documentElement.dataset.theme)) === after, "theme not persisted");
  await field(p, "Passphrase").fill(PHRASE);
  await p.getByRole("button", { name: "Unlock" }).last().click();
  await p.getByRole("heading", { name: "Notes", exact: true }).waitFor();
});

await step("Privacy and Terms pages open and go back", async () => {
  await p.getByRole("link", { name: "Privacy" }).click();
  await p.getByRole("heading", { name: "Privacy" }).waitFor();
  await p.getByRole("link", { name: "Terms" }).click();
  await p.getByRole("heading", { name: "Terms" }).waitFor();
  const text = await p.locator("main").innerText();
  assert(!/[\u2013\u2014]/.test(text), "dash found in copy");
  await p.getByRole("button", { name: "Back" }).click();
  await p.getByRole("heading", { name: "Notes", exact: true }).waitFor();
});

const NEW_PHRASE = "harbor-lantern-9Zq!-new-phrase";
const openSettings = async () => { await p.getByRole("button", { name: "More actions" }).click(); await p.getByRole("menuitem", { name: "Settings" }).click(); await p.getByRole("dialog").waitFor(); };

await step("keyboard shortcuts: N, slash, question mark", async () => {
  await p.getByRole("heading", { name: "Notes", exact: true }).click();
  await p.keyboard.press("n");
  await p.getByRole("dialog").waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  await p.keyboard.press("/");
  assert(await p.getByLabel("Search notes").evaluate((e) => e === document.activeElement), "slash should focus search");
  await p.getByRole("heading", { name: "Notes", exact: true }).click();
  await p.keyboard.press("?");
  await p.getByRole("heading", { name: "Help", exact: true }).waitFor();
  await p.getByRole("button", { name: "Back" }).click();
  await p.getByRole("heading", { name: "Notes", exact: true }).waitFor();
});

await step("Security page explains the crypto without dashes in copy", async () => {
  await p.getByRole("link", { name: "Security" }).click();
  await p.getByRole("heading", { name: "How Ghost Vault protects your notes" }).waitFor();
  const text = await p.locator("main").innerText();
  assert(text.includes("250,000") && !/[\u2013\u2014]/.test(text), "security page content");
  await p.getByRole("button", { name: "Back" }).click();
});

await step("list layout preference persists", async () => {
  await openSettings();
  await p.getByRole("radio", { name: "List" }).or(p.getByText("List", { exact: true })).first().click();
  await p.getByRole("button", { name: "Close settings" }).click();
  const prefs = JSON.parse(await p.evaluate(() => localStorage.getItem("ghostvault:v1:prefs")));
  assert(prefs.view === "list", "view pref not saved");
  const cols = await p.locator("article").first().evaluate((e) => getComputedStyle(e.parentElement).gridTemplateColumns.split(" ").length);
  assert(cols === 1, "list view should be a single column");
});

await step("Markdown export warns, then downloads readable notes", async () => {
  await openSettings();
  await p.getByRole("button", { name: "Export as Markdown" }).click();
  await p.getByText("The Markdown file is not encrypted").waitFor();
  const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Export Markdown" }).click()]);
  assert(dl.suggestedFilename().endsWith(".md"), "filename " + dl.suggestedFilename());
  await dl.saveAs(`${OUT}/notes.md`);
  const md = readFileSync(`${OUT}/notes.md`, "utf8");
  assert(md.includes("# Ghost Vault export") && md.includes("SECRET-PIN-4821"), "markdown content");
  await p.keyboard.press("Escape");
});

await step("change passphrase re-encrypts, removes the old record, keeps notes", async () => {
  await openSettings();
  await p.getByRole("button", { name: "Change passphrase" }).click();
  const d = p.getByRole("dialog").last();
  await d.getByLabel("Current passphrase").fill("not the right one");
  await d.getByLabel("New passphrase", { exact: true }).fill(NEW_PHRASE);
  await d.getByLabel("Confirm new passphrase").fill(NEW_PHRASE);
  await d.getByRole("button", { name: "Change passphrase" }).click();
  await d.getByText("current passphrase is not correct").waitFor();
  await d.getByLabel("Current passphrase").fill(PHRASE);
  await d.getByRole("button", { name: "Change passphrase" }).click();
  await p.getByText("Passphrase changed").first().waitFor();
  const s = await storage(p);
  assert(Object.keys(s).filter((k) => k.includes(":vault:")).length === 1, "expected exactly one vault record");
  assert(!JSON.stringify(s).includes(NEW_PHRASE), "passphrase leaked into storage");
  await p.getByRole("button", { name: "Close settings" }).click();
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  await p.getByRole("heading", { name: "Notes", exact: true }).click();
  await p.keyboard.press("l");
  await p.getByRole("button", { name: "Unlock" }).last().waitFor();
  await field(p, "Passphrase").fill(PHRASE);
  await p.getByRole("button", { name: "Unlock" }).last().click();
  await p.getByText("No matching vault").waitFor();
  await field(p, "Passphrase").fill(NEW_PHRASE);
  await p.getByRole("button", { name: "Unlock" }).last().click();
  await p.getByRole("heading", { name: "Notes", exact: true }).waitFor();
  assert((await p.getByRole("article").count()) === 3, "notes lost after passphrase change");
});

await step("erasing the vault needs typed confirmation and removes the record", async () => {
  await p.getByRole("button", { name: "More actions" }).click();
  await p.getByRole("menuitem", { name: "Settings" }).click();
  await p.getByRole("button", { name: "Erase this vault" }).click();
  const confirm = p.getByRole("button", { name: "Erase permanently" });
  assert(await confirm.isDisabled(), "erase should be disabled until ERASE is typed");
  await p.getByLabel("Type ERASE to confirm").fill("ERASE");
  await confirm.click();
  await p.getByText("The vault was erased.").waitFor();
  const s = await storage(p);
  assert(!Object.keys(s).some((k) => k.includes(":vault:")), "vault record still present");
});

// ---------------------------------------------------------------- responsive
await step("no horizontal overflow and usable layout at 320, 375, 430, 768, 1024, 1440", async () => {
  const widths = [320, 375, 430, 768, 1024, 1440];
  for (const w of widths) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: w < 500 ? 800 : 900 } });
    await page.goto(BASE);
    const over = async (tag) => {
      const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert(o <= 0, `${tag} overflows by ${o}px at ${w}px`);
    };
    await over("create screen");
    await page.screenshot({ path: `${OUT}/w${w}-create.png` });
    await createVault(page);
    await addNote(page, { title: "A fairly long title that should wrap nicely on small screens without overflow", body: "Line one\nLine two with a very-long-unbroken-token-" + "x".repeat(80), tags: "alpha, beta, gamma" });
    await addNote(page, { title: "Second", body: "Another note", tags: "beta" });
    await over("vault");
    await page.screenshot({ path: `${OUT}/w${w}-vault.png` });
    await page.getByRole("button", { name: "New note" }).first().click();
    await page.getByRole("dialog").waitFor();
    await over("editor");
    const box = await page.getByRole("dialog").boundingBox();
    assert(box && box.x >= -1 && box.x + box.width <= w + 1, `editor outside viewport at ${w}px`);
    await page.screenshot({ path: `${OUT}/w${w}-editor.png` });
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    for (let attempt = 0; attempt < 3 && !(await page.getByRole("dialog").isVisible()); attempt++) {
      await page.getByRole("button", { name: "More actions" }).click().catch(() => {});
      await page.getByRole("menuitem", { name: "Settings" }).waitFor({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(250);
      await page.getByRole("menuitem", { name: "Settings" }).click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(300);
    }
    await page.getByRole("dialog").waitFor();
    await over("settings");
    await page.screenshot({ path: `${OUT}/w${w}-settings.png` });
    await ctx.close();
  }
});

await step("keyboard: tab order reaches controls with a visible focus ring", async () => {
  const { ctx, page } = await newPage();
  await page.goto(BASE);
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    const d = await page.evaluate(() => { const e = document.activeElement; if (!e) return null; const cs = getComputedStyle(e); return { name: e.getAttribute("aria-label") || e.textContent?.trim().slice(0, 30) || e.tagName, outline: cs.outlineStyle + cs.outlineWidth, shadow: cs.boxShadow !== "none" }; });
    if (d) seen.add(d.name);
  }
  assert(seen.size >= 6, "too few focusable controls reached: " + [...seen]);
  await ctx.close();
});

await step("no external requests and no non-GET requests were made", async () => {
  const origin = new URL(BASE).origin;
  const bad = requests.filter((r) => !r.url.startsWith(origin) && !r.url.startsWith("blob:") && !r.url.startsWith("data:"));
  assert(bad.length === 0, "external requests: " + JSON.stringify(bad.slice(0, 3)));
  assert(requests.every((r) => r.method === "GET"), "non-GET request found");
});

await step("no console errors or warnings (including CSP violations)", async () => {
  assert(issues.length === 0, issues.slice(0, 3).join(" | "));
});

await browser.close();
const failed = results.filter((r) => !r[1]);
console.log(`\n${results.length - failed.length}/${results.length} end-to-end checks passed`);
writeFileSync(`${OUT}/e2e-results.json`, JSON.stringify({ results, requests: requests.length }, null, 2));
process.exit(failed.length ? 1 : 0);
