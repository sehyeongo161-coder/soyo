import React,{useEffect,useRef,useState,useCallback} from "react";
import {View,Text,TextInput,Platform} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {initializeApp,getApps} from "firebase/app";
import {getFirestore,doc,getDoc,runTransaction,serverTimestamp} from "firebase/firestore/lite";
import {TossButton,theme,cardShadow} from "./ui";
import {startAuth,signIn,signOutDevice} from "./syncAuth";
const {FIREBASE_CONFIG}=require("./seed");
const {isAccessError,signInMessage,syncPayload,isLegacyPayload,readPayload,recordValue,recordEnvelope,decideSharedSync,SHARED_COLLECTION,SHARED_DOCUMENT,SHARED_ORIGINAL_KEY,isPristine}=require("./syncLogic");
const {mergeStates}=require("./mergeState");
export const META_KEY="soyo.shared.baseline.v1";
const supported=Platform.OS==="web"&&process.env.EXPO_PUBLIC_SOYO_SYNC_ENABLED==="true"&&!!FIREBASE_CONFIG.apiKey&&!!FIREBASE_CONFIG.projectId;
const msgFor=error=>{
 if(error?.message==="local-changed")return "동기화 도중 이 기기 여행이 수정되어 저장을 멈췄어요. 다시 확인해 주세요.";
 if(error?.message?.includes("여행 데이터가 너무 커"))return error.message;
 if(error?.code==="permission-denied")return "공동 저장 권한을 확인해야 해요. 이 기기의 여행은 그대로 보존돼요.";
 return "동기화하지 못했어요. 이 기기의 여행은 저장되어 있어요. 인터넷 연결을 확인해 주세요.";
};
export function useCloudSync(data,applyCloud,isEditing) {
 const [ready,R]=useState(false),[status,S]=useState({kind:"idle",text:"공동 여행을 확인하고 있어요."});
 const [signedIn,setSignedIn]=useState(false),signedInRef=useRef(false);
 const db=useRef(null),baseline=useRef(null),latest=useRef(data),apply=useRef(applyCloud),editing=useRef(isEditing),working=useRef(false),mounted=useRef(true),pending=useRef(null),queuedAction=useRef(null);
 useEffect(()=>{latest.current=data;apply.current=applyCloud;editing.current=isEditing;},[data,applyCloud,isEditing]);
 useEffect(()=>{
  mounted.current=true;
  if(!supported)return;
  let stopAuth=()=>{};
  (async()=>{
   try {
    const app=getApps()[0]||initializeApp(FIREBASE_CONFIG);
    const stop=await startAuth(app,value=>{signedInRef.current=value;if(mounted.current)setSignedIn(value);});
    if(!mounted.current){stop();return;}
    stopAuth=stop;db.current=getFirestore(app);
   }
   catch{if(mounted.current)S({kind:"error",text:"클라우드 설정을 확인해야 해요. 기기 여행은 그대로 보존돼요."});return;}
   try {
    const meta=JSON.parse(await AsyncStorage.getItem(META_KEY)||"null");
    if(meta)baseline.current=recordValue({schema:1,...meta});
   }catch{baseline.current=null;}
   if(mounted.current){R(true);S({kind:"check",text:"공동 저장본을 확인하고 있어요."});}
  })();
  return()=>{mounted.current=false;stopAuth();};
 },[]);
 const sync=useCallback(async(action="auto")=>{
  if(!supported||!latest.current||!ready)return;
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
     const snap=await getDoc(ref);
     if(!current())break;
     const remote=snap.exists()?(runAction==="push-force"?recordEnvelope:recordValue)(snap.data()):null;
     const remoteIsLegacy=!!remote&&isLegacyPayload(remote.payload);
     // 전환기: 클라우드가 구버전(v7)이면 v7 기준으로 비교해 가짜 충돌을 막고, v8로 승격해 구버전 기기의 덮어쓰기를 영구 차단
     const compareLocal=remoteIsLegacy?syncPayload(state,7):local;
     const compareBase=baseline.current&&(remoteIsLegacy!==isLegacyPayload(baseline.current.payload))
      ?{revision:baseline.current.revision,payload:syncPayload(readPayload(baseline.current.payload,state.selectedId),remoteIsLegacy?7:8)}
      :baseline.current;
     const choice=decideSharedSync(compareLocal,remote,compareBase,isPristine(state));
     if(runAction==="push-force"){
      if(!baseline.current)await preserveOriginal(state);
      if(syncPayload(latest.current)!==local)throw Error("local-changed");
      const saved=await write(remote,local);await remember(saved);pending.current=null;view("linked","이 기기 기준으로 클라우드에 저장했어요.");
      }else if(runAction==="pull-force"){
       if(!remote){view("start","클라우드에 저장된 여행이 아직 없어요. 먼저 PC에서 클라우드에 저장해 주세요.");}
       else{
        if(!baseline.current)await preserveOriginal(state);
        const applied=await apply.current(readPayload(remote.payload,state.selectedId),local);
        if(applied)latest.current=applied;
        if(remoteIsLegacy&&applied){
         const upgraded=await write(remote,syncPayload(applied));await remember(upgraded);
        }else{
         await remember(remote);
        }
        pending.current=null;view("linked","클라우드 최신 여행을 가져왔어요.");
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
      const {state:merged,clashes}=mergeStates(readPayload(compareBase.payload,state.selectedId),readPayload(local,state.selectedId),readPayload(remote.payload,state.selectedId));
      const applied=await apply.current(merged,local,clashes?"다른 기기와 같은 항목을 함께 수정해, 겹친 "+clashes+"곳은 이 기기의 내용으로 저장했어요.":"");
      latest.current=applied;
      // 합친 결과는 remote를 이미 포함하므로, 아래 저장이 실패해도 다음 동기화가 이어서 올린다.
      await remember(remote);
      const payload=syncPayload(applied);
      if(payload!==remote.payload)await remember(await write(remote,payload));
      pending.current=null;view("linked","두 기기에서 수정한 내용을 합쳤어요.");
     }else{
      pending.current=remote;
      if(choice==="start"||choice==="missing"){view("start","공동 여행이 아직 없어요. 일정이 있는 PC에서 먼저 공유를 시작하세요.");}
      else{view(choice==="choose"?"choose":"conflict",choice==="choose"?"공동 여행이 있어요. 이 기기의 기존 여행을 보존하고 공동 여행을 가져올 수 있어요.":"양쪽 기기에서 수정한 내용이 있어 자동 동기화를 멈췄어요. 먼저 이 기기 여행을 백업하고 가져오기 여부를 선택하세요.");}
     }
    }catch(error){
     if(isAccessError(error)&&!signedInRef.current)view("login","비밀번호를 입력하면 여행이 동기화돼요. 이 기기의 여행은 그대로 저장되어 있어요.",true);
     else view(["concurrent-sync","local-changed"].includes(error?.message)?"check":"error",error?.message==="concurrent-sync"?"다른 기기에서 수정됐어요. 다시 확인할게요.":msgFor(error),error?.code==="permission-denied"||/너무 커|클라우드 (여행|저장본)|여행 데이터 형식|버전 7/.test(error?.message||""));}
    if(queuedAction.current&&mounted.current){
     curAction=queuedAction.current;
     queuedAction.current=null;
    }
   }
  }finally{
   working.current=false;
  }
 },[ready]);
 useEffect(()=>{if(!ready||!data)return;const timer=setTimeout(()=>sync(),1500);return()=>clearTimeout(timer);},[ready,data,sync]);
 useEffect(()=>{
  if(!ready)return;
  const tick=()=>sync(),timer=setInterval(tick,15000);
  if(typeof window!=="undefined"){
   window.addEventListener("focus",tick);
   window.addEventListener("online",tick);
  }
  if(typeof document!=="undefined")document.addEventListener("visibilitychange",tick);
  return()=>{
   clearInterval(timer);
   if(typeof window!=="undefined"){
    window.removeEventListener("focus",tick);
    window.removeEventListener("online",tick);
   }
   if(typeof document!=="undefined")document.removeEventListener("visibilitychange",tick);
  };
 },[ready,sync]);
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
  await signIn(password);signedInRef.current=true;sync();
 },[sync]);
 return {supported,ready,status,sync,signedIn,login,logout:signOutDevice};
}
function AccessBox({cloud}){
 const [password,P]=useState(""),[busy,B]=useState(false),[message,M]=useState("");
 const submit=async()=>{
  if(busy)return;
  if(!password){M("비밀번호를 입력해 주세요.");return;}
  B(true);M("");
  try{await cloud.login(password);P("");}
  catch(error){M(signInMessage(error));}
  finally{B(false);}
 };
 if(cloud.signedIn)return <View style={{gap:8}}>
  <Text style={muted}>이 기기는 공용 비밀번호로 연결되어 있어요.</Text>
  <TossButton title="이 기기 연결 끊기" onPress={()=>cloud.logout().catch(()=>{})}/>
 </View>;
 return <View style={{gap:8,backgroundColor:theme.surfaceTint,padding:12,borderRadius:14}}>
  <Text style={{fontSize:14,fontWeight:"700",color:theme.ink}}>우리 여행 비밀번호</Text>
  <TextInput accessibilityLabel="우리 여행 비밀번호" secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password"
   value={password} onChangeText={P} onSubmitEditing={submit} placeholder="기기마다 한 번만 입력해요" placeholderTextColor={theme.gray}
   style={{fontSize:16,color:theme.ink,backgroundColor:theme.surface,borderRadius:12,paddingHorizontal:14,minHeight:48}}/>
  <TossButton solid title={busy?"확인 중…":"비밀번호로 연결"} onPress={submit}/>
  {!!message&&<Text accessibilityRole="alert" style={{...muted,color:theme.danger}}>{message}</Text>}
 </View>;
}
const muted={fontSize:13,color:theme.inkSub,lineHeight:20};
const box={backgroundColor:theme.surface,borderRadius:24,padding:22,gap:12,...cardShadow};
export default function CloudSyncPanel({cloud}){
 const [confirm,C]=useState(null);
 const {supported,status,sync}=cloud;
 const [prevKind,setPrevKind]=useState(status.kind);
 if(status.kind!==prevKind){setPrevKind(status.kind);C(null);}
 const isLinked=status.kind==="linked";
 const needsAction=["start","choose","conflict","error","login"].includes(status.kind);
 return <View style={box}>
  <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}>
   <Text style={{fontSize:18,fontWeight:"800",color:theme.ink}}>PC · 휴대폰 동기화</Text>
   {supported&&<View style={{flexDirection:"row",alignItems:"center",gap:5,paddingHorizontal:9,paddingVertical:4,borderRadius:99,backgroundColor:isLinked?theme.greenSoft:needsAction?theme.warnSoft:theme.inputBg}}>
    <View style={{width:7,height:7,borderRadius:99,backgroundColor:isLinked?theme.green:needsAction?theme.warn:theme.gray}}/>
    <Text style={{fontSize:11.5,fontWeight:"700",color:isLinked?theme.greenDark:needsAction?theme.warn:theme.inkSub}}>
     {isLinked?"연동됨":needsAction?"확인 필요":"확인 중"}
    </Text>
   </View>}
  </View>
  <Text style={muted}>PC에서 먼저 &apos;이 기기 기준으로 클라우드에 저장&apos;을 누르고, 휴대폰에서 &apos;클라우드 최신본 가져오기&apos;를 누르면 이후부터 모든 수정이 자동 연동돼요.</Text>
  {!supported?<Text style={muted}>공동 저장 서버가 설정되지 않았어요. 기존 기기의 여행은 그대로 유지돼요.</Text>:<>
   <AccessBox cloud={cloud}/>
   {status.kind==="login"?null:confirm==="push-force"?<View style={{gap:8,backgroundColor:theme.surfaceTint,padding:12,borderRadius:14}}>
    <Text style={muted}>현재 이 기기(PC)의 여행·발자취·경비 전체를 클라우드 기준으로 덮어쓸까요? 이후 다른 기기도 이 내용으로 동기화돼요.</Text>
    <TossButton solid title="네, 이 기기 기준으로 덮어쓰기" onPress={()=>{C(null);sync("push-force");}}/>
    <TossButton title="취소" onPress={()=>C(null)}/>
   </View>:confirm==="pull-force"?<View style={{gap:8,backgroundColor:theme.surfaceTint,padding:12,borderRadius:14}}>
    <Text style={muted}>클라우드에 저장된 최신 여행으로 이 기기를 맞출까요? 기존 이 기기 데이터는 백업으로 보존돼요.</Text>
    <TossButton solid title="네, 클라우드 최신본 가져오기" onPress={()=>{C(null);sync("pull-force");}}/>
    <TossButton title="취소" onPress={()=>C(null)}/>
   </View>:<View style={{gap:8}}>
    <TossButton solid title="이 기기(PC) 기준으로 클라우드에 저장" icon="upload" onPress={()=>C("push-force")}/>
    <TossButton title="클라우드(PC) 최신본 가져오기" icon="download" onPress={()=>C("pull-force")}/>
    <TossButton title="지금 동기화 확인" onPress={()=>sync()}/>
   </View>}
  </>}
  {supported&&<Text accessibilityRole="alert" style={muted}>{status.text}</Text>}
 </View>;
}
