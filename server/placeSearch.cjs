const fs = require("fs");
const path = require("path");
const { plain, positionOf, safeUrl, normalizePlace, normalizeGooglePlace } = require("../placeResult");
const { straightKm } = require("../route");

// 구글이 주는 작성자 주소는 "//"로 시작할 수 있다. https 주소만 내보낸다.
function httpsUrl(raw) {
  const link = safeUrl(String(raw || "").startsWith("//") ? "https:" + raw : raw);
  return link.startsWith("https:") ? link : "";
}

function seoulDay(date) {
  return date.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}

function fileUsage(filename) {
  return {
    load() {
      return fs.existsSync(filename)
        ? JSON.parse(fs.readFileSync(filename, "utf8"))
        : {};
    },
    save(value) {
      fs.mkdirSync(path.dirname(filename), { recursive: true });
      const temp = filename + ".tmp";
      fs.writeFileSync(temp, JSON.stringify(value), { mode: 0o600 });
      fs.renameSync(temp, filename);
    },
  };
}

function memoryUsage() {
  let state = {};
  return {
    load() {
      return { ...state };
    },
    save(value) {
      state = { ...value };
    },
  };
}

function createPlaceSearch({
  clientId,
  clientSecret,
  googleApiKey,
  googleQuotaVerified = false,
  googleDailyLimit = 100,
  googleMonthlyLimit = 3000,
  googlePhotoVerified = false,
  googlePhotoDailyLimit = 30,
  store,
  fetchImpl = fetch,
  now = () => new Date(),
  dailyLimit = 500,
  monthlyLimit = 10000,
  perMinute = 12,
  maxConcurrent = 2,
  extraOrigins = [],
  requireClient = false,
}) {
  let usage,
    storeFailed = false,
    active = 0,
    windowStart = 0,
    windowCount = 0;
  try {
    usage = store.load();
    if (!usage || typeof usage !== "object") throw Error();
  } catch {
    storeFailed = true;
  }

  function reply(res, status, body) {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(JSON.stringify(body));
  }

  // 사진은 유료 항목이 달라 검색과 따로 센다. 하루 30회면 한 달 무료 1,000회를 넘지 않는다.
  const photoLimit = Math.min(30, googlePhotoDailyLimit);
  // 사진을 더 받을 수 없으면 응답하고 null, 받을 수 있으면 오늘 센 값을 돌려준다.
  function photoUsage(res, day) {
    const count = usage.googlePhoto?.day === day ? usage.googlePhoto.dayCount : 0;
    if (!Number.isSafeInteger(count) || count < 0) {
      reply(res, 503, { message: "사진 사용량 설정을 확인해 주세요." });
      return null;
    }
    if (count >= photoLimit) {
      reply(res, 429, { message: "오늘 볼 수 있는 구글 사진을 모두 봤어요." });
      return null;
    }
    return count;
  }

  return async function search(req, res, url) {
    if (req.method !== "GET")
      return reply(res, 405, { message: "검색은 GET 요청으로 이용해 주세요." });
    const origin = req.headers.origin;
    const host = (req.headers["x-forwarded-host"] || req.headers.host || "")
      .split(",")[0]
      .trim();
    const proto = (req.headers["x-forwarded-proto"] || "")
      .split(",")[0]
      .trim();
    const allowedOrigins = new Set(
      host
        ? proto
          ? [`${proto}://${host}`]
          : [`https://${host}`, `http://${host}`]
        : [],
    );
    const partner = !!origin && extraOrigins.includes(origin);
    if (partner) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    }
    let refererOrigin = "";
    try {
      refererOrigin = new URL(req.headers.referer).origin;
    } catch {}
    // 앱 화면이 아닌 직접 호출이 검색 한도를 쓰지 않게 거른다(위조까지 막지는 못한다).
    const fromApp =
      partner ||
      allowedOrigins.has(origin) ||
      req.headers["sec-fetch-site"] === "same-origin" ||
      allowedOrigins.has(refererOrigin) ||
      req.headers["x-soyo-client"] === "native";
    if (
      (!partner &&
        (req.headers["sec-fetch-site"] === "cross-site" ||
          (origin && !allowedOrigins.has(origin)))) ||
      (requireClient && !fromApp)
    )
      return reply(res, 403, {
        message: "이 주소에서는 검색을 요청할 수 없어요.",
      });

    const query = (url.searchParams.get("q") || "").trim();
    if (query.length < 2 || query.length > 100)
      return reply(res, 400, { message: "검색어를 2~100자로 입력해 주세요." });

    const provider = (url.searchParams.get("provider") || "naver").toLowerCase();
    if (provider !== "naver" && provider !== "google")
      return reply(res, 400, {
        message: "지원하지 않는 검색 엔진이에요.",
      });

    const photo = url.searchParams.get("photo") === "1";
    if (photo && provider !== "google")
      return reply(res, 400, { message: "사진은 해외 장소만 볼 수 있어요." });

    if (provider === "naver" && (!clientId || !clientSecret))
      return reply(res, 503, {
        message: "네이버 검색 연결을 준비 중이에요. 직접 추가를 이용해 주세요.",
      });

    if (provider === "google" && !googleApiKey)
      return reply(res, 503, {
        message:
          "구글맵 검색 키가 아직 설정되지 않았어요. 서버 환경변수(GOOGLE_MAPS_API_KEY)를 확인해 주세요.",
        searchUrl:
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(query),
      });

    if (provider === "google" && !googleQuotaVerified)
      return reply(res, 503, {
        message: "Google 검색 과금 방지 설정 확인 중이에요. 외부 지도를 이용해 주세요.",
        searchUrl: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query),
      });

    if (photo && !googlePhotoVerified)
      return reply(res, 503, {
        message: "앱에서 사진 보기는 아직 준비 중이에요. 구글에서 확인해 주세요.",
        searchUrl: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query),
      });

    if (storeFailed)
      return reply(res, 503, {
        message: "검색 사용량을 확인할 수 없어요. 서버 상태를 확인해 주세요.",
      });

    const date = now(),
      timestamp = date.getTime(),
      day = seoulDay(date),
      month = day.slice(0, 7);
    // NAVER keeps its original counters. Google has a separate namespace.
    const current = provider === "google" ? (usage.google || {}) : usage;
    const dayCount = current.day === day ? current.dayCount : 0,
      monthCount = current.month === month ? current.monthCount : 0;
    const dayLimit = provider === "google" ? Math.min(100, googleDailyLimit) : dailyLimit;
    const monthLimit = provider === "google" ? Math.min(3000, googleMonthlyLimit) : monthlyLimit;
    if (
      !Number.isSafeInteger(dayCount) ||
      !Number.isSafeInteger(monthCount) ||
      dayCount < 0 ||
      monthCount < 0
    )
      return reply(res, 503, { message: "검색 사용량 설정을 확인해 주세요." });
    if (dayCount >= dayLimit || monthCount >= monthLimit)
      return reply(res, 429, {
        message: "앱의 검색 이용 한도에 도달했어요. 직접 추가를 이용해 주세요.",
      });
    if (photo && photoUsage(res, day) === null) return;
    if (timestamp - windowStart >= 60000) {
      windowStart = timestamp;
      windowCount = 0;
    }
    if (windowCount >= perMinute || active >= maxConcurrent) {
      res.setHeader("Retry-After", "60");
      return reply(res, 429, {
        message: "검색 요청이 많아요. 잠시 후 다시 검색해 주세요.",
      });
    }

    const counts = {
      day,
      month,
      dayCount: dayCount + 1,
      monthCount: monthCount + 1,
    };
    const next = provider === "google" ? { ...usage, google: counts } : { ...usage, ...counts };
    try {
      store.save(next);
      usage = next;
    } catch {
      storeFailed = true;
      return reply(res, 503, {
        message: "검색 사용량을 저장할 수 없어요. 직접 추가를 이용해 주세요.",
      });
    }

    windowCount++;
    active++;
    try {
      if (provider === "google") {
        const region = (url.searchParams.get("region") || "").trim().toUpperCase();
        const area = (url.searchParams.get("area") || "").trim().slice(0, 60);
        const lat = Number(url.searchParams.get("lat"));
        const lng = Number(url.searchParams.get("lng"));
        const hasCoords =
          !!url.searchParams.get("lat")?.trim() &&
          !!url.searchParams.get("lng")?.trim() &&
          Number.isFinite(lat) &&
          Number.isFinite(lng) &&
          Math.abs(lat) < 85 &&
          Math.abs(lng) <= 180;

        // 좌표가 없을 때만 여행지(area)를 검색어에 보강해 다른 나라 지점이 먼저 나오는 문제를 방지
        let textQuery = query;
        if (!hasCoords && area) {
          const areaTokens = area.split(/\s+/).filter(Boolean);
          const alreadyHasArea = areaTokens.some((tok) =>
            query.toLowerCase().includes(tok.toLowerCase()),
          );
          if (!alreadyHasArea) textQuery = `${query} ${area}`;
        }

        const googleBody = {
          textQuery,
          languageCode: "ko",
          pageSize: photo ? 1 : 8,
        };
        if (/^[A-Z]{2}$/.test(region)) {
          googleBody.regionCode = region;
        }
        if (hasCoords) {
          googleBody.locationBias = {
            circle: {
              center: { latitude: lat, longitude: lng },
              radius: photo ? 500.0 : 50000.0,
            },
          };
        }

        const target = new URL(
          "https://places.googleapis.com/v1/places:searchText",
        );
        const upstream = await fetchImpl(target, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": googleApiKey,
            "X-Goog-FieldMask": photo
              ? "places.displayName,places.location,places.googleMapsUri,places.photos"
              : "places.id,places.displayName,places.formattedAddress,places.location,places.types,places.primaryTypeDisplayName,places.googleMapsUri",
          },
          body: JSON.stringify(googleBody),
          redirect: "error",
          signal: AbortSignal.timeout(10000),
        });
        if (!upstream.ok)
          return reply(res, upstream.status === 429 ? 429 : 502, {
            message:
              upstream.status === 429
                ? "구글맵 검색 이용 한도에 도달했어요."
                : "구글맵 검색에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.",
          });
        const data = await upstream.json();
        const rawPlaces = Array.isArray(data.places) ? data.places : [];
        const searchUrl =
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(textQuery);
        if (photo) {
          let place = rawPlaces[0];
          // 좌표는 장소 자체의 위치라, 2km 넘게 떨어진 결과는 다른 곳으로 본다.
          if (place && hasCoords) {
            const found = positionOf(place.location?.longitude, place.location?.latitude);
            if (!found || straightKm([lat, lng], found) > 2) place = null;
          }
          const result = {
            source: "GOOGLE",
            photo: null,
            name: plain(place?.displayName?.text),
            searchUrl,
          };
          const first = place?.photos?.[0];
          if (!/^places\/[^/?#]+\/photos\/[^/?#]+$/.test(first?.name || ""))
            return reply(res, 200, result);

          // 검색을 기다리는 사이 다른 요청이 늘렸을 수 있어 최신 값으로 다시 확인한다.
          const photoDay = seoulDay(now());
          const used = photoUsage(res, photoDay);
          if (used === null) return;
          const counted = { ...usage, googlePhoto: { day: photoDay, dayCount: used + 1 } };
          try {
            store.save(counted);
            usage = counted;
          } catch {
            storeFailed = true;
            return reply(res, 503, { message: "사진 사용량을 저장할 수 없어요." });
          }

          const media = await fetchImpl(
            new URL(
              `https://places.googleapis.com/v1/${first.name}/media?maxWidthPx=1200&maxHeightPx=1200&skipHttpRedirect=true`,
            ),
            {
              headers: { "X-Goog-Api-Key": googleApiKey },
              redirect: "error",
              signal: AbortSignal.timeout(10000),
            },
          );
          if (!media.ok)
            return reply(res, media.status === 429 ? 429 : 502, {
              message:
                media.status === 429
                  ? "구글 사진 이용 한도에 도달했어요."
                  : "구글 사진에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.",
            });
          const uri = httpsUrl((await media.json()).photoUri);
          if (!uri) throw Error();
          result.photo = {
            uri,
            width: first.widthPx,
            height: first.heightPx,
            authors: (first.authorAttributions || []).map((a) => ({
              name: plain(a.displayName),
              uri: httpsUrl(a.uri),
              avatar: httpsUrl(a.photoUri),
            })),
            link: httpsUrl(first.googleMapsUri) || httpsUrl(place.googleMapsUri),
          };
          return reply(res, 200, result);
        }
        const items = rawPlaces.slice(0, 8).map(normalizeGooglePlace);
        return reply(res, 200, {
          items,
          source: "GOOGLE",
          searchUrl,
        });
      }

      const target = new URL(
        "https://naverapihub.apigw.ntruss.com/search/v1/local",
      );
      target.search = new URLSearchParams({
        query,
        display: "5",
        start: "1",
        sort: "random",
        format: "json",
      });
      const upstream = await fetchImpl(target, {
        headers: {
          "X-NCP-APIGW-API-KEY-ID": clientId,
          "X-NCP-APIGW-API-KEY": clientSecret,
        },
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
      if (!upstream.ok)
        return reply(res, upstream.status === 429 ? 429 : 502, {
          message:
            upstream.status === 429
              ? "네이버 검색 이용 한도에 도달했어요."
              : "네이버 검색에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.",
        });
      const data = await upstream.json();
      if (!Array.isArray(data.items)) throw Error();
      const items = data.items.slice(0, 5).map(normalizePlace);
      return reply(res, 200, {
        items,
        source: "NAVER",
        searchUrl:
          "https://search.naver.com/search.naver?query=" +
          encodeURIComponent(query),
      });
    } catch {
      return reply(res, 502, {
        message: "검색 응답이 늦거나 연결할 수 없어요. 잠시 후 다시 시도해 주세요.",
      });
    } finally {
      active--;
    }
  };
}

module.exports = { createPlaceSearch, fileUsage, memoryUsage };
