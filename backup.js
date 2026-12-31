const { parseDailyKey, cleanComments, coverOf } = require("./photos");
const { GOOGLE_PLACE_ID, cleanPhotoUse } = require("./googlePhotoUse");
const isObject = x => x !== null && typeof x === "object" && !Array.isArray(x);
const hasId = x => isObject(x) && typeof x.id === "string" && x.id.length > 0;
const scalar = x => x === null || typeof x !== "object";
const TEXT = ["place","name","text","title","time","type","memo","address","source","sourceLink","link","savedPlaceKey","category","mode","fromId","toId"];
// 화면이 그대로 그리거나 문자열로 다루는 값만 안전한 형태로 맞춘다. 정상 데이터는 바꾸지 않는다.
function repairRecord(x, i, required) {
  const out = {...x};
  for (const k of ["duration","amount","originalAmount","minutes","completed","checked","date","endDate","note"]) {
    if (!scalar(out[k])) delete out[k];
  }
  for (const k of TEXT) {
    if (out[k] === undefined || out[k] === null || typeof out[k] === "string") continue;
    out[k] = scalar(out[k]) ? String(out[k]) : "";
  }
  for (const k of ["sourceLink", "link"]) {
    if (out[k] && !/^https?:\/\//i.test(out[k])) out[k] = "";
  }
  if (out.cover !== undefined && out.cover !== "auto" && !coverOf(out.cover)) delete out.cover;
  if (out.googlePlace !== undefined) {
    const { id, key } = isObject(out.googlePlace) ? out.googlePlace : {};
    if (typeof id === "string" && GOOGLE_PLACE_ID.test(id) && typeof key === "string" && key.length <= 300) out.googlePlace = { id, key };
    else delete out.googlePlace;
  }
  if (required) {
    if (typeof out.id !== "string" || !out.id) out.id = out.id === undefined || out.id === null || !scalar(out.id) || out.id === "" ? "fixed-" + (i + 1) : String(out.id);
    if (typeof out[required] !== "string") out[required] = "";
  }
  return out;
}
const repairList = (list, required) => (Array.isArray(list) ? list : []).filter(isObject).map((x, i) => repairRecord(x, i, required));
const repairGroups = (groups, fix) => Object.fromEntries(Object.entries(isObject(groups) ? groups : {}).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, fix(v)]));
function repairTrip(t, i) {
  const out = {...t};
  out.id = typeof t.id === "string" && t.id ? t.id : "fixed-trip-" + (i + 1);
  out.name = typeof t.name === "string" && t.name.trim() ? t.name : "이름 없는 여행";
  for (const k of ["province","municipality","scope","notes"]) {
    if (out[k] !== undefined && out[k] !== null && typeof out[k] !== "string") out[k] = scalar(out[k]) ? String(out[k]) : "";
  }
  out.basic = Object.fromEntries(Object.entries(isObject(t.basic) ? t.basic : {}).filter(([, v]) => scalar(v)));
  for (const k of ["travelDate","departure","status"]) {
    if (typeof out.basic[k] === "number") out.basic[k] = String(out.basic[k]);
    if (typeof out.basic[k] === "boolean") out.basic[k] = "";
  }
  const days = (Array.isArray(t.days) ? t.days : []).map(d => isObject(d) ? d : {items:[]});
  out.days = (days.length ? days : [{items:[]}]).map(d => ({
    ...d, items:repairList(d.items, "place"), ...(d.transfers === undefined ? {} : {transfers:repairList(d.transfers)}),
  }));
  out.checklist = repairList(t.checklist, "text");
  out.ledger = repairGroups(t.ledger, list => repairList(list).map(x => Number.isFinite(Number(x.amount)) ? x : {...x, amount:0}));
  out.candidates = repairGroups(t.candidates, list => repairList(list));
  if (t.googlePhotos !== undefined) {
    const use = cleanPhotoUse(t.googlePhotos);
    if (use) out.googlePhotos = use;
    else delete out.googlePhotos;
  }
  if (t.photos !== undefined) {
    const seen = new Set();
    out.photos = (Array.isArray(t.photos) ? t.photos : []).filter(x => hasId(x) && !seen.has(x.id) && seen.add(x.id));
  }
  return out;
}
function repairVisit(x, i, seenIds) {
  const out = {};
  let id = typeof x.id === "string" && x.id.trim()
    ? x.id.trim()
    : x.id !== undefined && x.id !== null && scalar(x.id) && String(x.id).trim()
      ? String(x.id).trim()
      : "v-" + (i + 1);
  if (seenIds) {
    while (seenIds.has(id)) id += "-copy";
    seenIds.add(id);
  }
  out.id = id;
  for (const k of ["date", "endDate", "note"]) {
    if (x[k] === undefined || x[k] === null) continue;
    if (!scalar(x[k])) continue;
    const val = String(x[k]).trim();
    if (val) out[k] = val;
  }
  if (Array.isArray(x.spots)) {
    const spots = x.spots.filter(s => s !== null && s !== undefined && scalar(s)).map(s => String(s).trim()).filter(Boolean);
    if (spots.length) out.spots = spots;
  }
  return out;
}
function repairCityMetaEntry(entry) {
  if (Array.isArray(entry.visits)) {
    const seen = new Set();
    const visits = entry.visits.filter(isObject).map((v, i) => repairVisit(v, i, seen));
    return { ...entry, visits };
  }
  const out = repairRecord(entry, 0);
  for (const k of ["date", "endDate", "note"]) {
    if (out[k] !== undefined && out[k] !== null && typeof out[k] !== "string") {
      out[k] = scalar(out[k]) ? String(out[k]).trim() : "";
    }
  }
  if (out.spots !== undefined) {
    out.spots = Array.isArray(out.spots)
      ? out.spots.filter(s => s !== null && s !== undefined && scalar(s)).map(s => String(s).trim()).filter(Boolean)
      : [];
  }
  return out;
}
// 일부가 손상된 저장본도 읽을 수 있는 내용은 살린다.
function repairState(state) {
  if (!isObject(state) || !Array.isArray(state.destinations)) return state;
  const ids = new Set();
  let markedTripId;
  const out = {...state, destinations:state.destinations.filter(isObject).map((t, i) => {
    const trip = repairTrip(t, i);
    while (ids.has(trip.id)) trip.id += "-copy";
    ids.add(trip.id);
    // 동기화용 표시를 한 개의 ID로 복원해 다른 여행 수정과 독립적으로 병합한다.
    if (trip.isFeaturedTrip === true && !markedTripId) markedTripId = trip.id;
    if (trip.isFeaturedTrip !== undefined) delete trip.isFeaturedTrip;
    return trip;
  })};
  if (markedTripId) out.featuredTripId = markedTripId;
  if (out.featuredTripId !== undefined && !ids.has(out.featuredTripId)) out.featuredTripId = null;
  if (out.dailyPhotos !== undefined) {
    const entries = isObject(out.dailyPhotos) ? Object.entries(out.dailyPhotos) : [];
    out.dailyPhotos = Object.fromEntries(entries
      .filter(([key, p]) => parseDailyKey(key) && hasId(p) && /^[a-z0-9]+$/i.test(p.id))
      .map(([key, p]) => {
        const place = typeof p.place === "string" ? p.place.trim().slice(0, 60) : "";
        const editOf = typeof p.editOf === "string" && /^[a-z0-9]+$/i.test(p.editOf) && p.editOf !== p.id ? p.editOf : "";
        return [key, { id: p.id, note: typeof p.note === "string" ? p.note.slice(0, 100) : "", ...(place ? { place } : {}), ...(editOf ? { editOf } : {}) }];
      }));
  }
  if (out.photoComments !== undefined) {
    out.photoComments = cleanComments(out.photoComments);
    if (!Object.keys(out.photoComments).length) delete out.photoComments;
  }
  if (out.visitedCities !== undefined) out.visitedCities = Array.isArray(out.visitedCities) ? out.visitedCities.filter(x => typeof x === "string" && x) : [];
  if (out.visitedCityMeta !== undefined) out.visitedCityMeta = Object.fromEntries(Object.entries(isObject(out.visitedCityMeta) ? out.visitedCityMeta : {})
    .filter(([, v]) => isObject(v)).map(([k, v]) => [k, repairCityMetaEntry(v)]));
  return JSON.stringify(out) === JSON.stringify(state) ? state : out;
}
const recordList = list => Array.isArray(list) && list.every(isObject);
function validateState(state) {
  if (!isObject(state) || state.version !== 7 || !Array.isArray(state.destinations) ||
      !state.destinations.length || state.destinations.length > 1000) {
    throw Error("소요 버전 7 여행 데이터가 아니에요.");
  }
  const ids = new Set();
  for (const t of state.destinations) {
    if (!hasId(t) || ids.has(t.id) || typeof t.name !== "string" || !t.name.trim() ||
        !isObject(t.basic) || (t.basic.travelDate != null && typeof t.basic.travelDate !== "string") ||
        !Array.isArray(t.days) || !t.days.length ||
        !t.days.every(d => isObject(d) && Array.isArray(d.items) &&
          (d.transfers === undefined || recordList(d.transfers)) &&
          d.items.every(x => hasId(x) && typeof x.place === "string")) ||
        !Array.isArray(t.checklist) || !t.checklist.every(hasId) ||
        !isObject(t.ledger) || !Object.values(t.ledger).every(recordList) ||
        !isObject(t.candidates) || !Object.values(t.candidates).every(recordList)) {
      throw Error("여행 데이터 형식이 올바르지 않아요.");
    }
    ids.add(t.id);
  }
  return {...state, selectedId:ids.has(state.selectedId) ? state.selectedId : state.destinations[0].id};
}
const RECOVERY_KEYS = ["soyo.local.before-import.v1", "soyo.local.before-shared.v1", "soyo.footprints.backup.v1"];
function recoveryState(raw, initial) {
  const value = JSON.parse(raw);
  if (value?.destinations) return validateState(repairState(value));
  if (!isObject(value) || (!Array.isArray(value.visitedCities) && !isObject(value.visitedCityMeta))) throw Error("Invalid backup");
  if (!(value.visitedCities?.length || Object.keys(value.visitedCityMeta || {}).length)) throw Error("Empty backup");
  return validateState(repairState({ ...initial, visitedCities: value.visitedCities || [], visitedCityMeta: value.visitedCityMeta || {} }));
}
module.exports={validateState,repairState,recoveryState,RECOVERY_KEYS};
