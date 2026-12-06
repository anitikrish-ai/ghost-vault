// Single-file build: (1) inline the StyleX stylesheet that Vite emits as a separate file,
// (2) disable Lenso glass web workers (separate files can't ship in one HTML) -> main-thread fallback.
import fs from "node:fs";
let html = fs.readFileSync("dist/index.html", "utf8");
const css = fs.readFileSync("dist/assets/stylex.css", "utf8");
html = html.replace("</head>", () => "<style>" + css + "</style></head>");
html = html.replaceAll("typeof Worker>`u`", "!0");
fs.writeFileSync("dist/vault.html", html);
console.log("wrote dist/vault.html", (html.length / 1024) | 0, "KB");
