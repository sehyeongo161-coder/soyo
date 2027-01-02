const { createDestination, createEmptyDay, makeId, MUNICIPALITIES, areaBaseName, inferMunicipality } = require("./seed");

const { locationOf, valid } = require("./route");
const japan = require("./japan");
const { GOOGLE_PLACE_ID, setPhotoUse } = require("./googlePhotoUse");

const OVERSEAS_AREAS = ["일본", "대만", "태국", "베트남", "싱가포르", "홍콩", "미국", "유럽", "기타 해외"];
const OVERSEAS_REGION_CODES = {
  일본: "JP",
  대만: "TW",
  태국: "TH",
  베트남: "VN",
  싱가포르: "SG",
  홍콩: "HK",
  미국: "US",
};
const OVERSEAS_CURRENCIES = {
  일본: { code: "JPY", symbol: "¥", unit: "엔", defaultRate: 9.3, decimals: 0, rateUnit: 100 },
  대만: { code: "TWD", symbol: "NT$", unit: "대만달러", defaultRate: 44, decimals: 0, rateUnit: 1 },
  태국: { code: "THB", symbol: "฿", unit: "바트", defaultRate: 41, decimals: 0, rateUnit: 1 },
  베트남: { code: "VND", symbol: "₫", unit: "동", defaultRate: 0.056, decimals: 0, rateUnit: 1000 },
  싱가포르: { code: "SGD", symbol: "S$", unit: "싱가포르달러", defaultRate: 1060, decimals: 2, rateUnit: 1 },
  홍콩: { code: "HKD", symbol: "HK$", unit: "홍콩달러", defaultRate: 183, decimals: 1, rateUnit: 1 },
  미국: { code: "USD", symbol: "$", unit: "달러", defaultRate: 1420, decimals: 2, rateUnit: 1 },
  유럽: { code: "EUR", symbol: "€", unit: "유로", defaultRate: 1520, decimals: 2, rateUnit: 1 },
  "기타 해외": { code: "USD", symbol: "$", unit: "달러", defaultRate: 1420, decimals: 2, rateUnit: 1 },
};
function tripCurrency(trip) {
  if (!isOverseasTrip(trip)) return null;
  const base = OVERSEAS_CURRENCIES[trip?.province] || OVERSEAS_CURRENCIES["기타 해외"];
  const custom = Number(trip?.basic?.exchangeRate);
  const rate = (!trip?.basic?.exchangeRateCurrency || trip?.basic?.exchangeRateCurrency === base.code) && Number.isFinite(custom) && custom > 0 ? custom : base.defaultRate;
  return { ...base, rate };
}
function krwToForeign(krw, currency) {
  if (!currency || !currency.rate) return 0;
  return Number(krw || 0) / currency.rate;
}
function foreignToKrw(amount, currency) {
  if (!currency || !currency.rate) return Math.round(Number(amount || 0));
  return Math.round(Number(amount || 0) * currency.rate);
}
function formatForeignMoney(amount, currency) {
  if (!currency) return "";
  const val = Number(amount || 0);
  const d = currency.decimals || 0;
  const formatted = val.toLocaleString("ko-KR", {
    minimumFractionDigits: d > 0 && !Number.isInteger(val) ? d : 0,
    maximumFractionDigits: d,
  });
  return `${currency.symbol}${formatted}`;
}
function formatRateLabel(currency) {
  if (!currency) return "";
  const unit = currency.rateUnit || 1;
  const krwPerUnit = currency.rate * unit;
  const rounded = krwPerUnit >= 100 ? Math.round(krwPerUnit) : Number(krwPerUnit.toFixed(1));
  return `${unit.toLocaleString("ko-KR")} ${currency.code} = ${rounded.toLocaleString("ko-KR")}원`;
}
const OVERSEAS_CITY_CENTERS = {
  타이베이: [25.033, 121.5654],
  가오슝: [22.6273, 120.3014],
  타이중: [24.1477, 120.6736],
  도쿄: [35.6762, 139.6503],
  오사카: [34.6937, 135.5023],
  교토: [35.0116, 135.7681],
  후쿠오카: [33.5902, 130.4017],
  기타규슈: [33.8834, 130.8752],
  히로시마: [34.3853, 132.4553],
  삿포로: [43.0618, 141.3545],
  오키나와: [26.2124, 127.6809],
  나고야: [35.1815, 136.9066],
  방콕: [13.7563, 100.5018],
  치앙마이: [18.7883, 98.9853],
  푸켓: [7.8804, 98.3923],
  다낭: [16.0544, 108.2022],
  하노이: [21.0285, 105.8542],
  호치민: [10.8231, 106.6297],
  나트랑: [12.2388, 109.1967],
  푸꾸옥: [10.2899, 103.984],
  싱가포르: [1.3521, 103.8198],
  홍콩: [22.3193, 114.1694],
  마카오: [22.1987, 113.5439],
  뉴욕: [40.7128, -74.006],
  로스앤젤레스: [34.0522, -118.2437],
  하와이: [21.3069, -157.8583],
  파리: [48.8566, 2.3522],
  런던: [51.5074, -0.1278],
  로마: [41.9028, 12.4964],
  바르셀로나: [41.3874, 2.1686],
  시드니: [-33.8688, 151.2093],
};
function isOverseasTrip(trip) {
  return trip?.scope === "overseas" || OVERSEAS_AREAS.includes(trip?.province);
}
function placeSearchProvider(trip) {
  return isOverseasTrip(trip) ? "google" : "naver";
}
function tripSearchCenter(trip) {
  if (!trip) return null;
  const pts = [];
  for (const d of trip.days || []) {
    for (const it of d.items || []) {
      const p = locationOf(trip, it);
      if (valid(p)) pts.push(p);
    }
  }
  if (!pts.length) {
    for (const list of Object.values(trip.candidates || {})) {
      if (!Array.isArray(list)) continue;
      for (const c of list) {
        if (valid(c?.position)) pts.push(c.position);
      }
    }
  }
  if (pts.length) {
    const lat = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const lng = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    return [Number(lat.toFixed(5)), Number(lng.toFixed(5))];
  }
  const name = japan.japanDestination(trip)?.city || String(trip.name || "").trim().replace("기타큐슈", "기타규슈");
  for (const [city, coords] of Object.entries(OVERSEAS_CITY_CENTERS)) {
    if (name.includes(city)) return coords;
  }
  return null;
}
function searchRegion(trip) {
  return OVERSEAS_REGION_CODES[trip.province];
}
function searchArea(trip) {
  return [japan.japanDestination(trip)?.city || trip.name, trip.province && trip.province !== "기타 해외" ? trip.province : ""]
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .join(" ");
}
function placeSearchPath(trip, query, priority = {}) {
  const provider = placeSearchProvider(trip);
  const params = new URLSearchParams({ provider, q: query });
  if (provider === "google" && trip && !priority.global) {
    if (valid(priority.center)) {
      // 지도 중심은 약 100m 단위로만 보내고, 다른 도시를 보고 있으면 여행명·국가를 강제하지 않는다.
      params.set("lat", priority.center[0].toFixed(3));
      params.set("lng", priority.center[1].toFixed(3));
      if (priority.radius) params.set("radius", String(priority.radius));
      return "/api/places/search?" + params.toString();
    }
    const region = searchRegion(trip);
    if (region) params.set("region", region);
    const center = tripSearchCenter(trip);
    if (center) {
      params.set("lat", String(center[0]));
      params.set("lng", String(center[1]));
    }
    const area = searchArea(trip);
    if (area) params.set("area", area);
  }
  return "/api/places/search?" + params.toString();
}
// 저장한 구글 장소 번호는 이름과 좌표가 그대로일 때만 쓴다. 고치면 지우지 않아도 저절로 무효가 된다.
// 국내에서는 사용자가 붙인 여행 제목 대신 도로명 주소 또는 행정구역으로 장소를 구분한다.
function photoArea(trip, place) {
  if (isOverseasTrip(trip)) return searchArea(trip);
  const address = String(place?.address || "").trim();
  const province = trip?.province === "기타" ? "" : trip?.province;
  return address || [province, trip && resolveTripMunicipality(trip)].filter(Boolean).join(" ") || "대한민국";
}
function googlePlaceKey(trip, place) {
  const name = String(place?.place || place?.name || "").trim().slice(0, 200);
  return name + "|" + (valid(place?.position) ? place.position.slice(0, 2).map(x => Number(x).toFixed(5)).join(",") : "|" + photoArea(trip, place).slice(0, 80));
}
function googlePlaceId(trip, place) {
  const saved = place?.googlePlace;
  return saved && GOOGLE_PLACE_ID.test(saved.id) && saved.key === googlePlaceKey(trip, place) ? saved.id : "";
}
// 해외 검색 결과의 id는 "google-"+장소 번호다. 번호가 없을 때의 순번은 길이에서 걸러진다.
function searchedGooglePlace(place) {
  const id = place.source === "google" && String(place.id || "").startsWith("google-") ? String(place.id).slice(7) : "";
  // 좌표가 없으면 지문에 여행지가 필요한데 여기서는 알 수 없어 저장하지 않는다.
  return GOOGLE_PLACE_ID.test(id) && valid(place.position) ? { id, key: googlePlaceKey(null, place) } : null;
}
// 이미지 검색에는 여행 제목, 상세 주소, 좌표를 보내지 않는다.
function naverImageQuery(trip, place) {
  if (!trip || isOverseasTrip(trip)) return "";
  const name = (place?.place || place?.name || "").trim();
  if (!name) return "";
  const area = (place.address || "").trim().split(/\s+/).slice(0, 2)
    .filter(part => /^[가-힣]+(?:시|도|군|구|읍|면|동)$/.test(part) ||
      ["서울","부산","대구","인천","광주","대전","울산","세종","경기","강원","충북","충남","전북","전남","경북","경남","제주"].includes(part));
  const region = area.join(" ") || resolveTripMunicipality(trip) || (trip.province !== "기타" && trip.province);
  const query = [region, name].filter(Boolean).join(" ");
  return query.length < 2 ? query + " 사진" : query.slice(0, 100);
}

