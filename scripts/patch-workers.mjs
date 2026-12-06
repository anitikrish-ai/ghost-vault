// Single-file build: disable Lenso glass web workers (separate files can't ship inside one HTML) -> main-thread fallback.
import fs from "node:fs";
const f = "dist/index.html";
fs.writeFileSync("dist/vault.html", fs.readFileSync(f, "utf8").replaceAll("typeof Worker>`u`", "!0"));
console.log("wrote dist/vault.html");
