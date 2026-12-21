const fs = require("fs");
const http = require("http");
const path = require("path");

const web = path.join(__dirname, "web-dist");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".ttf": "font/ttf",
  ".ico": "image/x-icon",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};
const allowedHosts = new Set(["localhost:8190", "127.0.0.1:8190"]);

const server = http.createServer((req, res) => {
  if (!allowedHosts.has(req.headers.host)) {
    res.writeHead(404);
    return res.end();
  }
  const urlPath = (req.url || "/").split("?")[0];
  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const file = path.resolve(web, rel);
  if (!file.startsWith(web) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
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
