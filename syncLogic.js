const {validateState,repairState}=require("./backup");
const MAX_SYNC_BYTES=700000;
const SHARED_COLLECTION="soyo_shared_v1",SHARED_DOCUMENT="workspace",SHARED_ORIGINAL_KEY="soyo.local.before-shared.v1";
const {createInitialState}=require("./seed");
const {syncStatePlaces}=require("./model");
const {hasExtraDaily,parseDailyKey,cleanComments,withComments,dailyPhotoIds}=require("./photos");
let pristineSignatures;
function signature(state) {
  // 샘플 여행에서 사진만 본 것은 손댄 것으로 보지 않는다(구글 사진 횟수와 장소 번호).
  return JSON.stringify(state.destinations,(key,value)=>["id","savedPlaceKey","googlePhotos","googlePlace"].includes(key)?undefined:value);
}
function isPristine(state) {
  // 마지막 하루 사진을 지운 빈 달력도 사용자가 저장한 변경이다.
  // 자동 선택으로 되돌린 기록(null)도 동기화한다.
  if(state?.featuredTripId!==undefined||state?.dailyPhotos!==undefined)return false;
  if(Array.isArray(state?.visitedCities)&&state.visitedCities.length>0)return false;
  if(state?.visitedCityMeta&&typeof state.visitedCityMeta==="object"&&Object.keys(state.visitedCityMeta).length>0)return false;
  if(!pristineSignatures)pristineSignatures=[false,true].map(previousSample=>
    signature(syncStatePlaces(createInitialState({previousSample}))));
  return pristineSignatures.includes(signature(state));
}
function decideSharedSync(local,remote,base,pristine=false) {
  const choice=decideSync(local,remote,base);
  // 초기 상태로 돌아간 기기가 샘플 여행으로 공동 저장본을 덮어쓰거나 지우지 않게 한다.
  return pristine&&["choose","push","conflict"].includes(choice)?"pull":choice;
}
// 한 칸에 사진이 두 장인 기록은 v11로 저장한다. 두 번째 사진을 모르는 v10 앱이 읽어 지우고 덮어쓰지 못하게 한다.
// 댓글이 있으면 v12다. v11 이하 앱은 댓글을 버리고 덮어쓰므로 읽기를 거부해야 한다.
const hasComments=state=>Object.keys(state?.photoComments||{}).length>0;
function syncPayload(state, version = hasComments(state) ? 12 : hasExtraDaily(state?.dailyPhotos) ? 11 : 10) {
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
    version,
    // 기존 v9 앱도 여행 안의 추가 필드는 다시 저장할 때 보존한다.
    destinations: state.featuredTripId
      ? state.destinations.map(t => t.id === state.featuredTripId ? { ...t, isFeaturedTrip: true } : t)
      : state.destinations,
    ...(state.dailyPhotos ? { dailyPhotos: state.dailyPhotos } : {}),
    // 사진 순서를 고정해 같은 댓글이면 기기마다 같은 글이 되게 한다.
    ...(hasComments(state) ? { photoComments: Object.fromEntries(Object.keys(state.photoComments).sort().map(k => [k, state.photoComments[k]])) } : {}),
    ...(Array.isArray(state.visitedCities) || visitedCities.length ? { visitedCities } : {}),
    ...(Object.keys(visitedCityMeta).length ? { visitedCityMeta } : {}),
  };
  const payload = JSON.stringify(body);
  const size=typeof TextEncoder!=="undefined"?new TextEncoder().encode(payload).length:encodeURIComponent(payload).replace(/%[0-9A-F]{2}/gi,"x").length;
  if(size>MAX_SYNC_BYTES)throw Error("여행 데이터가 너무 커 자동 동기화할 수 없어요. 지난 여행을 정리해 주세요.");
  return payload;
}
function payloadVersion(payload) {
  try { return JSON.parse(payload)?.version; } catch { return undefined; }
}
function isLegacyPayload(payload) {
  return [7,8,9].includes(payloadVersion(payload));
}
// 클라우드가 구버전이면 그 버전으로 맞춰 비교해 가짜 충돌을 막는다. 기준 저장본도 비교하는 버전으로 바꾼다.
function comparePayloads(state,local,remote,baseline) {
  const version=remote&&isLegacyPayload(remote.payload)?payloadVersion(remote.payload):undefined;
  return {
    compareLocal:version?syncPayload(state,version):local,
    compareBase:baseline&&(version?payloadVersion(baseline.payload)!==version:isLegacyPayload(baseline.payload))
      ?{revision:baseline.revision,payload:syncPayload(readPayload(baseline.payload,state.selectedId),version)}
      :baseline,
  };
}
function readPayload(payload,selectedId) {
  if(typeof payload!=="string"||payload.length>MAX_SYNC_BYTES)throw Error("클라우드 여행을 읽을 수 없어요.");
  const parsed=JSON.parse(payload);
  const normalized=parsed&&[8,9,10,11,12].includes(parsed.version)?{...parsed,version:7}:parsed;
  return validateState(repairState({...normalized,selectedId}));
}
// 한 칸 두 장을 모르는 구버전 탭은 두 번째 사진과 이 표시를 함께 지우고 저장한다. 표시가 없으면 사용자가 지운 것이 아니다.
const EXTRA_MARK="extra-slots";
// 댓글을 모르는 구버전 탭은 댓글 필드를 옛 내용 그대로 되쓴다. 이 표시가 없으면 저장본의 댓글을 믿지 않는다.
const COMMENT_MARK="photo-comments";
function packLocal(state) {
  return JSON.stringify(state.dailyPhotos?{...state,dailyPhotos:{...state.dailyPhotos,[EXTRA_MARK]:{},[COMMENT_MARK]:{}}}:state);
}
// 새 앱이 마지막으로 저장한 두 번째 사진과 편집한 사진(원래 번호 editOf)만 따로 적어 둔다. 앱을 닫은 사이 사라진 것이 삭제인지 구버전의 누락인지 구분한다.
function packExtras(state) {
  return JSON.stringify({dailyPhotos:Object.fromEntries(Object.entries(state.dailyPhotos||{}).filter(([key,entry])=>parseDailyKey(key)?.extra||entry.editOf))});
}
// 기기 저장본을 읽는다. 구버전 탭이 저장했으면 거기서 사라진 두 번째 사진과 댓글을 마지막으로 알던 저장본(base)에서 되돌린다.
function unpackLocal(raw,base) {
  const parsed=JSON.parse(raw);
  let state=syncStatePlaces(validateState(repairState(parsed))),repaired=false;
  if(!parsed.dailyPhotos?.[EXTRA_MARK]&&hasExtraDaily(base?.dailyPhotos)) {
    const dailyPhotos={...state.dailyPhotos},photo=x=>x.editOf||x.id;
    const known=new Set(Object.values(dailyPhotos).flatMap(x=>[x.id,photo(x)]));
    for(const [key,entry] of Object.entries(base.dailyPhotos)) {
      if(!parseDailyKey(key)?.extra||dailyPhotos[key]||known.has(entry.id)||known.has(photo(entry)))continue;
      dailyPhotos[key]=entry;repaired=true;
    }
    if(repaired)state={...state,dailyPhotos};
  }
  // 더 옛날 앱은 editOf도 지운다. 댓글이 원래 번호에 달려 있으므로 먼저 되돌린다.
  if(!parsed.dailyPhotos?.[COMMENT_MARK]&&base?.dailyPhotos) {
    const origin=new Map(Object.values(base.dailyPhotos).filter(x=>x.editOf).map(x=>[x.id,x.editOf]));
    const lost=Object.entries(state.dailyPhotos||{}).filter(([,x])=>!x.editOf&&origin.has(x.id));
    if(lost.length) {
      state={...state,dailyPhotos:{...state.dailyPhotos,...Object.fromEntries(lost.map(([key,x])=>[key,{...x,editOf:origin.get(x.id)}]))}};
      repaired=true;
    }
  }
  // base.photoComments가 null이면 마지막 댓글을 알 수 없어 저장본을 그대로 둔다.
  if(!parsed.dailyPhotos?.[COMMENT_MARK]&&base&&base.photoComments!==null) {
    const photos=dailyPhotoIds(state.dailyPhotos);
    const next=withComments(state,Object.fromEntries(Object.entries(cleanComments(base.photoComments)).filter(([photo])=>photos.has(photo))));
    if(JSON.stringify(next.photoComments||{})!==JSON.stringify(state.photoComments||{})) { state=next;repaired=true; }
  }
  return {state,repaired};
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
module.exports={signInMessage,recordEnvelope,SHARED_COLLECTION,SHARED_DOCUMENT,SHARED_ORIGINAL_KEY,isPristine,decideSharedSync,syncPayload,payloadVersion,isLegacyPayload,comparePayloads,readPayload,packLocal,packExtras,unpackLocal,recordValue,decideSync,MAX_SYNC_BYTES};
