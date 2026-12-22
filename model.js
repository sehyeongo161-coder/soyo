const { createDestination, createEmptyDay, makeId, MUNICIPALITIES, areaBaseName, inferMunicipality } = require("./seed");

const OVERSEAS_AREAS = ["일본", "대만", "태국", "베트남", "싱가포르", "홍콩", "미국", "유럽", "기타 해외"];
function isOverseasTrip(trip) {
  return trip?.scope === "overseas" || OVERSEAS_AREAS.includes(trip?.province);
}
function placeSearchProvider(trip) {
  return isOverseasTrip(trip) ? "google" : "naver";
}
function placeSearchPath(trip, query) {
  return "/api/places/search?provider=" + placeSearchProvider(trip) + "&q=" + encodeURIComponent(query);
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
module.exports = { dated, offset, total, create, merge, reorderDay, municipalityOptions, filterMunicipalities, changeTripRegion, changeTripMunicipality, resolveTripMunicipality, OVERSEAS_AREAS, isOverseasTrip, placeSearchProvider, placeSearchPath };
