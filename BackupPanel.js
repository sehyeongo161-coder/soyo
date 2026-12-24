import React, { useState } from "react";
import { View, Text, Platform } from "react-native";
import { TossButton, theme, cardShadow } from "./ui";
const { encodeBackup, decodeBackup, backupSummary, MAX_FILE_BYTES } = require("./backup");
const muted={fontSize:13,color:theme.inkSub,lineHeight:20};
const box={backgroundColor:theme.surface,borderRadius:24,padding:22,gap:12,...cardShadow};
const title={fontSize:18,fontWeight:"800",color:theme.ink};
function chooseFile(onFile) {
  const input=document.createElement("input");
  input.type="file";input.accept=".json,application/json";
  input.style.display="none";document.body.appendChild(input);
  const cleanup=()=>input.remove();
  input.addEventListener("cancel",cleanup,{once:true});
  input.addEventListener("change",()=>{const file=input.files?.[0];cleanup();if(file)onFile(file)},{once:true});
  input.click();
}
export default function BackupPanel({data,restore,readPrevious,readSharedOriginal,recoverFootprints}) {
  const [pending,setPending]=useState(null),[busy,B]=useState(false),[message,M]=useState("");
  const web=Platform.OS==="web"&&typeof document!=="undefined";
  const summary=backupSummary(data);
  function download(state=data,label="soyo") {
    try {
      const link=document.createElement("a");
      const url=URL.createObjectURL(new Blob([encodeBackup(state)],{type:"application/json"}));
      link.href=url;link.download=label+"-"+new Date().toISOString().slice(0,10)+".json";
      document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      M("백업 파일을 만들었어요. 파일을 휴대폰에 보낸 뒤 가져오세요.");
    } catch { M("파일을 만들지 못했어요. 브라우저의 다운로드 설정을 확인해 주세요."); }
  }
  async function original() {
    try {const state=await readSharedOriginal();if(!state){M("최초 공동 동기화 백업이 아직 없어요.");return;}download(state,"soyo-before-share");}
    catch{M("최초 저장본을 읽지 못했어요.");}
  }
  async function read(file) {
    M("");setPending(null);
    try {
      if(file.size>MAX_FILE_BYTES) throw Error("백업 파일이 너무 커요.");
      const state=decodeBackup(await file.text());
      setPending({state,label:file.name});
    } catch(e){M(e.message||"파일을 읽지 못했어요.");}
  }
  async function previous() {
    M("");setPending(null);
    try {const state=await readPrevious();if(!state){M("복원할 이전 저장본이 아직 없어요.");return;}setPending({state,label:"이 기기의 이전 저장본"});}
    catch{M("이전 저장본을 열지 못했어요.");}
  }
  async function recoverMyFootprints() {
    if(!recoverFootprints||busy)return;
    M("");B(true);
    try {
      const res=await recoverFootprints();
      if(res.addedCities>0||res.addedVisits>0){
        M(`발자취 ${res.addedCities}개 지역 · 방문 기록 ${res.addedVisits}건을 복구해서 합쳤어요! (현재 총 ${res.totalCities}개 지역 · 자동 동기화됨)`);
      }else{
        M("이 기기의 이전 백업에는 추가로 복구할 발자취가 없어요. 발자취를 기록했던 다른 기기(휴대폰 또는 PC)에서 눌러보세요.");
      }
    }catch{M("발자취 복구 중 오류가 발생했어요.");}
    finally{B(false);}
  }
  async function apply() {
    if(!pending||busy)return;
    B(true);
    try { await restore(pending.state);setPending(null);M("여행을 복원했어요. 내 여행에서 확인해 보세요."); }
    catch { M("저장하지 못했어요. 현재 기기의 데이터는 지우지 마세요."); }
    finally { B(false); }
  }
  return <View style={box}>
    <Text style={title}>여행 백업 및 기기 이전</Text>
    <Text style={muted}>컴퓨터에 저장한 일정을 파일로 내보내고, 휴대폰에서 같은 파일을 가져오세요. 이 백업 파일은 기기에 저장돼요. 공동 동기화가 연결된 경우 복원한 여행도 공유될 수 있어요.</Text>
    <Text style={{...muted,fontWeight:"700"}}>현재 여행 {summary.trips}개 · 일정 {summary.schedules}개</Text>
    {web ? <>
      <TossButton title="이 기기 여행 내보내기" icon="download" solid onPress={()=>download()}/>
      {readSharedOriginal&&<TossButton title="공동 동기화 전 최초 여행 백업 내보내기" onPress={original}/>}
      <TossButton title="백업 파일 가져오기" icon="upload" onPress={()=>chooseFile(read)}/>
    </> : <Text style={muted}>백업 파일 이전은 웹 브라우저 또는 웹앱에서 이용할 수 있어요.</Text>}
    {recoverFootprints&&<TossButton title={busy?"복구 중…":"이전 저장본에서 발자취만 복구해서 합치기"} icon="map" onPress={recoverMyFootprints}/>}
    <TossButton title="가져오기 전 저장본 복원" onPress={previous}/>
    {pending && <View style={{backgroundColor:theme.inputBg,padding:14,borderRadius:14,gap:12}}>
      <Text style={{fontSize:15,fontWeight:"700",color:theme.ink}}>{pending.label}</Text>
      <Text style={muted}>여행 {backupSummary(pending.state).trips}개 · 일정 {backupSummary(pending.state).schedules}개를 가져옵니다. 이 기기의 현재 여행은 먼저 별도로 보관하고 파일의 내용으로 교체해요.</Text>
      <TossButton title={busy?"복원 중…":"이 백업으로 복원하기"} solid onPress={busy?undefined:apply}/>
      <TossButton title="취소" onPress={busy?undefined:()=>setPending(null)}/>
    </View>}
    {!!message&&<Text accessibilityRole="alert" style={muted}>{message}</Text>}
  </View>;
}
