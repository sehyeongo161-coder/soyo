const { createDestination, createEmptyDay, makeId, MUNICIPALITIES, areaBaseName, inferMunicipality } = require("./seed");

const { locationOf, valid } = require("./route");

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
  const rate = Number.isFinite(custom) && custom > 0 ? custom : base.defaultRate;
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
  기타큐슈: [33.8834, 130.8752],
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
  const name = String(trip.name || "").trim();
  for (const [city, coords] of Object.entries(OVERSEAS_CITY_CENTERS)) {
    if (name.includes(city)) return coords;
  }
  return null;
}
function placeSearchPath(trip, query) {
  const provider = placeSearchProvider(trip);
  const params = new URLSearchParams({ provider, q: query });
  if (provider === "google" && trip) {
    const region = OVERSEAS_REGION_CODES[trip.province];
    if (region) params.set("region", region);
    const center = tripSearchCenter(trip);
    if (center) {
      params.set("lat", String(center[0]));
      params.set("lng", String(center[1]));
    }
    const area = [trip.name, trip.province && trip.province !== "기타 해외" ? trip.province : ""]
      .map((s) => String(s || "").trim())
      .filter(Boolean)
      .join(" ");
    if (area) params.set("area", area);
  }
  return "/api/places/search?" + params.toString();
}