// 구글 사진은 장소 자체의 좌표만 보낸다.
function placePhotoPath(trip, place) {
  if (!isOverseasTrip(trip)) return null;
  const name = String(place?.place || place?.name || "").trim().slice(0, 100);
  const area = photoArea(trip, place).slice(0, 60);
  // 서버 검색어는 두 글자부터라 한 글자 이름에는 여행지를 붙인다.
  const params = new URLSearchParams({ provider: "google", q: name.length < 2 ? `${name} ${area}`.trim() : name });
  const region = searchRegion(trip);
  if (region) params.set("region", region);
  if (valid(place?.position)) {
    params.set("lat", String(place.position[0]));
    params.set("lng", String(place.position[1]));
  }
  if (area) params.set("area", area);
  params.set("photo", "1");
  const placeId = googlePlaceId(trip, place);
  if (placeId) params.set("placeId", placeId);
  return "/api/places/search?" + params.toString();
}

function municipalityOptions(province, scope = "domestic") {
  if (province === "일본") return japan.cities;
  return scope === "overseas" ? [] : MUNICIPALITIES[province] || [];
}
function filterMunicipalities(province, scope, query = "") {
  const normalize = (text) => String(text || "").toLowerCase().replace(/\s+/g, "");
  const keyword = normalize(query);
  if (province === "일본") return japan.destinations.filter(d => japan.matchesJapan(d, query)).map(d => d.city);
  const options = municipalityOptions(province, scope);
  return !keyword ? options : options.filter((city) =>
    normalize(city).includes(keyword) || normalize(province + city).includes(keyword)
  );
}
function isMunicipalityName(name, municipality) {
  if (japan.cities.includes(municipality)) return japan.japanDestination({ province: "일본", name })?.city === municipality;
  return !!municipality && [municipality, areaBaseName(municipality)].includes(String(name || "").trim());
}
function changeTripRegion(values, province, scope = values.scope || "domestic") {
  if (province === values.province && scope === (values.scope || "domestic"))
    return { province, scope };
  return {
    province,
    scope,
    municipality: "",
    name: isMunicipalityName(values.name, values.municipality) ? "" : values.name,
  };
}
function changeTripMunicipality(values, municipality) {
  const next = municipalityOptions(values.province, values.scope).includes(municipality) ? municipality : "";
  const name = String(values.name || "").trim();
  const automaticName = !name || isMunicipalityName(name, values.municipality);
  const label = values.province === "일본" ? next : areaBaseName(next);
  return { municipality: next, name: automaticName ? label : values.name };
}
function resolveTripMunicipality(values) {
  if (values.province === "일본") return japan.japanDestination(values)?.city || "";
  const options = municipalityOptions(values.province, values.scope);
  if (options.includes(values.municipality)) return values.municipality;
  return options.length ? inferMunicipality(values.name, values.province) : "";
}

