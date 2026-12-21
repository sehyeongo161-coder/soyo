export default function handler(req, res) {
  if (req.method !== "GET") {
    res.writeHead(405, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    return res.end(JSON.stringify({ ok: false, message: "GET only" }));
  }

  const naverConfigured = Boolean(
    (process.env.NAVER_SEARCH_CLIENT_ID || process.env.NCP_APIGW_API_KEY_ID) &&
      (process.env.NAVER_SEARCH_CLIENT_SECRET || process.env.NCP_APIGW_API_KEY),
  );
  const googleConfigured = Boolean(process.env.GOOGLE_MAPS_API_KEY);

  res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  return res.end(
    JSON.stringify({
      ok: true,
      providers: {
        naver: naverConfigured,
        google: googleConfigured,
      },
    }),
  );
}
