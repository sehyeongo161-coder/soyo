const mapData = require("./koreaCitiesMap.json");
const { prefectures } = require("./japan");
const { isTripCompleted, visitTripId, findVisitTrip, isOverseasTrip, OVERSEAS_AREAS, offset, resolveTripMunicipality } = require("./model");

const METRO_PROVINCES = new Set([
  "서울",
  "인천",
  "대전",
  "세종",
  "광주",
  "대구",
  "울산",
  "부산",
]);

const REGION_GROUPS = [
  { id: "전국", provinces: null },
  { id: "수도권", provinces: ["서울", "인천", "경기"] },
  { id: "강원권", provinces: ["강원"] },
  { id: "충청권", provinces: ["대전", "세종", "충북", "충남"] },
  { id: "전라권", provinces: ["광주", "전북", "전남"] },
  { id: "경상권", provinces: ["대구", "부산", "울산", "경북", "경남"] },
  { id: "제주", provinces: ["제주"] },
];

function regionGroupOf(province) {
  const found = REGION_GROUPS.find(
    (g) => g.provinces && g.provinces.includes(province),
  );
  return found ? found.id : "전국";
}

function stripUnit(name) {
  return String(name || "")
    .trim()
    .replace(/(특별시|광역시|특별자치시|특별자치도|시|군)$/, "");
}

function matchesCityToken(text, cityName) {
  const base = stripUnit(cityName);
  if (!base) return false;
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // 앞뒤가 문자열 끝·공백·구분자이거나 시/군이 붙는 경우만 매칭해 "여주인공" 같은 부분 문자열 오인을 막는다.
  const re = new RegExp(`(?:^|[\\s·,/\\-()\\[\\]])${escaped}(?:시|군)?(?:$|[\\s·,/\\-()\\[\\]])`);
  return re.test(text);
}

function matchTripCityId(trip) {
  if (!trip || !trip.province) return null;
  const prov = trip.province;
  if (METRO_PROVINCES.has(prov)) return `${prov}:${prov}`;

  const provCities = mapData.cities.filter((c) => c.province === prov);
  if (!provCities.length) return null;

  const muni = String(trip.municipality || "").trim();
  if (muni) {
    const exact = provCities.find(
      (c) => c.city === muni || stripUnit(c.city) === stripUnit(muni),
    );
    if (exact) return exact.id;
  }

  const tripName = String(trip.name || "").trim();
  if (tripName) {
    const byName = provCities.find((c) => matchesCityToken(tripName, c.city));
    if (byName) return byName.id;
  }

  return null;
}

function isFutureVisit(visit) {
  const d = typeof visit?.date === "string" ? visit.date.trim() : "";
  if (!d) return false;
  const delta = offset(d);
  return delta !== null && delta > 0;
}

function getCityVisits(entry) {
  if (!entry || typeof entry !== "object") return [];
  if (Array.isArray(entry.visits)) {
    return [...entry.visits].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  }
  if (entry.date || entry.endDate || entry.note || entry.spots?.length) {
    return [{ id: "legacy-v1", date: entry.date || "", endDate: entry.endDate || "", note: entry.note || "", spots: entry.spots || [] }];
  }
  return [];
}

const provinces = REGION_GROUPS.flatMap(group => group.provinces || []);
const domesticProvinces = new Set(provinces);
const citiesById = new Map(mapData.cities.map(city => [city.id, city]));

function emptyStats() {
  return { trips: [], visits: [], visited: 0, planned: 0 };
}

// 여행과 수동 방문을 한 번씩만 집계한다. 시·군이 불분명한 여행은 도 전체에만 포함한다.
function footprintIndex(trips = [], visitedCities = [], meta = {}) {
  const safeTrips = Array.isArray(trips) ? trips : [];
  const safeVisited = Array.isArray(visitedCities) ? visitedCities : [];
  const safeMeta = meta && typeof meta === "object" ? meta : {};
  const areas = Object.create(null);
  const cities = Object.create(null);
  const overseas = new Set(OVERSEAS_AREAS);
  const ids = new Set(safeTrips.map(t => t.id));
  for (const trip of safeTrips) {
    const province = trip.province;
    if (!province) continue;
    const foreign = isOverseasTrip(trip);
    if (foreign) overseas.add(province);
    const prefecture = province === "일본" && prefectures.includes(trip.municipality || trip.name)
      ? trip.municipality || trip.name : "";
    const id = foreign ? province + ":" + (prefecture || resolveTripMunicipality(trip) || province) : matchTripCityId(trip);
    const status = isTripCompleted(trip) ? "visited" : "planned";
    for (const stats of [areas[province] ??= emptyStats(), id && (cities[id] ??= emptyStats())]) {
      if (!stats) continue;
      stats.trips.push(trip);
      stats[status]++;
    }
  }
  const checked = new Set(safeVisited);
  for (const cityId of new Set([...checked, ...Object.keys(safeMeta)])) {
    const [province, city] = String(cityId).split(":");
    if (!province || !city) continue;
    if (!domesticProvinces.has(province)) overseas.add(province);
    const records = getCityVisits(safeMeta[cityId]);
    if (!records.length && !checked.has(cityId)) continue;
    const visits = records.length ? records : [{ legacyCheck: true }];
    for (const visit of visits) {
      if (ids.has(visitTripId(cityId, visit))) continue;
      if (!visit.legacyCheck && findVisitTrip(safeTrips, cityId, visit)) continue;
      const future = isFutureVisit(visit);
      const row = { ...visit, cityId, city, ...(future ? { planned: true } : {}) };
      for (const stats of [areas[province] ??= emptyStats(), cities[cityId] ??= emptyStats()]) {
        stats.visits.push(row);
        stats[future ? "planned" : "visited"]++;
      }
    }
  }
  for (const stats of Object.values(areas)) {
    stats.visits.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  }
  return { areas, cities, overseas: [...overseas] };
}

module.exports = { provinces, REGION_GROUPS, regionGroupOf, citiesById, getCityVisits, isFutureVisit, footprintIndex };
