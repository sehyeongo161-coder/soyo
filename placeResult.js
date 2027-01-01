function plain(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, "")
    .replace(
      /&(?:amp|lt|gt|quot|apos|#39|#x27);/g,
      (s) =>
        ({
          "&amp;": "&",
          "&lt;": "<",
          "&gt;": ">",
          "&quot;": '"',
          "&apos;": "'",
          "&#39;": "'",
          "&#x27;": "'",
        })[s],
    );
}

function positionOf(x, y) {
  let lng = Number(x),
    lat = Number(y);
  if (!String(x ?? "").trim() || !String(y ?? "").trim()) return null;
  if (Math.abs(lng) > 180 && Math.abs(lat) > 85) {
    lng /= 1e7;
    lat /= 1e7;
  }
  return Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) < 85 &&
    Math.abs(lng) <= 180
    ? [lat, lng]
    : null;
}

// 떡볶이·떡갈비·떡국은 떡집이 아니다. 대표 분류만 보고, 빵을 함께 파는 카페는 카페로 둔다.
const BAKERY = /베이커리|제과|제빵|빵집|빵류|떡집|떡\s*[,/·]\s*한과|떡카페|한과|(?:^|[>,\s])(?:빵|떡)(?=$|[>,\s])|\b(?:bakery|boulangerie|patisserie|pastry shop)\b|パン屋|ベーカリー|和菓子/i;

function categoryType(category, mainCategory = category, primaryCategory = mainCategory) {
  if (/편의점|convenience[ _-]store|コンビニ/i.test(category)) return "편의점";
  if (/술집|주점|호프|이자카야|포장마차|와인바|칵테일바|맥주집|위스키바|맥주홀|펍|居酒屋|\b(?:bar|pub|izakaya|brewpub|beer garden|beer hall)\b/i.test(
    mainCategory.replace(/_/g, " ").replace(/\b(?:juice|salad|snack|sushi|coffee|dessert) bar\b/gi, "")
  )) return "술집";
  if (BAKERY.test(primaryCategory.replace(/_/g, " "))) return "간식";
  if (/카페|디저트|베이커리|cafe|coffee|bakery/i.test(category)) return "카페";
  if (/숙박|호텔|펜션|리조트|모텔|hotel|lodging|resort|hostel/i.test(category))
    return "숙소";
  if (
    /음식|한식|중식|일식|양식|식당|분식|\b(?:restaurant|food|bar|dining|ramen|sushi)\b/i.test(
      category,
    )
  )
    return "식사";
  if (/쇼핑|백화점|마트|shop|store|mall|market/i.test(category)) return "쇼핑";
  const normalized = String(category || "").replace(/_/g, " ");
  const transitText = normalized.replace(
    /\b(?:gas|fuel|petrol|charging|police|fire|radio|tv|television|broadcast|power|weather|service|weigh|ranger|space|polling|comfort|nursing)\s+station\b/gi,
    "",
  );
  if (
    /\b(?:airport|airstrip|heliport|terminal|station|bus stop|transit depot|KTX|SRT)\b|공항|기차역|철도역|지하철|전철|터미널|정류장|정류소|선착장|환승센터|여객항/i.test(
      transitText,
    )
  )
    return "교통";
  if (/\b(?:transit|subway|train|bus)\b/i.test(normalized)) return "교통";
  return "관광";
}

function safeUrl(raw) {
  let link = "";
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" || u.protocol === "http:") link = u.href;
  } catch {}
  return link;
}

function normalizePlace(item, index = 0) {
  const category = plain(item.category);
  return {
    id: "naver-" + index,
    name: plain(item.title),
    address: plain(item.roadAddress || item.address),
    category,
    type: categoryType(category),
    position: positionOf(item.mapx, item.mapy),
    link: safeUrl(item.link),
    source: "naver",
  };
}

function normalizeGooglePlace(item, index = 0) {
  const name = plain(item?.displayName?.text || item?.name || "");
  const primary = plain(item?.primaryTypeDisplayName?.text || "");
  const typesText = Array.isArray(item?.types) ? item.types.join(" ") : "";
  const category = primary || (item?.types?.[0] ? plain(item.types[0]).replace(/_/g, " ") : "장소");
  const loc = item?.location;
  const position =
    loc && typeof loc === "object"
      ? positionOf(loc.longitude, loc.latitude)
      : null;
  return {
    id: "google-" + (plain(item?.id) || index),
    name,
    address: plain(item?.formattedAddress || ""),
    category,
    type: categoryType(primary + " " + typesText, primary + " " + (item?.types?.[0] || ""), primary || item?.types?.[0] || ""),
    position,
    link: safeUrl(item?.googleMapsUri),
    source: "google",
  };
}

module.exports = { plain, positionOf, safeUrl, normalizePlace, normalizeGooglePlace };
