const {validateState,repairState}=require("./backup");
const MAX_SYNC_BYTES=700000;
const SHARED_COLLECTION="soyo_shared_v1",SHARED_DOCUMENT="workspace",SHARED_ORIGINAL_KEY="soyo.local.before-shared.v1";
const {createInitialState}=require("./seed");
const {syncStatePlaces}=require("./model");
let pristineSignature;
function signature(state) {
  return JSON.stringify(state.destinations,(key,value)=>["id","savedPlaceKey"].includes(key)?undefined:value);
}
function isPristine(state) {
  if(Array.isArray(state?.visitedCities)&&state.visitedCities.length>0)return false;
  if(state?.visitedCityMeta&&typeof state.visitedCityMeta==="object"&&Object.keys(state.visitedCityMeta).length>0)return false;
  if(!pristineSignature)pristineSignature=signature(syncStatePlaces(createInitialState()));
  return signature(state)===pristineSignature;
}
function decideSharedSync(local,remote,base,pristine=false) {
  const choice=decideSync(local,remote,base);
  // 초기 상태로 돌아간 기기가 샘플 여행으로 공동 저장본을 덮어쓰거나 지우지 않게 한다.
  return pristine&&["choose","push","conflict"].includes(choice)?"pull":choice;
}
function syncPayload(state, payloadVersion = 8) {
  validateState(state);
  const rawMeta = state.visitedCityMeta && typeof state.visitedCityMeta === "object" ? state.visitedCityMeta : {};
  const citySet = new Set(
    Array.isArray(state.visitedCities)
      ? state.visitedCities.filter((x) => typeof x === "string" && x.length > 0)
      : [],
  );
  for (const cid of Object.keys(rawMeta)) {
    if (typeof cid === "string" && cid.length > 0) citySet.add(cid);
  }
  const visitedCities = [...citySet];
  const visitedCityMeta = {};
  for (const cid of visitedCities) {
    const entry = rawMeta[cid];
    if (entry && typeof entry === "object") {
      if (Array.isArray(entry.visits)) {
        const visits = entry.visits
          .filter((v) => v && typeof v === "object")
          .map((v, i) => {
            const id = typeof v.id === "string" && v.id ? v.id : `v${i + 1}`;
            const date = typeof v.date === "string" ? v.date.trim() : "";
            const endDate = typeof v.endDate === "string" ? v.endDate.trim() : "";
            const note = typeof v.note === "string" ? v.note.trim() : "";
            const spots = Array.isArray(v.spots)
              ? v.spots.map((s) => String(s || "").trim()).filter(Boolean)
              : [];
            return {
              id,
              ...(date ? { date } : {}),
              ...(endDate && endDate !== date ? { endDate } : {}),
              ...(spots.length ? { spots } : {}),
              ...(note ? { note } : {}),
            };
          })
          .filter((v) => v.date || v.endDate || v.note || v.spots?.length);
        if (visits.length) visitedCityMeta[cid] = { visits };
      } else {
        const date = typeof entry.date === "string" ? entry.date.trim() : "";
        const endDate = typeof entry.endDate === "string" ? entry.endDate.trim() : "";
        const note = typeof entry.note === "string" ? entry.note.trim() : "";
        const spots = Array.isArray(entry.spots)
          ? entry.spots.map((s) => String(s || "").trim()).filter(Boolean)
          : [];
        if (date || endDate || note || spots.length) {
          visitedCityMeta[cid] = {
            ...(date ? { date } : {}),
            ...(endDate && endDate !== date ? { endDate } : {}),
            ...(spots.length ? { spots } : {}),
            ...(note ? { note } : {}),
          };
        }
      }
    }
  }
  const body = {
    version: payloadVersion,
    destinations: state.destinations,
    ...(Array.isArray(state.visitedCities) || visitedCities.length ? { visitedCities } : {}),
    ...(Object.keys(visitedCityMeta).length ? { visitedCityMeta } : {}),
  };
  const payload = JSON.stringify(body);
  const size=typeof TextEncoder!=="undefined"?new TextEncoder().encode(payload).length:encodeURIComponent(payload).replace(/%[0-9A-F]{2}/gi,"x").length;
  if(size>MAX_SYNC_BYTES)throw Error("여행 데이터가 너무 커 자동 동기화할 수 없어요. 백업 파일을 이용해 주세요.");
  return payload;
}
function isLegacyPayload(payload) {
  try { return JSON.parse(payload)?.version === 7; } catch { return false; }
}
function readPayload(payload,selectedId) {
  if(typeof payload!=="string"||payload.length>MAX_SYNC_BYTES)throw Error("클라우드 여행을 읽을 수 없어요.");
  const parsed=JSON.parse(payload);
  const normalized=parsed&&parsed.version===8?{...parsed,version:7}:parsed;
  return validateState(repairState({...normalized,selectedId}));
}
// 내용이 깨져 읽을 수 없는 저장본도 '이 기기 기준으로 저장'으로 교체할 수 있게 겉 정보만 읽는다.
function recordEnvelope(value) {
  if(!value||!Number.isSafeInteger(value.revision)||value.revision<1)throw Error("클라우드 저장본 형식을 확인해 주세요.");
  return {revision:value.revision,payload:value.payload};
}
function recordValue(value) {
  if(!value||!Number.isSafeInteger(value.revision)||value.revision<1||value.schema!==1)throw Error("클라우드 저장본 형식을 확인해 주세요.");
  readPayload(value.payload);
  return {revision:value.revision,payload:value.payload};
}
// 서버가 비밀번호 확인을 요구하는 오류인지
function isAccessError(error) {
  const code=String(error?.code||"");
  return code==="permission-denied"||code==="unauthenticated"||/^auth\/(user-|invalid-user-token)/.test(code);
}
function signInMessage(error) {
  const code=String(error?.code||"");
  if(["auth/invalid-credential","auth/wrong-password","auth/user-not-found","auth/invalid-login-credentials"].includes(code))return "비밀번호가 맞지 않아요. 다시 확인해 주세요.";
  if(code==="auth/too-many-requests")return "여러 번 틀려서 잠시 막혔어요. 몇 분 뒤에 다시 시도해 주세요.";
  if(code==="auth/network-request-failed")return "인터넷 연결을 확인해 주세요.";
  if(["auth/operation-not-allowed","auth/configuration-not-found"].includes(code))return "아직 공용 비밀번호가 설정되지 않았어요.";
  return "연결하지 못했어요. 잠시 후 다시 시도해 주세요.";
}
function decideSync(local,remote,base) {
  if(remote&&local===remote.payload)return "same";
  if(!base)return remote?"choose":"start";
  if(!remote)return "missing";
  if(local===base.payload&&remote.revision>=base.revision)return "pull";
  if(remote.revision===base.revision&&remote.payload===base.payload)return "push";
  return "conflict";
}
module.exports={isAccessError,signInMessage,recordEnvelope,SHARED_COLLECTION,SHARED_DOCUMENT,SHARED_ORIGINAL_KEY,isPristine,decideSharedSync,syncPayload,isLegacyPayload,readPayload,recordValue,decideSync,MAX_SYNC_BYTES};