const DOMESTIC_TRANSPORTS = [
  { key: "lf", label: "LF 쏘나타" },
  { key: "bus", label: "고속버스" },
  { key: "train", label: "기차" },
];
const DOMESTIC_TRANSPORT_KEYS = new Set(DOMESTIC_TRANSPORTS.map(x => x.key));
// LF 쏘나타 이전 완료된 국내 여행의 지역별 이동 수단 순서를 기본 추천값으로 사용한다.
// 사용자가 basic.transport를 직접 저장하면 항상 그 값을 우선한다.
const PAST_TRIP_TRANSPORTS = {
  보령: ["bus"],
  광주: ["train"],
  전주: ["bus"],
  서울: ["bus", "bus", "bus", "bus"],
  창원: ["bus"],
  순천: ["train"],
  군산: ["bus"],
  대전: ["bus"],
  대구: ["bus"],
  여수: ["train", "train"],
};

function domesticAreaName(trip) {
  const province = String(trip?.province || "").trim();
  const municipality = resolveTripMunicipality(trip || {});
  if (municipality) return areaBaseName(municipality);
  if (province && province !== "기타") return province;
  return areaBaseName(String(trip?.name || "").trim());
}

function isDomesticLandTrip(trip) {
  if (!trip || isOverseasTrip(trip)) return false;
  const province = String(trip.province || "").trim();
  if (province === "제주") return false;
  if (resolveTripMunicipality(trip) === "울릉군") return false;
  return true;
}

// 한 번 빌린 차량은 방문 순서와 무관하게 해당 여행에만 표시한다.
function isYeosuRental(trip) {
  return isDomesticLandTrip(trip) && domesticAreaName(trip) === "여수"
    && String(trip.basic?.travelDate || "").startsWith("2025-");
}

function resolveDomesticTransport(trip, allTrips) {
  const saved = trip?.basic?.transport;
  if (DOMESTIC_TRANSPORT_KEYS.has(saved)) return { value: saved, auto: false };
  if (!isDomesticLandTrip(trip) || !isTripCompleted(trip)) return { value: "lf", auto: false };
  if (isYeosuRental(trip)) return { value: "cn7", auto: saved !== "cn7" };
  const area = domesticAreaName(trip);
  const plan = Object.hasOwn(PAST_TRIP_TRANSPORTS, area) ? PAST_TRIP_TRANSPORTS[area] : null;
  if (!plan) return { value: "lf", auto: false };
  if (Array.isArray(allTrips) && allTrips.length) {
    const sameCity = allTrips
      .filter(t => t && isDomesticLandTrip(t) && isTripCompleted(t) && domesticAreaName(t) === area)
      .sort((a, b) => String(a.basic?.travelDate || "9999").localeCompare(String(b.basic?.travelDate || "9999"))
        || String(a.id || "").localeCompare(String(b.id || "")));
    const idx = sameCity.findIndex(t => (trip.id && t.id === trip.id) || t === trip);
    const picked = idx >= 0 ? plan[idx] : plan[0];
    return picked ? { value: picked, auto: true } : { value: "lf", auto: false };
  }
  return { value: plan[0], auto: true };
}

// 편집 중 들어온 사진과 일정은 유지하고 폼에서 입력한 필드만 갱신한다.
function tripFormPatch(current, values) {
  const { province, scope = "domestic", departure, status } = values;
  const municipality = resolveTripMunicipality(values);
  const basic = {
    ...current.basic, travelDate: values.date, departure, status,
    budget: Number(values.budget), people: Number(values.people),
  };
  if (province === "제주" && scope !== "overseas") {
    basic.jejuTransport = values.jejuTransport === "flight" ? "flight" : "ferry";
  } else {
    delete basic.jejuTransport;
  }
  if (scope !== "overseas" && province !== "제주" && municipality !== "울릉군") {
    if (DOMESTIC_TRANSPORT_KEYS.has(values.transport)) basic.transport = values.transport;
    else if (values.transport === "cn7" && isYeosuRental({ ...values, municipality, basic })) basic.transport = "cn7";
    else if (basic.transport === "cn7") delete basic.transport;
  } else {
    delete basic.transport;
  }
  const next = { name: values.name.trim(), province, scope, municipality, basic };
  if (tripCurrency(current)?.code !== tripCurrency(next)?.code) {
    delete basic.exchangeRate;
    delete basic.exchangeRateCurrency;
  }
  return next;
}

// 이동 수단과 국내·해외 분류는 별도로 판단한다.
function roadScene(trip, allTrips) {
  const province = String(trip?.province || "").trim();
  if (isOverseasTrip(trip)) {
    const japanCity = japan.japanDestination(trip);
    if (japanCity) return { kind: "flight", sign: japanCity.city };
    const named = province && province !== "기타" && province !== "기타 해외";
    return { kind: "flight", sign: named ? province : String(trip?.name || "").trim() };
  }
  const municipality = resolveTripMunicipality(trip || {});
  if (province === "제주") return { kind: trip.basic?.jejuTransport === "flight" ? "flight" : "ferry", sign: "제주" };
  if (municipality === "울릉군") return { kind: "ferry", sign: "울릉" };
  const area = municipality ? areaBaseName(municipality) : province !== "기타" ? province : "";
  const sign = area || String(trip?.name || "").trim();
  const { value: transport } = resolveDomesticTransport(trip, allTrips);
  if (transport === "bus") return { kind: "bus", sign };
  if (transport === "train") return { kind: "train", sign };
  if (transport === "cn7") return { kind: "tollgate", vehicle: "cn7", sign };
  return { kind: "tollgate", sign };
}

