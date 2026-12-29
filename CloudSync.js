import {useEffect,useRef,useState,useCallback} from "react";
import {Platform} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {initializeApp,getApps} from "firebase/app";
import {getFirestore,doc,getDocFromServer,onSnapshot,runTransaction,serverTimestamp} from "firebase/firestore";
import {startAuth,signIn,signOutDevice} from "./syncAuth";
import {restorePhotos} from "./photoStore";
const {FIREBASE_CONFIG}=require("./seed");
const {syncPayload,isLegacyPayload,comparePayloads,readPayload,recordValue,recordEnvelope,decideSharedSync,SHARED_COLLECTION,SHARED_DOCUMENT,SHARED_ORIGINAL_KEY,isPristine}=require("./syncLogic");
const {mergeStates}=require("./mergeState");
const {photoIds,revivedPhotoIds}=require("./photos");
export const META_KEY="soyo.shared.baseline.v1";
// 비밀번호로 들어온 기기 표시. 여행지에서 인터넷이 느려도 확인을 기다리지 않고 바로 연다.
const ACCESS_KEY="soyo.access.v1";
const supported=Platform.OS==="web"&&process.env.EXPO_PUBLIC_SOYO_SYNC_ENABLED==="true"&&!!FIREBASE_CONFIG.apiKey&&!!FIREBASE_CONFIG.projectId;
const msgFor=error=>{
 if(error?.message==="local-changed")return "동기화 도중 이 기기 여행이 수정되어 저장을 멈췄어요. 다시 확인해 주세요.";
 if(error?.message?.includes("여행 데이터가 너무 커"))return error.message;
 if(error?.code==="permission-denied")return "공동 저장 권한을 확인해야 해요. 이 기기의 여행은 그대로 보존돼요.";
 return "동기화하지 못했어요. 이 기기의 여행은 저장되어 있어요. 인터넷 연결을 확인해 주세요.";
};
export function useCloudSync(data,applyCloud,isEditing,formOpen,importing=false) {
 const [ready,R]=useState(false),[status,S]=useState({kind:"idle",text:"공유한 여행을 확인하고 있어요."});
 const [access,setAccess]=useState(supported?"checking":"open"),signedInRef=useRef(false);
 const db=useRef(null),baseline=useRef(null),latest=useRef(data),apply=useRef(applyCloud),editing=useRef(isEditing),working=useRef(false),mounted=useRef(true),pending=useRef(null),queuedAction=useRef(null);
 useEffect(()=>{latest.current=data;apply.current=applyCloud;editing.current=isEditing;},[data,applyCloud,isEditing]);
 useEffect(()=>{
  mounted.current=true;
  if(!supported)return;
  let stopAuth=()=>{};
  (async()=>{
   try{if(await AsyncStorage.getItem(ACCESS_KEY)&&mounted.current)setAccess("open");}catch{}
   try {
    const app=getApps()[0]||initializeApp(FIREBASE_CONFIG);
    const stop=await startAuth(app,value=>{
     signedInRef.current=value;
     if(mounted.current)setAccess(value?"open":"locked");
     (value?AsyncStorage.setItem(ACCESS_KEY,"1"):AsyncStorage.removeItem(ACCESS_KEY)).catch(()=>{});
    });
    if(!mounted.current){stop();return;}
    stopAuth=stop;db.current=getFirestore(app);
   }
   catch{if(mounted.current){setAccess(value=>value==="checking"?"locked":value);S({kind:"error",text:"클라우드에 연결할 수 없어요. 이 기기의 여행은 그대로예요."});}return;}
   try {
    const meta=JSON.parse(await AsyncStorage.getItem(META_KEY)||"null");
    if(meta)baseline.current=recordValue({schema:1,...meta});
   }catch{baseline.current=null;}
   if(mounted.current){R(true);S({kind:"check",text:"공동 저장본을 확인하고 있어요."});}
  })();
  return()=>{mounted.current=false;stopAuth();};
 },[]);
 const sync=useCallback(async(action="auto",snapshot=null)=>{
  if(!supported||!latest.current||!ready||!signedInRef.current)return;
  if(working.current){
   // 진행 중인 동기화가 끝나면 강제 푸시/풀 요청을 누락하지 않고 이어서 실행
   if(action!=="auto"||!queuedAction.current)queuedAction.current=action;
   return;
  }
  // 편집 창이 열린 동안에는 다른 탭의 수정이 보류될 수 있어 자동 동기화를 쉰다.
  if(action==="auto"&&editing.current?.())return;
  if(action==="auto"&&typeof document!=="undefined"&&document.visibilityState==="hidden")return;
  working.current=true;
  let curAction=action;
  try{
   while(curAction){
    const runAction=curAction;
    curAction=null;
    if(!signedInRef.current||(runAction==="auto"&&editing.current?.()))break;
    if(runAction==="auto"&&typeof document!=="undefined"&&document.visibilityState==="hidden")break;
    const ref=doc(db.current,SHARED_COLLECTION,SHARED_DOCUMENT);
    const current=()=>mounted.current;
    const view=(kind,text,blocked=false)=>{if(current())S({kind,text,blocked})};
    const remember=async value=>{
     if(!current())return;
     if(baseline.current?.revision!==value.revision||baseline.current?.payload!==value.payload)await AsyncStorage.setItem(META_KEY,JSON.stringify(value));
     if(current())baseline.current=value;
    };
    const preserveOriginal=async state=>{
     if(!await AsyncStorage.getItem(SHARED_ORIGINAL_KEY))await AsyncStorage.setItem(SHARED_ORIGINAL_KEY,JSON.stringify(state));
    };
    // 상대가 지운 사진이 되살아나면 파일도 다시 올린다. 예약하지 못하면 기준점을 바꾸지 않고 다음 동기화에서 다시 한다.
    const reviveFiles=async(base,remote,next)=>{
     let ids=[];
     // 깨진 저장본을 이 기기 기준으로 교체할 때는 비교할 수 없다.
     try{ids=revivedPhotoIds(readPayload(base.payload,next.selectedId),readPayload(remote.payload,next.selectedId),next);}catch{}
     await restorePhotos(ids);
    };
    const write=async(expected,payload)=>{
     return runTransaction(db.current,async tx=>{
      const snap=await tx.get(ref);
      const actual=snap.exists()?recordEnvelope(snap.data()):null;
      if((actual?.revision??0)!==(expected?.revision??0)||(actual?.payload??null)!==(expected?.payload??null))throw Error("concurrent-sync");
      const revision=(actual?.revision??0)+1;
      tx.set(ref,{schema:1,revision,payload,updatedAt:serverTimestamp()});
      return {revision,payload};
     });
    };
    try{
     const state=latest.current,local=syncPayload(state);
     // 알림에서 받은 서버 문서는 다시 읽지 않는다. 대기열에 들어간 요청은 최신 문서를 읽는다.
     const snap=snapshot || await getDocFromServer(ref);
     snapshot=null;
     if(!current()||!signedInRef.current)break;
     const remote=snap.exists()?(runAction==="push-force"?recordEnvelope:recordValue)(snap.data()):null;
     const remoteIsLegacy=!!remote&&isLegacyPayload(remote.payload);
     // 전환기: 클라우드가 구버전(v7~v9)이면 v10으로 승격해, 함께 사진과 장소 정보를 지우는 구버전 기기의 덮어쓰기를 막는다
     const {compareLocal,compareBase}=comparePayloads(state,local,remote,baseline.current);
     const choice=decideSharedSync(compareLocal,remote,compareBase,isPristine(state));
     if(runAction==="push-force"){
      if(!baseline.current)await preserveOriginal(state);
      if(syncPayload(latest.current)!==local)throw Error("local-changed");
      if(remote&&baseline.current)await reviveFiles(baseline.current,remote,state);
      const saved=await write(remote,local);await remember(saved);pending.current=null;view("linked","이 기기의 기록으로 클라우드를 업데이트했어요.");
      }else if(runAction==="pull-force"){
       if(!remote){view("start","아직 클라우드에 여행이 없어요. 일정이 있는 기기에서 먼저 저장해 주세요.");}
       else{
        if(!baseline.current)await preserveOriginal(state);
        const applied=await apply.current(readPayload(remote.payload,state.selectedId),local);
        if(applied)latest.current=applied;
        if(remoteIsLegacy&&applied){
         const upgraded=await write(remote,syncPayload(applied));await remember(upgraded);
        }else{
         await remember(remote);
        }
        pending.current=null;view("linked","클라우드에서 최신 일정을 가져왔어요.");
       }
      }else if(runAction==="upload-first"){
       if(remote){pending.current=remote;view("choose","이미 클라우드 저장본이 있어요. 여행을 가져올지 선택해 주세요.");}
       else{
        await preserveOriginal(state);
        if(syncPayload(latest.current)!==local)throw Error("local-changed");
        const saved=await write(null,local);await remember(saved);pending.current=null;view("linked","이 기기의 여행이 클라우드에 저장됐어요.");
       }
      }else if(runAction==="pull-confirm"){
       if(!remote||remote.revision!==pending.current?.revision||remote.payload!==pending.current?.payload){pending.current=remote;view("choose","클라우드 저장본이 바뀌었어요. 다시 확인해 주세요.");}
       else if(!current()||syncPayload(latest.current)!==local){view("conflict","이 기기의 여행이 수정됐어요. 다시 확인해 주세요.");}
       else{
        if(!baseline.current)await preserveOriginal(state);
        const applied=await apply.current(readPayload(remote.payload,state.selectedId),local);
        if(applied)latest.current=applied;
        if(remoteIsLegacy&&applied){
         const upgraded=await write(remote,syncPayload(applied));await remember(upgraded);
        }else{
         await remember(remote);
        }
        pending.current=null;view("linked","클라우드 여행을 가져왔어요.");
       }
      }else if(choice==="same"){
       if(!baseline.current)await preserveOriginal(state);
       if(remoteIsLegacy){
        const upgraded=await write(remote,local);await remember(upgraded);
       }else{
        await remember(remote);
       }
       pending.current=null;view("linked","동기화 완료");
      }else if(choice==="pull"){
       if(syncPayload(latest.current)!==local){view("conflict","다른 기기와 이 기기에서 모두 여행이 수정됐어요.");pending.current=remote;}
       else{
        if(!baseline.current)await preserveOriginal(state);
        const applied=await apply.current(readPayload(remote.payload,state.selectedId),local);
        if(applied)latest.current=applied;
        if(remoteIsLegacy&&applied){
         const upgraded=await write(remote,syncPayload(applied));await remember(upgraded);
        }else{
         await remember(remote);
        }
        pending.current=null;view("linked","다른 기기에서 수정한 여행을 가져왔어요.");
       }
      }else if(choice==="push"){
       if(syncPayload(latest.current)!==local)throw Error("local-changed");
       const saved=await write(remote,local);await remember(saved);pending.current=null;view("linked","동기화 완료");
     }else if(choice==="conflict"&&remote.revision>compareBase.revision){
      const {state:merged,clashes,movedPhotos}=mergeStates(readPayload(compareBase.payload,state.selectedId),readPayload(local,state.selectedId),readPayload(remote.payload,state.selectedId));
      await reviveFiles(compareBase,remote,merged);
      const applied=await apply.current(merged,local,[clashes?"두 기기에서 각각 수정한 "+clashes+"개 항목은 이 기기의 내용으로 저장했어요.":"",movedPhotos?"두 기기에서 같은 칸에 올린 하루 사진은 모두 그 칸에 남겼어요.":""].filter(Boolean).join(" "));
      latest.current=applied;
      // 합친 결과는 remote를 이미 포함하므로, 아래 저장이 실패해도 다음 동기화가 이어서 올린다.
      await remember(remote);
      const payload=syncPayload(applied);
      if(payload!==remote.payload)await remember(await write(remote,payload));
      pending.current=null;view("linked","두 기기에서 수정한 내용을 합쳤어요.");
     }else{
      pending.current=remote;
      if(choice==="start"||choice==="missing"){view("start","아직 공유한 여행이 없어요. 일정이 있는 기기에서 먼저 저장해 주세요.");}
      else{view(choice==="choose"?"choose":"conflict",choice==="choose"?"이미 공유한 여행이 있어요. 가져오면 이 기기의 기록이 바뀌어요.":"두 기기에서 바꾼 내용이 달라 동기화를 멈췄어요. 어느 기록을 남길지 선택해 주세요.");}
     }
    }catch(error){
     view(["concurrent-sync","local-changed"].includes(error?.message)?"check":"error",error?.message==="concurrent-sync"?"다른 기기에서 수정됐어요. 다시 확인할게요.":msgFor(error),error?.code==="permission-denied"||/너무 커|클라우드 (여행|저장본)|여행 데이터 형식|버전 7/.test(error?.message||""));}
    if(queuedAction.current&&mounted.current){
     curAction=queuedAction.current;
     queuedAction.current=null;
    }
   }
  }finally{
   working.current=false;
  }
 },[ready]);
 const connected=ready&&access==="open"&&!!data;
 useEffect(()=>{
  if(!connected||!signedInRef.current)return;
  let stopped=false,unsubscribe,retry,offlineTimer;
  const ref=doc(db.current,SHARED_COLLECTION,SHARED_DOCUMENT);
  const listen=()=>{
   unsubscribe=onSnapshot(ref,{includeMetadataChanges:true},snap=>{
    if(stopped||snap.metadata.hasPendingWrites)return;
    if(snap.metadata.fromCache){
     // 연결이 오래 끊기면 서버 재확인을 시도한다. 캐시를 원격 기준으로 삼지 않는다.
     if(!offlineTimer)offlineTimer=setTimeout(()=>{offlineTimer=null;sync();},5000);
     return;
    }
    clearTimeout(offlineTimer);
    offlineTimer=null;
    // 서버 확인보다 앞서 로컬에서 보낸 쓰기나 이미 처리한 알림은 다시 적용하지 않는다.
    const base=baseline.current;
    if(base&&snap.exists()&&snap.data().revision<base.revision)return;
    sync("auto",snap);
   },error=>{
    if(stopped)return;
    S({kind:"error",text:msgFor(error),blocked:error.code==="permission-denied"});
    retry=setTimeout(listen,30000);
   });
  };
  listen();
  const resume=()=>sync();
  window.addEventListener("online",resume);
  document.addEventListener("visibilitychange",resume);
  return()=>{
   stopped=true;
   unsubscribe?.();
   clearTimeout(retry);
   clearTimeout(offlineTimer);
   window.removeEventListener("online",resume);
   document.removeEventListener("visibilitychange",resume);
  };
 },[connected,sync]);
 // 입력이 연달아 들어오면 짧게 묶고, 편집 화면에서 보류한 변경도 닫자마자 확인한다.
 const deferred=useRef(false);
 // 로컬 저장은 그대로 두고 여러 장을 담는 동안에만 공동 기록 쓰기를 묶는다.
 const importDeadline=useRef(0);
 useEffect(()=>{
  if(!connected)return;
  if(!importing)importDeadline.current=0;
  if(formOpen){deferred.current=true;return;}
  if(importing&&!importDeadline.current)importDeadline.current=Date.now()+5000;
  const timer=setTimeout(()=>{
   importDeadline.current=0;
   const force=deferred.current;
   deferred.current=false;
   if(!force&&baseline.current){
    try{if(syncPayload(data)===baseline.current.payload)return;}catch{}
   }
   sync();
  },importing?Math.max(0,importDeadline.current-Date.now()):100);
  return()=>clearTimeout(timer);
 },[connected,data,formOpen,importing,sync]);
 // 실패한 쓰기는 새 변경 알림이 없어도 다시 보낸다.
 useEffect(()=>{
  if(!connected||status.blocked||!["check","error"].includes(status.kind))return;
  const timer=setTimeout(()=>sync(),status.kind==="check"?1500:20000);
  return()=>clearTimeout(timer);
 },[connected,status,sync]);
 useEffect(()=>{
  if(!ready||Platform.OS!=="web"||typeof window==="undefined")return;
  const onStorage=(e)=>{
   if(e.key!==META_KEY||!e.newValue)return;
   try{baseline.current=recordValue({schema:1,...JSON.parse(e.newValue)});}catch{}
  };
  window.addEventListener("storage",onStorage);
  return()=>window.removeEventListener("storage",onStorage);
 },[ready]);
 const login=useCallback(async password=>{
  await signIn(password);signedInRef.current=true;if(mounted.current)setAccess("open");sync();
 },[sync]);
 const readSharedIds=useCallback(async tx=>{
  const ref=doc(db.current,SHARED_COLLECTION,SHARED_DOCUMENT);
  const snap=tx?await tx.get(ref):await getDocFromServer(ref);
  return snap.exists()?photoIds(readPayload(recordValue(snap.data()).payload,latest.current?.selectedId)):new Set();
 },[]);
 return {supported,ready,status,sync,access,login,logout:signOutDevice,readSharedIds};
}
