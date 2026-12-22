import React,{useEffect,useRef,useState,useCallback} from "react";
import {View,Text,TextInput,Platform} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {initializeApp,getApps} from "firebase/app";
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut} from "firebase/auth";
import {getFirestore,doc,getDoc,runTransaction,serverTimestamp} from "firebase/firestore/lite";
import {TossButton,theme,cardShadow} from "./ui";
const {FIREBASE_CONFIG}=require("./seed");
const {syncPayload,readPayload,recordValue,decideSync}=require("./syncLogic");
const META_KEY="soyo.sync.baseline.v1";
const supported=Platform.OS==="web"&&process.env.EXPO_PUBLIC_SOYO_SYNC_ENABLED==="true"&&!!FIREBASE_CONFIG.apiKey&&!!FIREBASE_CONFIG.projectId;
const msgFor=error=>{
 if(error?.message==="local-changed")return "동기화 도중 이 기기 여행이 수정되어 저장을 멈췄어요. 다시 확인해 주세요.";
 if(error?.message?.includes("여행 데이터가 너무 커"))return error.message;
 if(error?.code==="permission-denied"||error?.code==="auth/operation-not-allowed")return "서버의 로그인 또는 비공개 저장 권한을 확인해야 해요. 이 기기의 여행은 그대로 보존돼요.";
 if(error?.code==="auth/invalid-credential"||error?.code==="auth/wrong-password"||error?.code==="auth/user-not-found")return "이메일과 비밀번호를 확인해 주세요.";
 if(error?.code==="auth/email-already-in-use")return "이미 등록된 이메일이에요. 로그인해 주세요.";
 if(error?.code==="auth/weak-password")return "비밀번호를 8자 이상으로 입력해 주세요.";
 return "동기화하지 못했어요. 이 기기의 여행은 저장되어 있어요. 인터넷 연결을 확인해 주세요.";
};
export function useCloudSync(data,applyCloud) {
 const [user,U]=useState(null),[ready,R]=useState(false),[status,S]=useState({kind:"idle",text:"로그인하면 기기 간 동기화를 시작할 수 있어요."});
 const auth=useRef(null),db=useRef(null),account=useRef(null),baseline=useRef(null),latest=useRef(data),apply=useRef(applyCloud),working=useRef(false),mounted=useRef(true),pending=useRef(null);
 latest.current=data;apply.current=applyCloud;
 useEffect(()=>{
  mounted.current=true;
  if(!supported)return;
  try { const app=getApps()[0]||initializeApp(FIREBASE_CONFIG);auth.current=getAuth(app);db.current=getFirestore(app); }
  catch{S({kind:"error",text:"클라우드 설정을 확인해야 해요. 기기 여행은 그대로 보존돼요."});return;}
  const unsubscribe=onAuthStateChanged(auth.current,async next=>{
   account.current=next;baseline.current=null;pending.current=null;R(false);U(next);
   if(!next){S({kind:"idle",text:"로그인하면 동기화할 수 있어요."});return;}
   try {
    const meta=JSON.parse(await AsyncStorage.getItem(META_KEY)||"null");
    if(account.current?.uid!==next.uid||!mounted.current)return;
    if(meta?.uid===next.uid)baseline.current=recordValue({schema:1,...meta});
    R(true);S({kind:"check",text:"클라우드 저장본을 확인하고 있어요."});
   }catch{if(account.current?.uid===next.uid&&mounted.current){R(true);S({kind:"check",text:"저장본을 다시 연결해 주세요."});}}
  });
  return()=>{mounted.current=false;unsubscribe();};
 },[]);
 const sync=useCallback(async(action="auto")=>{
  const who=account.current;
  if(!supported||!who||!latest.current||!ready||working.current)return;
  if(action==="auto"&&typeof document!=="undefined"&&document.visibilityState==="hidden")return;
  working.current=true;
  const ref=doc(db.current,"soyo_sync_v1",who.uid);
  const current=()=>mounted.current&&account.current?.uid===who.uid;
  const view=(kind,text)=>{if(current())S({kind,text})};
  const remember=async value=>{
   if(!current())return;
   await AsyncStorage.setItem(META_KEY,JSON.stringify({uid:who.uid,...value}));
   if(current())baseline.current=value;
  };
  const write=async(expected,payload)=>{
   return runTransaction(db.current,async tx=>{
    const snap=await tx.get(ref);
    const actual=snap.exists()?recordValue(snap.data()):null;
    if((actual?.revision??0)!==(expected?.revision??0)||(actual?.payload??null)!==(expected?.payload??null))throw Error("concurrent-sync");
    const revision=(actual?.revision??0)+1;
    tx.set(ref,{schema:1,revision,payload,updatedAt:serverTimestamp()});
    return {revision,payload};
   });
  };
  try{
   const state=latest.current,local=syncPayload(state);
   const snap=await getDoc(ref);
   if(!current())return;
   const remote=snap.exists()?recordValue(snap.data()):null;
   const choice=decideSync(local,remote,baseline.current);
   if(action==="upload-first"){
    if(remote){pending.current=remote;view("choose","이미 클라우드 저장본이 있어요. 여행을 가져올지 선택해 주세요.");return;}
    const saved=await write(null,local);await remember(saved);pending.current=null;view("linked","이 기기의 여행이 클라우드에 저장됐어요.");return;
   }
   if(action==="pull-confirm"){
    if(!remote||remote.revision!==pending.current?.revision||remote.payload!==pending.current?.payload){pending.current=remote;view("choose","클라우드 저장본이 바뀌었어요. 다시 확인해 주세요.");return;}
    if(!current()||syncPayload(latest.current)!==local){view("conflict","이 기기의 여행이 수정됐어요. 다시 확인해 주세요.");return;}
    await apply.current(readPayload(remote.payload,state.selectedId),local);
    await remember(remote);pending.current=null;view("linked","클라우드 여행을 가져왔어요.");return;
   }
   if(choice==="same"){await remember(remote);pending.current=null;view("linked","동기화 완료");return;}
   if(choice==="pull"){
    if(syncPayload(latest.current)!==local){view("conflict","다른 기기와 이 기기에서 모두 여행이 수정됐어요.");pending.current=remote;return;}
    await apply.current(readPayload(remote.payload,state.selectedId),local);
    await remember(remote);pending.current=null;view("linked","다른 기기에서 수정한 여행을 가져왔어요.");return;
   }
   if(choice==="push"){
    const saved=await write(remote,local);await remember(saved);pending.current=null;view("linked","동기화 완료");return;
   }
   pending.current=remote;
   if(choice==="start"||choice==="missing"){view("start","클라우드에 저장본이 없어요. 일정이 들어 있는 컴퓨터에서 먼저 동기화를 시작하세요.");return;}
   view(choice==="choose"?"choose":"conflict",choice==="choose"?"클라우드에 여행이 있어요. 기존 저장본을 가져올 수 있어요.":"양쪽 기기에서 수정한 내용이 있어 자동 동기화를 멈췄어요. 먼저 이 기기 여행을 백업하고 가져오기 여부를 선택하세요.");
  }catch(error){view(error?.message==="concurrent-sync"?"check":"error",error?.message==="concurrent-sync"?"다른 기기에서 수정됐어요. 다시 확인할게요.":msgFor(error));}
  finally{working.current=false;}
 },[ready]);
 useEffect(()=>{if(!ready||!user||!data)return;const timer=setTimeout(()=>sync(),1500);return()=>clearTimeout(timer);},[ready,user,data,sync]);
 useEffect(()=>{
  if(!ready||!user)return;
  const tick=()=>sync(),timer=setInterval(tick,60000);
  if(typeof window!=="undefined")window.addEventListener("focus",tick);
  if(typeof document!=="undefined")document.addEventListener("visibilitychange",tick);
  return()=>{clearInterval(timer);if(typeof window!=="undefined")window.removeEventListener("focus",tick);if(typeof document!=="undefined")document.removeEventListener("visibilitychange",tick);};
 },[ready,user,sync]);
 async function login(email,password,register){
  if(!auth.current||email.trim().length<3||password.length<8){S({kind:"error",text:"이메일과 8자 이상 비밀번호를 입력해 주세요."});return;}
  try{S({kind:"busy",text:"로그인 중…"});await (register?createUserWithEmailAndPassword:signInWithEmailAndPassword)(auth.current,email.trim(),password);}
  catch(error){S({kind:"error",text:msgFor(error)});}
 }
 async function logout(){
  try{await AsyncStorage.removeItem(META_KEY);baseline.current=null;await signOut(auth.current);}
  catch(error){S({kind:"error",text:msgFor(error)});}
 }
 return {supported,user,ready,status,sync,login,logout};
}
const muted={fontSize:13,color:theme.inkSub,lineHeight:20};
const box={backgroundColor:theme.surface,borderRadius:24,padding:22,gap:12,...cardShadow};
const input={backgroundColor:theme.inputBg,padding:14,borderRadius:12,fontSize:15,color:theme.ink,minHeight:48};
export default function CloudSyncPanel({cloud}){
 const [email,E]=useState(""),[password,P]=useState(""),[confirm,C]=useState(false);
 const {supported,user,status,sync,login,logout}=cloud;
 useEffect(()=>{C(false);P("");},[user?.uid,status.kind]);
 return <View style={box}>
  <Text style={{fontSize:18,fontWeight:"800",color:theme.ink}}>PC · 휴대폰 동기화</Text>
  <Text style={muted}>같은 계정으로 로그인한 기기에서 여행을 함께 저장해요. 기기별 기존 여행은 처음 연결할 때 자동으로 덮어쓰지 않아요.</Text>
  {!supported?<Text style={muted}>서버의 비공개 접근 규칙을 확인한 뒤 활성화할 수 있어요. 먼저 아래의 백업·기기 이전을 이용해 주세요.</Text>:!user?<>
   <TextInput accessibilityLabel="동기화 이메일" value={email} onChangeText={E} autoCapitalize="none" keyboardType="email-address" placeholder="이메일" style={input}/>
   <TextInput accessibilityLabel="동기화 비밀번호" secureTextEntry value={password} onChangeText={P} placeholder="비밀번호 (8자 이상)" style={input}/>
   <TossButton solid title="로그인" onPress={()=>login(email,password,false)}/>
   <TossButton title="동기화 계정 만들기" onPress={()=>login(email,password,true)}/>
  </>:<>
   <Text style={{...muted,fontWeight:"700"}}>{user.email||"로그인됨"}</Text>
   {status.kind==="start"&&<TossButton solid title="이 기기의 여행으로 동기화 시작" onPress={()=>sync("upload-first")}/>}
   {["choose","conflict"].includes(status.kind)&&<>{confirm?<><Text style={muted}>클라우드 여행으로 교체할까요? 이 기기의 기존 여행은 가져오기 전 저장본으로 보관됩니다.</Text><TossButton solid title="클라우드 여행 가져오기" onPress={()=>sync("pull-confirm")}/><TossButton title="취소" onPress={()=>C(false)}/></>:<TossButton solid title="클라우드 여행 가져오기…" onPress={()=>C(true)}/>}</>}
   <TossButton title="지금 동기화 확인" onPress={()=>sync()}/>
   <TossButton title="로그아웃 (기기 여행 보존)" onPress={logout}/>
  </>}
  {supported&&<Text accessibilityRole="alert" style={muted}>{status.text}</Text>}
 </View>;
}