// 표에만 실제 출도착지를 사용한다. 배경 표지판은 여행 지역을 유지한다.
function ticketRoute(trip, scene = roadScene(trip)) {
  const fallback = { from: String(trip?.basic?.departure || "").trim(), to: scene.sign };
  if (scene.kind !== "flight" && scene.kind !== "ferry") return fallback;
  const flight = scene.kind === "flight";
  const suffix = flight
    ? /\s*(?:국제\s*|국내\s*)?공항(?:\s*(?:제?\d+\s*여객)?터미널.*|\s*\(.*\))?$/i
    : /\s*(?:(?:항\s*)?(?:(?:국제|연안)?\s*여객선?\s*터미널|선착장)|항구|항)$/;
  for (const day of trip.days || []) {
    const items = day.items || [];
    for (let i = 1; i < items.length; i++) {
      const a = items[i - 1], b = items[i];
      const leg = day.transfers?.find(t => t?.fromId === a.id && t?.toId === b.id);
      if (flight && leg?.mode !== "항공") continue;
      const names = [a, b].map(item => String(item.place || "").trim());
      if (!flight && !names.every(name => suffix.test(name) && !/공항|^..?$/.test(name))) continue;
      const [from, to] = names.map(name => name.replace(suffix, "").trim());
      if (from && to && from !== to) return { from, to };
    }
  }
  return fallback;
}

