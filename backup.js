const FORMAT = "soyo-backup";
const MAX_FILE_BYTES = 10 * 1024 * 1024;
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
  for (const k of ["travelDate","departure","status"]) if (typeof out.basic[k] === "number") out.basic[k] = String(out.basic[k]);
  const days = (Array.isArray(t.days) ? t.days : []).map(d => isObject(d) ? d : {items:[]});
  out.days = (days.length ? days : [{items:[]}]).map(d => ({
    ...d, items:repairList(d.items, "place"), ...(d.transfers === undefined ? {} : {transfers:repairList(d.transfers)}),
  }));
  out.checklist = repairList(t.checklist, "text");
  out.ledger = repairGroups(t.ledger, list => repairList(list).map(x => Number.isFinite(Number(x.amount)) ? x : {...x, amount:0}));
  out.candidates = repairGroups(t.candidates, list => repairList(list));
  return out;
}
// 일부가 손상된 저장본도 읽을 수 있는 내용은 살린다.
function repairState(state) {
  if (!isObject(state) || !Array.isArray(state.destinations)) return state;
  const ids = new Set();
  const out = {...state, destinations:state.destinations.filter(isObject).map((t, i) => {
    const trip = repairTrip(t, i);
    while (ids.has(trip.id)) trip.id += "-copy";
    ids.add(trip.id);
    return trip;
  })};
  if (out.visitedCities !== undefined) out.visitedCities = Array.isArray(out.visitedCities) ? out.visitedCities.filter(x => typeof x === "string" && x) : [];
  if (out.visitedCityMeta !== undefined) out.visitedCityMeta = Object.fromEntries(Object.entries(isObject(out.visitedCityMeta) ? out.visitedCityMeta : {})
    .filter(([, v]) => isObject(v)).map(([k, v]) => [k, Array.isArray(v.visits) ? {...v, visits:repairList(v.visits)} : repairRecord(v, 0)]));
  return JSON.stringify(out) === JSON.stringify(state) ? state : out;
}
function validateState(state) {
  if (!isObject(state) || state.version !== 7 || !Array.isArray(state.destinations) ||
      !state.destinations.length || state.destinations.length > 1000) {
    throw Error("소요 버전 7 여행 데이터가 아니에요.");
  }
  const ids = new Set();
  for (const t of state.destinations) {
    if (!hasId(t) || ids.has(t.id) || typeof t.name !== "string" || !t.name.trim() ||
        !isObject(t.basic) || !Array.isArray(t.days) || !t.days.length ||
        !t.days.every(d => isObject(d) && Array.isArray(d.items) &&
          d.items.every(x => hasId(x) && typeof x.place === "string")) ||
        !Array.isArray(t.checklist) || !t.checklist.every(hasId) ||
        !isObject(t.ledger) || !Object.values(t.ledger).every(Array.isArray) ||
        !isObject(t.candidates) || !Object.values(t.candidates).every(Array.isArray)) {
      throw Error("여행 데이터 형식이 올바르지 않아요.");
    }
    ids.add(t.id);
  }
  return {...state, selectedId:ids.has(state.selectedId) ? state.selectedId : state.destinations[0].id};
}
function encodeBackup(state) {
  if (!state || !Array.isArray(state.destinations)) throw Error("저장된 여행이 없어요.");
  return JSON.stringify({format:FORMAT,version:1,state},null,2);
}
function decodeBackup(text) {
  if (typeof text !== "string" || text.length > MAX_FILE_BYTES) throw Error("백업 파일이 너무 커요.");
  let value;
  try { value=JSON.parse(text); } catch { throw Error("백업 파일을 읽을 수 없어요."); }
  if (value?.format !== FORMAT || value.version !== 1) throw Error("소요에서 내보낸 JSON 백업 파일을 선택해 주세요.");
  return validateState(repairState(value.state));
}
function backupSummary(state) {
  return {
    trips:state.destinations.length,
    schedules:state.destinations.reduce((n,t)=>n+t.days.reduce((n,d)=>n+d.items.length,0),0),
    places:state.destinations.reduce((n,t)=>n+Object.values(t.candidates).reduce((n,a)=>n+(Array.isArray(a)?a.length:0),0),0)
  };
}
module.exports={validateState,repairState,encodeBackup,decodeBackup,backupSummary,MAX_FILE_BYTES};
