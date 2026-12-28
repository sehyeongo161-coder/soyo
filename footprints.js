const mapData = require("./koreaCitiesMap.json");
const { isTripCompleted, visitTripId, isOverseasTrip, OVERSEAS_AREAS } = require("./model");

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
    const byName = provCities.find((c) => {
      const base = stripUnit(c.city);
      return base && tripName.includes(base);
    });
    if (byName) return byName.id;
  }

  return null;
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
const citiesById = new Map(mapData.cities.map(city => [city.id, city]));

function emptyStats() {
  return { trips: [], visits: [], visited: 0, planned: 0 };
}

// 여행과 수동 방문을 한 번씩만 집계한다. 시·군이 불분명한 여행은 도 전체에만 포함한다.
function footprintIndex(trips, visitedCities, meta) {
  const areas = Object.create(null);
  const cities = Object.create(null);
  const overseas = new Set(OVERSEAS_AREAS);
  const ids = new Set(trips.map(t => t.id));
  for (const trip of trips) {
    const province = trip.province;
    if (!province) continue;
    const foreign = isOverseasTrip(trip);
    if (foreign) overseas.add(province);
    const id = foreign ? province + ":" + province : matchTripCityId(trip);
    const status = isTripCompleted(trip) ? "visited" : "planned";
    for (const stats of [areas[province] ??= emptyStats(), id && (cities[id] ??= emptyStats())]) {
      if (!stats) continue;
      stats.trips.push(trip);
      stats[status]++;
    }
  }
  const checked = new Set(visitedCities);
  for (const cityId of new Set([...checked, ...Object.keys(meta)])) {
    const [province, city] = cityId.split(":");
    if (!province || !city) continue;
    const records = getCityVisits(meta[cityId]);
    if (!records.length && !checked.has(cityId)) continue;
    const visits = records.length ? records : [{ legacyCheck: true }];
    for (const visit of visits) {
      if (ids.has(visitTripId(cityId, visit))) continue;
      const row = { ...visit, cityId, city };
      for (const stats of [areas[province] ??= emptyStats(), cities[cityId] ??= emptyStats()]) {
        stats.visits.push(row);
        stats.visited++;
      }
    }
  }
  for (const stats of Object.values(areas)) {
    stats.visits.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  }
  return { areas, cities, overseas: [...overseas] };
}

module.exports = { provinces, REGION_GROUPS, regionGroupOf, citiesById, getCityVisits, footprintIndex };