function dated(date) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) return false;
  const d = new Date(date + "T00:00:00Z");
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === date;
}
function offset(date, now = new Date()) {
  return dated(date)
    ? (Date.parse(date) -
        Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) /
        86400000
    : null;
}
function isTripCompleted(trip, now = new Date()) {
  if (!trip) return false;
  if (trip.basic?.status === "여행 완료") return true;
  const d = offset(trip.basic?.travelDate || "", now);
  if (d === null) return false;
  const dayCount = Math.max(1, trip.days?.length || 1);
  return d + dayCount <= 0;
}
// 여행 기간 중이면 오늘이 몇 번째 날인지(0부터) 돌려준다.
function tripTodayIndex(trip, now = new Date()) {
  if (!trip || trip.basic?.status === "여행 완료") return null;
  const d = offset(trip.basic?.travelDate || "", now);
  if (d === null) return null;
  const index = 0 - d;
  return index >= 0 && index < (trip.days?.length || 0) ? index : null;
}
// 시간이 30분 넘게 지난 일정은 지난 것이다. 시간이 없는 일정은 뒤의 일정 시간이 지났다면 함께 지난 것으로 본다.
function pastItems(items, now = new Date()) {
  const current = now.getHours() * 60 + now.getMinutes();
  const minutesOf = item => {
    const m = String(item?.time || "").trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const minutes = items.map(minutesOf);
  const past = value => value !== null && current - value > 30;
  const lastPast = minutes.reduce((last, value, i) => past(value) ? i : last, -1);
  return minutes.map((value, i) => value === null ? i <= lastPast : past(value));
}
function nextItineraryItem(items, now = new Date()) {
  const past = pastItems(items, now);
  return items.find((item, i) => item && !item.completed && !past[i]) || null;
}

// 삭제 되돌리기는 통째 복원 대신 지운 기록만 다시 넣어, 그사이 다른 기기·탭의 변경을 지킨다.
const entryKey = x => (typeof x?.id === "string" && x.id) || typeof x?.id === "number" ? "id:" + x.id : "json:" + JSON.stringify(x);
const legKey = x => x?.fromId + "|" + x?.toId;
function entryLists(trip) {
  const lists = [];
  (trip.days || []).forEach((day, i) => {
    lists.push({ kind: "items", at: i, list: day.items || [], key: entryKey, scope: "items" });
    lists.push({ kind: "transfers", at: i, list: day.transfers || [], key: legKey, scope: "transfers" });
  });
  for (const kind of ["candidates", "ledger"])
    for (const [name, list] of Object.entries(trip[kind] || {}))
      if (Array.isArray(list)) lists.push({ kind, at: name, list, key: entryKey, scope: kind + ":" + name });
  lists.push({ kind: "checklist", at: null, list: trip.checklist || [], key: entryKey, scope: "checklist" });
  return lists;
}
function entryCounts(lists) {
  const counts = new Map();
  for (const { list, key, scope } of lists)
    for (const value of list) {
      const id = scope + "/" + key(value);
      counts.set(id, (counts.get(id) || 0) + 1);
    }
  return counts;
}
const twinsOf = (trip, place) => savedPlaces(trip).filter(x => samePlace(x, place)).map(x => x.savedPlaceKey);
function removedEntries(before, after) {
  const beforeLists = entryLists(before), afterLists = entryLists(after);
  const kept = entryCounts(afterLists);
  const unmatched = new Map(kept);
  const stayed = beforeLists.map(source => source.list.map(() => false));
  const match = (n, i, available) => {
    const id = beforeLists[n].scope + "/" + beforeLists[n].key(beforeLists[n].list[i]);
    if (stayed[n][i] || !unmatched.get(id) || (available && !available.get(id))) return;
    unmatched.set(id, unmatched.get(id) - 1);
    if (available) available.set(id, available.get(id) - 1);
    stayed[n][i] = true;
  };
  // 같은 자리에 남은 기록부터 짝지어, 번호가 겹치는 옛 기록도 지운 쪽을 정확히 고른다.
  beforeLists.forEach((source, n) => {
    const here = entryCounts(afterLists.filter(x => x.kind === source.kind && x.at === source.at));
    const rest = new Set(afterLists.filter(x => x.kind === source.kind && x.at === source.at).flatMap(x => x.list));
    source.list.forEach((value, i) => { if (rest.has(value)) match(n, i, here); });
    source.list.forEach((value, i) => match(n, i, here));
  });
  beforeLists.forEach((source, n) => source.list.forEach((value, i) => match(n, i)));
  return beforeLists.flatMap((source, n) => source.list.flatMap((value, i) => stayed[n][i] ? [] : [{
    kind: source.kind, at: source.at, value, previous: source.list.slice(0, i).map(source.key),
    kept: kept.get(source.scope + "/" + source.key(value)) || 0,
    ...(source.kind === "candidates" ? { twins: twinsOf(after, value) } : {}),
  }]));
}
function restoreEntries(trip, removed) {
  let next = trip;
  const seen = new Map(), returned = new Set();
  for (const { kind, at, value, previous, kept, twins } of removed || []) {
    const key = kind === "transfers" ? legKey : entryKey;
    const scope = kind === "candidates" || kind === "ledger" ? kind + ":" + at : kind;
    const id = scope + "/" + key(value);
    // 지운 뒤 남아 있던 수와 앞서 되돌린 수보다 많이 있으면 이미 돌아온 기록이다.
    const expected = kept + (seen.get(id) || 0);
    seen.set(id, (seen.get(id) || 0) + 1);
    if ((entryCounts(entryLists(next)).get(id) || 0) > expected) continue;
    if (kind === "candidates") {
      // 지운 뒤 일정에 넣어 새 번호로 다시 저장된 같은 장소가 있으면 두 번 넣지 않는다.
      if (twinsOf(next, value).some(k => !twins.includes(k) && !returned.has(k))) continue;
      returned.add(at + ":" + value.id);
    }
    const insert = list => {
      let position = 0;
      for (let i = previous.length - 1; i >= 0; i--) {
        const found = list.map(key).lastIndexOf(previous[i]);
        if (found >= 0) { position = found + 1; break; }
      }
      return [...list.slice(0, position), value, ...list.slice(position)];
    };
    if (kind === "items" || kind === "transfers") {
      const days = next.days || [];
      if (!days.length) continue;
      // 이동 설정의 두 일정이 함께 옮겨졌다면 그 날로 따라간다.
      const together = kind === "transfers"
        ? days.findIndex(d => [value.fromId, value.toId].every(x => (d.items || []).some(item => item.id === x))) : -1;
      const target = together >= 0 ? together : Math.min(at, days.length - 1);
      next = { ...next, days: days.map((d, i) => i === target ? { ...d, [kind]: insert(d[kind] || []) } : d) };
    } else if (kind === "checklist") {
      next = { ...next, checklist: insert(next.checklist || []) };
    } else {
      next = { ...next, [kind]: { ...next[kind], [at]: insert(next[kind]?.[at] || []) } };
    }
  }
  return next;
}

function total(t) {
  return Object.values(t.ledger)
    .flat()
    .reduce((n, x) => n + Number(x.amount), 0);
}
function create(name, province, count, municipality) {
  const t = createDestination(name, makeId(), province, municipality);
  t.days = Array.from({ length: count }, () => createEmptyDay());
  t.ledger = Object.fromEntries(t.days.map((_, i) => ["day" + (i + 1), []]));
  return t;
}
// 발자취 방문 기록에 사진을 담을 때 쓰는 여행. 두 기기에서 따로 만들어도 하나로 합쳐지게 번호를 기록에서 정한다.
const visitTripId = (cityId, visit) => `visit-${cityId}-${visit.id || visit.date}`;
const isVisitTrip = (trip) => String(trip?.id).startsWith("visit-");
// 발자취의 "도:시/군" 번호에서 여행의 지역과 기본 이름을 정한다.
function cityTripParts(cityId) {
  const [province = "", city = ""] = String(cityId).split(":");
  return { province, name: formatVisitCityName(city, province) || province, municipality: city === province ? "" : city };
}
function createVisitTrip(cityId, visit) {
  const { province, name, municipality } = cityTripParts(cityId);
  const date = dated(visit.date || "") ? visit.date : "";
  const nights = date && dated(visit.endDate || "") ? (Date.parse(visit.endDate) - Date.parse(date)) / 86400000 : 0;
  const count = Math.min(31, Math.max(1, nights + 1));
  const trip = create(name, province, count, municipality);
  const spots = (Array.isArray(visit.spots) ? visit.spots : []).filter(Boolean);
  const isFuture = !!(date && offset(date) > 0);
  return {
    ...trip,
    id: visitTripId(cityId, visit),
    province: OVERSEAS_AREAS.includes(province) ? province : trip.province,
    scope: OVERSEAS_AREAS.includes(province) ? "overseas" : "domestic",
    basic: {
      ...trip.basic,
      status: isFuture ? "계획 중" : "여행 완료",
      travelDate: date,
      memo: [spots.length ? "다녀온 곳: " + spots.join(", ") : "", visit.note || ""].filter(Boolean).join("\n"),
    },
    checklist: [],
  };
}
// 발자취에서 만드는 예정 여행. "새 여행" 폼을 기본값 그대로 저장한 것과 같게 만든다.
function createPlannedTrip(cityId, { name, date = "", endDate = "", spots = [], note = "" } = {}) {
  const parts = cityTripParts(cityId);
  const { province } = parts;
  const start = dated(date) ? date : "";
  const nights = start && dated(endDate) ? (Date.parse(endDate) - Date.parse(start)) / 86400000 : 0;
  const count = start ? Math.min(14, Math.max(1, nights + 1)) : 2;
  const title = String(name || "").trim() || parts.name;
  const trip = create(title, province, count, parts.municipality);
  // 국내 시/도 목록에 없는 지역(프랑스 등)은 create가 "기타"로 바꾸므로 해외로 본다.
  const foreign = OVERSEAS_AREAS.includes(province) || (trip.province === "기타" && province !== "기타");
  const patch = tripFormPatch(trip, {
    name: title, province, scope: foreign ? "overseas" : "domestic", municipality: parts.municipality,
    date: start, status: "계획 중", budget: "0", people: "2", departure: "전주", transport: "lf",
  });
  const wanted = spots.filter(Boolean);
  return {
    ...trip,
    ...patch,
    // 도도부현처럼 시/군 목록에 없는 곳도 누른 지역의 발자취에 남긴다.
    municipality: patch.municipality || parts.municipality,
    basic: {
      ...patch.basic,
      memo: [wanted.length ? "가고 싶은 곳: " + wanted.join(", ") : "", note].filter(Boolean).join("\n"),
    },
  };
}
// 이미 같은 날 같은 곳의 여행이 있으면 새로 만들지 않고 그 여행을 쓴다.
function findVisitTrip(trips, cityId, visit) {
  const wanted = createVisitTrip(cityId, visit);
  return trips.find((t) => t.id === wanted.id) || trips.find((t) =>
    wanted.basic.travelDate && t.basic?.travelDate === wanted.basic.travelDate && t.province === wanted.province &&
    (t.name === wanted.name || (!!wanted.municipality && t.municipality === wanted.municipality)));
}
function merge(local, remote) {
  if (!remote?.destinations?.length || remote.version !== 7)
    throw Error("기존 앱의 버전 7 데이터가 필요해요.");
  const imported = remote.destinations
    .map((t) => {
      if (
        !t.id ||
        !t.name ||
        !t.basic ||
        !t.days?.length ||
        !t.days.every((d) => Array.isArray(d.items)) ||
        !Array.isArray(t.checklist) ||
        !t.ledger ||
        !t.candidates
      )
        throw Error("읽을 수 없는 여행이 있어요.");
      return { ...t, id: "legacy-" + t.id };
    })
    .filter((t) => !local.destinations.some((x) => x.id === t.id));
  return {
    ...local,
    selectedId: imported[0]?.id || local.selectedId,
    destinations: [...imported, ...local.destinations],
  };
}
function reorderDay(day, id, target) {
  const from = day.items.findIndex((item) => item.id === id);
  if (from < 0 || !Number.isInteger(target)) return day;
  const to = Math.max(0, Math.min(day.items.length - 1, target));
  if (from === to) return day;
  const items = [...day.items];
  items.splice(to, 0, items.splice(from, 1)[0]);
  // Transfer settings belong to endpoint IDs. Non-adjacent pairs stay stored
  // without being displayed, so restoring an order also restores its settings.
  return { ...day, items };
}

// 지출 당시의 이름을 보관해 장소가 삭제되더라도 내역을 유지한다.
function checklistLines(text) {
  return text.split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean);
}

