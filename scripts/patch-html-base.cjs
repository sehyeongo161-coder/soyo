const fs = require("node:fs");
const path = require("node:path");

const outDir = process.argv[2] || "web-dist";
const htmlPath = path.join(outDir, "index.html");
if (!fs.existsSync(htmlPath)) process.exit(0);

const rawBase = String(process.env.EXPO_PUBLIC_BASE_URL || "").trim().replace(/^\/+|\/+$/g, "");
const basePath = rawBase ? `/${rawBase}/` : "/";

const original = fs.readFileSync(htmlPath, "utf8");
let patched = original.replace(
  /href="\.\/(favicon\.ico[^"]*|manifest\.json[^"]*|icons\/[^"]*)"/g,
  `href="${basePath}$1"`,
);

// 글꼴이 늦게 바뀌어 글자 폭이 달라지지 않도록 미리 받는다. 주소는 번들이 부르는 것과 같아야 한다.
const assetsDir = path.join(outDir, "assets");
const fonts = fs.existsSync(assetsDir)
  ? fs.readdirSync(assetsDir, { recursive: true }).map((name) => String(name).split(path.sep).join("/"))
    .filter((name) => /(^|\/)(BlackHanSans-Regular|Nunito-ExtraBold)\.[^/]*ttf$/.test(name)).sort()
  : [];
const preloads = fonts
  .map((name) => `<link rel="preload" as="font" type="font/ttf" crossorigin href="${basePath}assets/${name}">`)
  .filter((tag) => !patched.includes(tag));
if (preloads.length) patched = patched.replace("</head>", () => `${preloads.join("")}</head>`);

if (patched !== original) {
  fs.writeFileSync(htmlPath, patched, "utf8");
}

// 서비스 워커가 새 버전으로 바뀐 직후 오프라인이어도 앱이 열리도록, 첫 화면이 부르는 번들과
// 화면별로 나뉜 번들을 미리 저장할 목록에 넣는다. 진입 번들만으로는 화면 코드를 불러오지 못한다.
const swPath = path.join(outDir, "sw.js");
if (fs.existsSync(swPath)) {
  const jsDir = "_expo/static/js/web/";
  const entries = [...patched.matchAll(/src="[^"]*?(_expo\/static\/js\/web\/[^"?]+\.js)/g)].map((match) => match[1]);
  const chunks = entries.length ? fs.readdirSync(path.join(outDir, jsDir)).filter((name) => name.endsWith(".js")).sort() : [];
  const bundles = [...new Set([...entries, ...chunks.map((name) => jsDir + name)])];
  const sw = fs.readFileSync(swPath, "utf8");
  const slot = /const APP_BUNDLES = \[[^\]]*\];/;
  if (!entries.some((name) => /\/entry-[^/]+\.js$/.test(name)) || !slot.test(sw)) {
    console.error("patch-html-base: 앱 번들을 서비스 워커 목록에 넣지 못했어요.");
    process.exit(1);
  }
  fs.writeFileSync(swPath, sw.replace(slot, () => `const APP_BUNDLES = ${JSON.stringify(bundles)};`), "utf8");
}
