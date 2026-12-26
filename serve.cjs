const fs = require("fs");
const http = require("http");
const path = require("path");

const serverEnvFile = path.join(__dirname, ".env.server.local");
if (fs.existsSync(serverEnvFile)) {
  process.loadEnvFile(serverEnvFile);
}

const {createPlaceSearch,fileUsage}=require('./server/placeSearch.cjs');
const positive=(key,fallback)=>{const value=process.env[key];return value!==undefined&&/^[0-9]+$/.test(value)?Math.min(Number(value),1000000):fallback};
const searchPlaces=createPlaceSearch({clientId:process.env.NAVER_SEARCH_CLIENT_ID,clientSecret:process.env.NAVER_SEARCH_CLIENT_SECRET,googleApiKey:process.env.GOOGLE_MAPS_API_KEY,googleQuotaVerified:process.env.GOOGLE_QUOTA_VERIFIED==="true",googleDailyLimit:positive('GOOGLE_SEARCH_DAILY_LIMIT',100),googleMonthlyLimit:positive('GOOGLE_SEARCH_MONTHLY_LIMIT',3000),store:fileUsage(path.join(__dirname,'.search-usage.local.json')),dailyLimit:positive('NAVER_SEARCH_DAILY_LIMIT',500),monthlyLimit:positive('NAVER_SEARCH_MONTHLY_LIMIT',10000)});
const web = path.join(__dirname, "web-dist");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".ttf": "font/ttf",
  ".ico": "image/x-icon",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};
const allowedHosts = new Set(["localhost:8190", "127.0.0.1:8190"]);

const server = http.createServer((req, res) => {
  if (!allowedHosts.has(req.headers.host)) {
    res.writeHead(404);
    return res.end();
  }
  let requestUrl;
  try { requestUrl=new URL(req.url||"/","http://"+req.headers.host); }
  catch { res.writeHead(400); return res.end(); }
  const urlPath=requestUrl.pathname;
  if(urlPath==="/api/places/search")return searchPlaces(req,res,requestUrl);
  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  let file = path.resolve(web, rel);
  if(!path.extname(rel)&&!fs.existsSync(file))file=path.join(web,"index.html");
  if ((file !== web && !file.startsWith(web + path.sep)) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, {
    "Content-Type": types[path.extname(file)] || "application/octet-stream",
    "Cache-Control": "no-cache",
  });
  fs.createReadStream(file).pipe(res);
});

server.on("error", (e) => {
  console.error(e.message);
  process.exitCode = 1;
});
server.listen(8190, "127.0.0.1", () =>
  console.log("Soyo server ready on localhost:8190 and 127.0.0.1:8190"),
);