function manualPlaceValues(values, place) {
  if (place === values.place) return { ...values, manualPlace: true };
  const next = { ...values, place, manualPlace: true, position: null, address: "", source: "", sourceLink: "", savedPlaceKey: "" };
  delete next.googlePlace;
  return next;
}

function expenseWithPlace(values, name) {
  const expensePlace = String(name || "").trim();
  const title = !values.title?.trim() || values.title === values.expensePlace
    ? expensePlace || values.title : values.title;
  return { ...values, title, expensePlace };
}
const placeCategoryOrder = ["관광", "산책", "식사", "카페", "간식", "술집", "집", "숙소", "편의점", "쇼핑", "교통", "이동", "기타"];
const PLACE_KINDS = placeCategoryOrder;
const LEGACY_PLACE_TYPES = { restaurants: "식사", cafes: "카페", lodgings: "숙소" };
function savedPlaces(trip) {
  return Object.entries(trip.candidates || {}).flatMap(([group, entries]) =>
    Array.isArray(entries) ? entries.filter(x => x && x.id && x.name).map(x => ({
      ...x,
      type: PLACE_KINDS.includes(x.type) ? x.type : Object.hasOwn(LEGACY_PLACE_TYPES, group) ? LEGACY_PLACE_TYPES[group] : "관광",
      candidateGroup: group,
      savedPlaceKey: group + ":" + x.id,
    })) : []
  );
}
function candidateFields(place) {
  const googlePlace = place.googlePlace || searchedGooglePlace(place);
  return {
    ...(googlePlace ? { googlePlace } : {}),
    place: place.name || "",
    type: PLACE_KINDS.includes(place.type) ? place.type : "관광",
    address: place.address || "",
    memo: place.memo || "",
    position: Array.isArray(place.position) ? place.position : null,
    source: place.source || "",
    sourceLink: place.link || place.sourceLink || "",
    manualPlace: !!place.manualPlace || (!!place.savedPlaceKey && !place.source && !place.position && !place.address),
    savedPlaceKey: place.savedPlaceKey || "",
  };
}
function saveCandidate(trip, values, original) {
  const group = original?.candidateGroup || "places";
  const candidates = trip.candidates || {};
  const entries = Array.isArray(candidates[group]) ? candidates[group] : [];
  const id = original?.id || makeId();
  const { candidateGroup, savedPlaceKey, place, sourceLink, ...metadata } = original || {};
  const record = {
    ...metadata,
    id,
    name: values.place.trim(),
    type: values.type,
    address: values.address || "",
    memo: values.memo || "",
    position: Array.isArray(values.position) ? values.position : null,
    source: values.source || "",
    link: values.sourceLink || "",
    manualPlace: !!values.manualPlace,
    ...(values.googlePlace ? { googlePlace: values.googlePlace } : {}),
  };
  return {
    ...candidates,
    [group]: original ? entries.map(x => x.id === id ? record : x) : [...entries, record],
  };
}
function locationChanged(original, values) {
  return !original || original.name.trim() !== values.place.trim() ||
    (original.address || "") !== (values.address || "") ||
    original.position?.[0] !== values.position?.[0] || original.position?.[1] !== values.position?.[1];
}
function duplicatePlace(places, values, original) {
  return locationChanged(original, values) && places.some(candidate =>
    candidate.savedPlaceKey !== original?.savedPlaceKey &&
    samePlace(candidate, { name: values.place, address: values.address, position: values.position }));
}
// 장소 자체를 고칠 때 연결된 방문의 시간·메모·완료 여부는 따로 유지한다.
function placeChanges(trip, values, original) {
  const candidates = saveCandidate(trip, values, original);
  if (!original?.savedPlaceKey) return { candidates };
  const updated = savedPlaces({ candidates }).find(p => p.savedPlaceKey === original.savedPlaceKey);
  if (!updated) return { candidates };
  const moved = locationChanged(original, values);
  if (!moved && original.type === updated.type) return { candidates };
  const fields = moved ? candidateFields(updated) : {};
  delete fields.memo;
  const days = trip.days.map(day => {
    if (!day.items.some(item => item.savedPlaceKey === original.savedPlaceKey)) return day;
    return { ...day, items: day.items.map(item => {
      if (item.savedPlaceKey !== original.savedPlaceKey) return item;
      return { ...item, ...fields, type: item.type === original.type ? updated.type : item.type };
    }) };
  });
  return { candidates, days };
}
// 대표 사진만 바꾼다. 장소가 없어졌으면 여행을 그대로 돌려준다. 빈 값은 자동으로 고르기다.
function setPlaceCover(trip, savedPlaceKey, cover) {
  const place = savedPlaces(trip).find(x => x.savedPlaceKey === savedPlaceKey);
  if (!place) return trip;
  const group = place.candidateGroup;
  const list = trip.candidates[group].map(x => {
    if (x?.id !== place.id) return x;
    // 값을 지우면 손대지 않은 샘플 여행과 같아져 동기화가 이전 사진을 되살리므로, 자동으로 되돌린 기록을 남긴다.
    return cover || x.cover ? { ...x, cover: cover || "auto" } : x;
  });
  return { ...trip, candidates: { ...trip.candidates, [group]: list } };
}
// 구글 장소 번호만 저장한다. 지금 맞는 번호를 다른 이름으로 찾은 번호가 덮지 않는다.
function setGooglePlace(trip, savedPlaceKey, googlePlace) {
  const place = savedPlaces(trip).find(x => x.savedPlaceKey === savedPlaceKey);
  if (!place || !GOOGLE_PLACE_ID.test(googlePlace.id)) return trip;
  if (place.googlePlace?.id === googlePlace.id && place.googlePlace.key === googlePlace.key) return trip;
  if (googlePlaceId(trip, place) && googlePlace.key !== googlePlaceKey(trip, place)) return trip;
  const group = place.candidateGroup;
  const list = trip.candidates[group].map(x => x?.id === place.id ? { ...x, googlePlace } : x);
  return { ...trip, candidates: { ...trip.candidates, [group]: list } };
}
// 사진을 받은 뒤의 기록(이 기기 횟수와 장소 번호)을 한 번에 반영한다.
function applyPhotoRecord(state, { tripId, savedPlaceKey, googlePlace, use }) {
  const next = use ? setPhotoUse(state, tripId, use.deviceId, use.month, use.own) : state;
  const target = next.destinations.find(x => x.id === tripId);
  if (!target || !savedPlaceKey || !googlePlace) return next;
  const updated = setGooglePlace(target, savedPlaceKey, googlePlace);
  return updated === target ? next : { ...next, destinations: next.destinations.map(x => x === target ? updated : x) };
}
function removeCandidate(trip, candidate) {
  const group = candidate.candidateGroup;
  const candidates = trip.candidates || {};
  return { ...candidates, [group]: (candidates[group] || []).filter(x => x.id !== candidate.id) };
}
function savedPlaceDays(trip, candidate) {
  return trip.days.flatMap((day, i) =>
    day.items.some(x => x.savedPlaceKey === candidate.savedPlaceKey) ? [i + 1] : []
  );
}
// 선택 후 다른 기기에서 일정에 추가한 장소도 삭제하지 않는다.
function removeSelectedPlaces(trip, keys) {
  const removable = new Set(keys);
  for (const day of trip.days) for (const item of day.items) removable.delete(item.savedPlaceKey);
  const candidates = { ...trip.candidates };
  for (const [group, list] of Object.entries(candidates)) {
    if (!Array.isArray(list)) continue;
    const kept = list.filter(p => !p || !removable.has(group + ":" + p.id));
    if (kept.length !== list.length) candidates[group] = kept;
  }
  return { candidates };
}
function removeSelectedItems(trip, day, ids) {
  const selected = new Set(ids);
  return { days: trip.days.map((d, i) => i === day
    ? { ...d, items: d.items.filter(item => !selected.has(item.id)) }
    : d) };
}
function formatTransferMinutes(value) {
  const raw = String(value ?? "").trim();
  if (!/^\d{1,4}(?:\s*[~-]\s*\d{1,4})?$/.test(raw)) return raw;
  const parts = raw.split(/[~-]/).map(Number);
  if (parts.every(n => n < 60)) return parts.join("~") + "분";
  return parts.map(n => {
    const hours = Math.floor(n / 60);
    const minutes = n % 60;
    if (!hours) return minutes + "분";
    return hours + "시간" + (minutes ? " " + minutes + "분" : "");
  }).join("~");
}

