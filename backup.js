const FORMAT = "soyo-backup";
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const isObject = x => x !== null && typeof x === "object" && !Array.isArray(x);
const hasId = x => isObject(x) && typeof x.id === "string" && x.id.length > 0;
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
  return validateState(value.state);
}
function backupSummary(state) {
  return {
    trips:state.destinations.length,
    schedules:state.destinations.reduce((n,t)=>n+t.days.reduce((n,d)=>n+d.items.length,0),0),
    places:state.destinations.reduce((n,t)=>n+Object.values(t.candidates).reduce((n,a)=>n+(Array.isArray(a)?a.length:0),0),0)
  };
}
module.exports={validateState,encodeBackup,decodeBackup,backupSummary,MAX_FILE_BYTES};
