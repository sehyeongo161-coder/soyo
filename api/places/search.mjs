import placeSearch from "../../server/placeSearch.cjs";

const { createPlaceSearch, memoryUsage } = placeSearch;

function positive(value, fallback) {
  return value !== undefined && /^[0-9]+$/.test(value)
    ? Math.min(Number(value), 1000000)
    : fallback;
}

const searchPlaces = createPlaceSearch({
  clientId:
    process.env.NAVER_SEARCH_CLIENT_ID ||
    process.env.NCP_APIGW_API_KEY_ID ||
    "",
  clientSecret:
    process.env.NAVER_SEARCH_CLIENT_SECRET ||
    process.env.NCP_APIGW_API_KEY ||
    "",
  googleApiKey: process.env.GOOGLE_MAPS_API_KEY || "",
  // This memory counter is only a per-instance soft limit.
  // The verified Google Cloud project quota is the global cap.
  googleQuotaVerified: process.env.GOOGLE_QUOTA_VERIFIED === "true",
  googleDailyLimit: positive(process.env.GOOGLE_SEARCH_DAILY_LIMIT, 100),
  googleMonthlyLimit: positive(process.env.GOOGLE_SEARCH_MONTHLY_LIMIT, 3000),
  googlePhotoVerified: process.env.GOOGLE_PHOTO_QUOTA_VERIFIED === "true",
  googlePhotoDailyLimit: positive(process.env.GOOGLE_PHOTO_DAILY_LIMIT, 100),
  extraOrigins: (
    process.env.SEARCH_ALLOWED_ORIGINS || "https://sehyeongo161-coder.github.io"
  )
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean),
  requireClient: true,
  store: memoryUsage(),
  dailyLimit: positive(process.env.NAVER_SEARCH_DAILY_LIMIT, 500),
  monthlyLimit: positive(process.env.NAVER_SEARCH_MONTHLY_LIMIT, 10000),
});

export default async function handler(req, res) {
  const host = (req.headers["x-forwarded-host"] || req.headers.host || "localhost")
    .split(",")[0]
    .trim();
  const proto = (req.headers["x-forwarded-proto"] || "https")
    .split(",")[0]
    .trim();
  const requestUrl = new URL(
    req.url || "/api/places/search",
    `${proto}://${host}`,
  );
  return searchPlaces(req, res, requestUrl);
}