function sortItemsByTime(items) {
  const parseMin = (t) => {
    const m = String(t || "").trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : Infinity;
  };
  return [...items].sort((a, b) => parseMin(a?.time) - parseMin(b?.time));
}
// 직접 옮긴 일정의 상대 순서는 '시간순 정렬'을 누를 때까지 유지한다.
function scheduleItem(items, item, original) {
  const next = original ? items.map(x => x.id === original.id ? item : x) : [...items, item];
  if (!item.time || item.time === original?.time) return next;
  if (sortItemsByTime(items).some((x, i) => x !== items[i])) return next;
  return sortItemsByTime(next);
}
function appendItineraryItem(days, target, item) {
  if (!Number.isInteger(target) || target < 0 || target >= days.length) return days;
  // 추가 버튼이 연달아 눌려도 같은 일정은 한 번만 넣는다.
  if (item.id && days.some(d => d.items.some(x => x.id === item.id))) return days;
  return days.map((d, i) => {
    if (i !== target) return d;
    return { ...d, items: scheduleItem(d.items, item) };
  });
}
// 일정을 고치면서 필요하면 다른 일차로 옮긴다. 원래 날에서 빼는 일과 새 날에 넣는 일을 한 번에 한다.
function updateItineraryItem(days, source, target, item) {
  const original = days[source]?.items.find(x => x.id === item.id);
  if (!original || !days[target]) return days;
  if (source === target)
    return days.map((d, i) => i === source ? { ...d, items: scheduleItem(d.items, item, original) } : d);
  // 이동 정보는 두 일정이 같은 날에 모이면 따라가고, 아니면 되돌릴 때 다시 쓰도록 원래 날에 둔다.
  const there = new Set(days[target].items.map(x => x.id));
  const pair = v => v.fromId + "|" + v.toId;
  const follows = v => (v?.fromId === item.id && there.has(v.toId)) || (v?.toId === item.id && there.has(v.fromId));
  const legs = new Map();
  for (const i of [source, ...days.keys()])
    if (i !== target) for (const v of days[i].transfers || []) if (follows(v) && !legs.has(pair(v))) legs.set(pair(v), v);
  return days.map((d, i) => {
    const next = { ...d };
    if (i === source) next.items = d.items.filter(x => x.id !== item.id);
    // 기기 간 병합으로 옮길 날에 같은 일정이 이미 있으면 하나로 합친다.
    if (i === target) next.items = scheduleItem(d.items, item, d.items.find(x => x.id === item.id));
    if (legs.size && (i === target || d.transfers?.some(follows)))
      next.transfers = i === target
        ? [...(d.transfers || []).filter(v => !legs.has(pair(v))), ...legs.values()]
        : d.transfers.filter(v => !follows(v));
    return i === source || i === target || next.transfers !== d.transfers ? next : d;
  });
}


