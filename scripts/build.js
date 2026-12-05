// Builds the whole game into one self-contained file: dist/index.html.
// Steps: bundle the React app, compile Tailwind CSS, inline both into HTML.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const esbuild = require("esbuild");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist");
fs.mkdirSync(DIST, { recursive: true });

esbuild.buildSync({
  entryPoints: [path.join(ROOT, "src/main.jsx")],
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2019",
  define: { "process.env.NODE_ENV": '"production"' },
  outfile: path.join(DIST, "app.js"),
  logLevel: "warning",
});

execFileSync(
  process.execPath,
  [require.resolve("tailwindcss/lib/cli.js"), "-c", path.join(ROOT, "tailwind.config.js"), "-i", path.join(ROOT, "src/input.css"), "-o", path.join(DIST, "app.css"), "--minify"],
  { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] }
);

const css = fs.readFileSync(path.join(DIST, "app.css"), "utf8");
const js = fs.readFileSync(path.join(DIST, "app.js"), "utf8").replace(/<\/script/gi, "<\\/script");
fs.rmSync(path.join(DIST, "app.css"));
fs.rmSync(path.join(DIST, "app.js"));

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0c0d10">
<title>Mafia Pass-and-Play</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@700;900&display=swap" rel="stylesheet">
<style>
${css}
</style></head><body><div id="root"><div id="boot">Loading Mafia</div></div>
<script>${js}</script></body></html>`;

fs.writeFileSync(path.join(DIST, "index.html"), html);
console.log(`Built dist/index.html (${Math.round(html.length / 1024)} KB)`);