function municipalityOptions(province, scope = "domestic") {
  return scope === "overseas" ? [] : MUNICIPALITIES[province] || [];
}
function filterMunicipalities(province, scope, query = "") {
  const normalize = (text) => String(text || "").toLowerCase().replace(/\s+/g, "");
  const keyword = normalize(query);
  const options = municipalityOptions(province, scope);
  return !keyword ? options : options.filter((city) =>
    normalize(city).includes(keyword) || normalize(province + city).includes(keyword)
  );
}
function isMunicipalityName(name, municipality) {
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
  return { municipality: next, name: automaticName ? areaBaseName(next) : values.name };
}
function resolveTripMunicipality(values) {
  const options = municipalityOptions(values.province, values.scope);
  if (options.includes(values.municipality)) return values.municipality;
  return options.length ? inferMunicipality(values.name, values.province) : "";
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
function createVisitTrip(cityId, visit) {
  const [province = "", city = ""] = String(cityId).split(":");
  const date = dated(visit.date || "") ? visit.date : "";
  const nights = date && dated(visit.endDate || "") ? (Date.parse(visit.endDate) - Date.parse(date)) / 86400000 : 0;
  const count = Math.min(31, Math.max(1, nights + 1));
  const trip = create(city.replace(/(시|군)$/, "") || province, province, count, city === province ? "" : city);
  const spots = (Array.isArray(visit.spots) ? visit.spots : []).filter(Boolean);
  return {
    ...trip,
    id: visitTripId(cityId, visit),
    scope: "domestic",
    basic: {
      ...trip.basic,
      status: "여행 완료",
      travelDate: date,
      memo: [spots.length ? "다녀온 곳: " + spots.join(", ") : "", visit.note || ""].filter(Boolean).join("\n"),
    },
    checklist: [],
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

const PLACE_KINDS = ["이동", "관광", "산책", "카페", "식사", "숙소", "쇼핑", "기타"];
const LEGACY_PLACE_TYPES = { restaurants: "식사", cafes: "카페", lodgings: "숙소" };
function savedPlaces(trip) {
  return Object.entries(trip.candidates || {}).flatMap(([group, entries]) =>
    Array.isArray(entries) ? entries.filter(x => x && x.id && x.name).map(x => ({
      ...x,
      type: PLACE_KINDS.includes(x.type) ? x.type : LEGACY_PLACE_TYPES[group] || "관광",
      candidateGroup: group,
      savedPlaceKey: group + ":" + x.id,
    })) : []
  );
}
function candidateFields(place) {
  return {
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
  };
  return {
    ...candidates,
    [group]: original ? entries.map(x => x.id === id ? record : x) : [...entries, record],
  };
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
function sortItemsByTime(items) {
  const parseMin = (t) => {
    const m = String(t || "").trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : Infinity;
  };
  return [...items].sort((a, b) => parseMin(a?.time) - parseMin(b?.time));
}
function appendItineraryItem(days, target, item) {
  if (!Number.isInteger(target) || target < 0 || target >= days.length) return days;
  return days.map((d, i) => {
    if (i !== target) return d;
    const next = [...d.items, item];
    const hasTime = /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(item?.time || "").trim());
    return { ...d, items: hasTime ? sortItemsByTime(next) : next };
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
        (matches.length === 1 ? matches[0] : undefined);
      if (!candidate) {
        candidates = saveCandidate({candidates}, {...item, position, type: PLACE_KINDS.includes(item.type) ? item.type : "기타"});
        places = savedPlaces({candidates});
        // Other legacy buckets can follow the primary "places" bucket.
        const added = candidates.places[candidates.places.length - 1];
        candidate = places.find(c => c.candidateGroup === "places" && c.id === added.id);
      } else if ((!valid(candidate.position) && position) || (!candidate.address && item.address)) {
        candidates = saveCandidate({candidates}, {
          ...candidateFields(candidate), position: valid(candidate.position) ? candidate.position : position,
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

function decodeFirestoreValue(v) {
  if (!v || typeof v !== "object") return null;
  if ("nullValue" in v) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("booleanValue" in v) return Boolean(v.booleanValue);
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decodeFirestoreValue);
  if ("mapValue" in v) {
    const out = {};
    for (const [k, val] of Object.entries(v.mapValue.fields || {})) out[k] = decodeFirestoreValue(val);
    return out;
  }
  return null;
}

function decodeFirestoreDoc(docJson) {
  const out = {};
  for (const [k, val] of Object.entries(docJson?.fields || {})) out[k] = decodeFirestoreValue(val);
  return out;
}

function mapKitakyushuActivityType(type, title = "") {
  if (["plane", "bus", "train", "train-front", "ship"].includes(type)) return "이동";
  if (type === "utensils") return "식사";
  if (["coffee", "ice-cream"].includes(type)) return "카페";
  if (type === "shopping-bag") return "쇼핑";
  if (type === "heart" && /호텔|숙소|체크인|체크아웃/i.test(title)) return "숙소";
  return "관광";
}

function mapKitakyushuExpenseCat(type) {
  if (type === "plane") return "항공";
  if (["bus", "train", "train-front", "ship"].includes(type)) return "교통";
  if (type === "utensils") return "식비";
  if (["coffee", "ice-cream"].includes(type)) return "카페";
  if (type === "shopping-bag") return "쇼핑";
  if (type === "heart") return "숙소";
  return "기타";
}

function convertKitakyushuTrip(raw) {
  const parseArr = (v) => {
    if (Array.isArray(v)) return v;
    if (typeof v === "string") {
      try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch { return []; }
    }
    return [];
  };
  const tripDays = parseArr(raw?.tripData);
  const muckkit = parseArr(raw?.muckkitData);
  const checklistRaw = parseArr(raw?.checklistData);
  const ledgerRaw = parseArr(raw?.ledgerData);
  if (!tripDays.length) throw Error("기타큐슈 일정 데이터를 읽지 못했어요.");

  const days = tripDays.map((d, di) => ({
    items: (d.activities || []).map((a, ai) => {
      const title = String(a.title || "").trim() || `일정 ${ai + 1}`;
      const memo = [a.desc, a.memo].map((s) => String(s || "").trim()).filter(Boolean).join("\n");
      return {
        id: `kk-d${di + 1}-${a.id || ai + 1}`,
        time: /^\d{2}:\d{2}$/.test(String(a.time || "").trim()) ? String(a.time).trim() : "",
        place: title,
        type: mapKitakyushuActivityType(a.type, title),
        memo,
        sourceLink: typeof a.mapUrl === "string" && /^https?:\/\//.test(a.mapUrl) ? a.mapUrl : "",
        completed: true,
      };
    }),
    transfers: [],
  }));

  const places = muckkit
    .filter((m) => m && String(m.name || "").trim())
    .map((m, i) => ({
      id: `kk-m-${m.id || i + 1}`,
      name: String(m.name).trim(),
      type: m.category === "식당" ? "식사" : "카페",
      memo: Array.isArray(m.tags) ? m.tags.join(" · ") : String(m.tags || ""),
      link: typeof m.mapUrl === "string" && /^https?:\/\//.test(m.mapUrl) ? m.mapUrl : "",
    }));

  const checklist = checklistRaw
    .filter((c) => c && String(c.text || "").trim())
    .map((c, i) => ({
      id: `kk-c-${c.id || i + 1}`,
      text: String(c.text).trim(),
      checked: Boolean(c.checked),
    }));

  const ledger = { prep: [] };
  days.forEach((_, i) => { ledger[`day${i + 1}`] = []; });
  ledgerRaw.forEach((l, i) => {
    const rawAmt = Number(l.amount || 0);
    if (!Number.isFinite(rawAmt) || rawAmt <= 0) return;
    const isJpy = String(l.currency || "").toUpperCase() === "JPY";
    const krwAmount = isJpy ? Math.round(rawAmt * 9.5) : Math.round(rawAmt);
    const key = l.dayId === "all" || !ledger[`day${l.dayId}`] ? "prep" : `day${l.dayId}`;
    ledger[key].push({
      id: `kk-l-${l.id || i + 1}`,
      title: String(l.title || "지출").trim(),
      amount: krwAmount,
      category: mapKitakyushuExpenseCat(l.type),
      memo: isJpy ? `¥${rawAmt.toLocaleString("ko-KR")}` : "",
    });
  });

  const trip = createDestination("기타큐슈", "legacy-kitakyushu", "일본", "");
  return {
    ...trip,
    scope: "overseas",
    basic: {
      ...trip.basic,
      travelDate: "2026-06-28",
      departure: "인천",
      budget: 0,
      people: 2,
      status: "여행 완료",
    },
    days,
    checklist,
    ledger,
    candidates: { places },
    notes: "기타큐슈 앱에서 가져온 여행 기록",
  };
}

function normalizeLegacyCandidate(c) {
  if (!c || typeof c !== "object") return c;
  const parts = [
    c.description,
    c.feature,
    c.menu ? `메뉴: ${c.menu}` : "",
    c.hours ? `영업시간: ${c.hours}` : "",
    c.priceRange ? `가격대: ${c.priceRange}` : "",
    c.duration ? `소요: ${c.duration}` : "",
    c.memo,
  ]
    .map((s) => String(s || "").trim())
    .filter(Boolean);
  const memo = [...new Set(parts)].join("\n");
  const link = c.link || (typeof c.mapUrl === "string" && /^https?:\/\//.test(c.mapUrl) ? c.mapUrl : "");
  return {
    ...c,
    memo,
    ...(link ? { link } : {}),
  };
}

function normalizeLegacyCandidates(candidates) {
  const out = {};
  for (const [group, list] of Object.entries(candidates || {})) {
    out[group] = Array.isArray(list) ? list.map(normalizeLegacyCandidate) : [];
  }
  return out;
}

function mergeLegacyGurye(local, remote) {
  if (!remote?.destinations?.length || remote.version !== 7)
    throw Error("기존 앱의 버전 7 데이터가 필요해요.");
  const rawGurye = remote.destinations.find((d) => d.name === "구례");
  if (!rawGurye) throw Error("기존 앱에서 구례 여행을 찾지 못했어요.");
  const legacyId = "legacy-" + rawGurye.id;
  // 이미 가져온 여행에는 그 뒤에 고친 일정과 사진이 있으므로 덮어쓰지 않는다.
  if (local.destinations.some((x) => x.id === legacyId)) return { ...local, selectedId: legacyId };
  const cleaned = {
    ...rawGurye,
    id: legacyId,
    province: rawGurye.province || "전남",
    municipality: rawGurye.municipality || "구례군",
    basic: {
      ...rawGurye.basic,
      status: rawGurye.basic?.status === "후보" ? "여행 완료" : (rawGurye.basic?.status || "여행 완료"),
    },
    days: (rawGurye.days || []).map((d) => ({
      ...d,
      items: (d.items || []).map((it) => ({
        ...it,
        ...(it.mapUrl && !it.sourceLink && /^https?:\/\//.test(it.mapUrl) ? { sourceLink: it.mapUrl } : {}),
      })),
    })),
    candidates: normalizeLegacyCandidates(rawGurye.candidates),
  };
  // 이전에 일괄 가져오기된 legacy-destination-* 샘플들과, 경비·날짜 없는 기본 시드 구례를 정리해 구례가 딱 1개만 남게 함
  const rest = local.destinations.filter((x) => {
    if (x.photos?.length) return true;
    if (String(x.id).startsWith("legacy-destination-")) return false;
    if (x.name === "구례" && !x.basic?.travelDate && total(x) === 0) return false;
    return true;
  });
  return {
    ...local,
    selectedId: cleaned.id,
    destinations: [cleaned, ...rest],
  };
}

function mergeKitakyushu(local, raw) {
  const trip = convertKitakyushuTrip(raw);
  if (local.destinations.some((x) => x.id === trip.id)) return { ...local, selectedId: trip.id };
  return {
    ...local,
    selectedId: trip.id,
    destinations: [trip, ...local.destinations],
  };
}

module.exports = { visitTripId, isVisitTrip, createVisitTrip, findVisitTrip, samePlace, syncScheduledPlaces, syncStatePlaces, candidatePins, savedPlaces, candidateFields, saveCandidate, removeCandidate, savedPlaceDays, sortItemsByTime, appendItineraryItem, dated, offset, isTripCompleted, total, create, merge, decodeFirestoreDoc, convertKitakyushuTrip, mergeLegacyGurye, mergeKitakyushu, reorderDay, municipalityOptions, filterMunicipalities, changeTripRegion, changeTripMunicipality, resolveTripMunicipality, OVERSEAS_AREAS, OVERSEAS_CURRENCIES, isOverseasTrip, tripCurrency, krwToForeign, foreignToKrw, formatForeignMoney, formatRateLabel, placeSearchProvider, placeSearchPath };