function samePlace(a, b) {
  const normalize = value => String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!normalize(a.name) || normalize(a.name) !== normalize(b.name)) return false;
  if (valid(a.position) && valid(b.position)) {
    return Math.abs(a.position[0] - b.position[0]) < 0.0005 &&
      Math.abs(a.position[1] - b.position[1]) < 0.0005;
  }
  if (a.address && b.address) return normalize(a.address) === normalize(b.address);
  return true;
}
// Keep the place collection independently of the itinerary, and link scheduled
// copies by a stable candidate key. Removing a day item returns its place to candidates.
function syncScheduledPlaces(trip) {
  let candidates = trip.candidates || {};
  let places = savedPlaces(trip);
  const days = trip.days.map(day => {
    const items = day.items.map(item => {
      if (typeof item.place !== "string" || !item.place.trim()) return item;
      const position = locationOf(trip, item) || null;
      const match = {name: item.place, address: item.address, position};
      const matches = places.filter(c => samePlace(c, match));
      let candidate = places.find(c => c.savedPlaceKey === item.savedPlaceKey) ||
        (matches.length >= 1 ? matches[0] : undefined);
      if (!candidate) {
        candidates = saveCandidate({candidates}, {...item, position, type: PLACE_KINDS.includes(item.type) ? item.type : "기타"});
        places = savedPlaces({candidates});
        // Other legacy buckets can follow the primary "places" bucket.
        const added = candidates.places[candidates.places.length - 1];
        candidate = places.find(c => c.candidateGroup === "places" && c.id === added.id);
      } else if (!candidate.name.trim() || (!valid(candidate.position) && position) || (!candidate.address && item.address)) {
        candidates = saveCandidate({candidates}, {
          ...candidateFields(candidate), place: candidate.name.trim() || item.place,
          position: valid(candidate.position) ? candidate.position : position,
          address: candidate.address || item.address, source: candidate.source || item.source,
          sourceLink: candidate.link || item.sourceLink,
        }, candidate);
        places = savedPlaces({candidates});
        candidate = places.find(c => c.savedPlaceKey === candidate.savedPlaceKey);
      }
      const improved = !position && valid(candidate.position) ? {position:candidate.position,address:item.address || candidate.address || ""} : {};
      return item.savedPlaceKey === candidate.savedPlaceKey && !Object.keys(improved).length ? item : {...item, ...improved, savedPlaceKey: candidate.savedPlaceKey};
    });
    return items.every((item, i) => item === day.items[i]) ? day : {...day, items};
  });
  return candidates === trip.candidates && days.every((d,i) => d === trip.days[i]) ? trip : {...trip, candidates, days};
}
function syncStatePlaces(state) {
  if (!state) return state;
  const destinations = state.destinations.map(syncScheduledPlaces);
  return destinations.every((trip, i) => trip === state.destinations[i]) ? state : {...state, destinations};
}
function candidatePins(trip) {
  return savedPlaces(trip).filter(c => valid(c.position) && savedPlaceDays(trip,c).length === 0)
    .map(c => ({id:c.savedPlaceKey,p:c.position,title:c.name,type:c.type}));
}

function formatVisitCityName(city, province = "") {
  const raw = String(city || "").trim();
  if (!raw) return String(province || "").trim();
  if (raw === "도쿄도") return "도쿄";
  if (raw === "홋카이도") return "홋카이도";
  if (province && isOverseasTrip({ province })) return raw.replace(/(현|부)$/, "") || raw;
  if (!province && /(현|부)$/.test(raw)) return raw.replace(/(현|부)$/, "") || raw;
  return raw.replace(/(시|군)$/, "") || raw;
}

// 주간 달력 한 줄(7칸)에 걸치는 여행을 연속 막대 레인으로 배치한다.
// 여러 날 여행은 날짜 칸을 가로질러 표시해 좁은 모바일 칸에서도 이름이 잘리지 않게 한다.
function layoutCalendarWeek(weekCells, events) {
  const firstIdx = weekCells.findIndex(Boolean);
  let lastIdx = -1;
  for (let i = weekCells.length - 1; i >= 0; i--) {
    if (weekCells[i]) { lastIdx = i; break; }
  }
  if (firstIdx < 0 || lastIdx < 0) return [];
  const weekStart = weekCells[firstIdx];
  const weekEnd = weekCells[lastIdx];
  const segments = [];
  for (const ev of events || []) {
    if (!ev?.start || !ev?.end || ev.end < weekStart || ev.start > weekEnd) continue;
    let startCol = -1, endCol = -1;
    for (let i = 0; i < weekCells.length; i++) {
      const ymd = weekCells[i];
      if (!ymd || ymd < ev.start || ymd > ev.end) continue;
      if (startCol < 0) startCol = i;
      endCol = i;
    }
    if (startCol < 0) continue;
    segments.push({
      event: ev,
      startCol,
      endCol,
      span: endCol - startCol + 1,
      continuesLeft: ev.start < weekCells[startCol],
      continuesRight: ev.end > weekCells[endCol],
    });
  }
  // 시작 칸이 빠르고 기간이 긴 일정부터 위 레인에 배치한다.
  segments.sort((a, b) => a.startCol - b.startCol || b.span - a.span || String(a.event.id).localeCompare(String(b.event.id)));
  const lanes = [];
  for (const seg of segments) {
    let lane = lanes.find(l => l[l.length - 1].endCol < seg.startCol);
    if (!lane) {
      lane = [];
      lanes.push(lane);
    }
    lane.push(seg);
  }
  return lanes;
}

module.exports = { naverImageQuery, DOMESTIC_TRANSPORTS, isDomesticLandTrip, resolveDomesticTransport, formatVisitCityName, layoutCalendarWeek, checklistLines, manualPlaceValues, tripTodayIndex, pastItems, nextItineraryItem, removedEntries, restoreEntries, ticketRoute, expenseWithPlace, formatTransferMinutes, removeSelectedPlaces, removeSelectedItems, duplicatePlace, placeChanges, scheduleItem, visitTripId, isVisitTrip, createVisitTrip, createPlannedTrip, findVisitTrip, samePlace, syncScheduledPlaces, syncStatePlaces, candidatePins, placeCategoryOrder, savedPlaces, candidateFields, saveCandidate, setPlaceCover, removeCandidate, savedPlaceDays, sortItemsByTime, appendItineraryItem, updateItineraryItem, dated, offset, isTripCompleted, total, create, merge, reorderDay, municipalityOptions, filterMunicipalities, changeTripRegion, changeTripMunicipality, resolveTripMunicipality, tripFormPatch, roadScene, OVERSEAS_AREAS, OVERSEAS_CURRENCIES, isOverseasTrip, tripCurrency, krwToForeign, foreignToKrw, formatForeignMoney, formatRateLabel, placeSearchProvider, placeSearchPath, placePhotoPath, googlePlaceKey, googlePlaceId, setGooglePlace, applyPhotoRecord };
