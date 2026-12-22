const { createDestination, createEmptyDay, makeId, MUNICIPALITIES, areaBaseName, inferMunicipality } = require("./seed");

const { locationOf, valid } = require("./route");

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
function appendItineraryItem(days, target, item) {
  if (!Number.isInteger(target) || target < 0 || target >= days.length) return days;
  return days.map((d, i) => i === target ? { ...d, items: [...d.items, item] } : d);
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

module.exports = { samePlace, syncScheduledPlaces, syncStatePlaces, candidatePins, savedPlaces, candidateFields, saveCandidate, removeCandidate, savedPlaceDays, appendItineraryItem, dated, offset, total, create, merge, reorderDay, municipalityOptions, filterMunicipalities, changeTripRegion, changeTripMunicipality, resolveTripMunicipality, OVERSEAS_AREAS, isOverseasTrip, placeSearchProvider, placeSearchPath };
