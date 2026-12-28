const fs = require("node:fs");
const path = require("node:path");

const outDir = process.argv[2] || "web-dist";
const htmlPath = path.join(outDir, "index.html");
if (!fs.existsSync(htmlPath)) process.exit(0);

const rawBase = String(process.env.EXPO_PUBLIC_BASE_URL || "").trim().replace(/^\/+|\/+$/g, "");
const basePath = rawBase ? `/${rawBase}/` : "/";

const original = fs.readFileSync(htmlPath, "utf8");
const patched = original.replace(
  /href="\.\/(favicon\.ico[^"]*|manifest\.json[^"]*|icons\/[^"]*)"/g,
  `href="${basePath}$1"`,
);

if (patched !== original) {
  fs.writeFileSync(htmlPath, patched, "utf8");
}
