import React,{useEffect,useRef,useState} from "react";
import {drawGoogle} from "./googleLayer";
const key=process.env.EXPO_PUBLIC_GOOGLE_MAPS_JS_KEY;
const approved=process.env.EXPO_PUBLIC_GOOGLE_MAPS_QUOTA_VERIFIED==="true";
let loading,unavailable=false;
function sdk(){
 if(!loading)loading=new Promise((resolve,reject)=>{
   const finish=()=>{if(window.google?.maps?.marker)resolve(window.google.maps);else fail(Error("SDK unavailable"))};
   window.gm_authFailure=()=>{unavailable=true;window.dispatchEvent(new Event("soyo-google-error"));reject(Error("Google authorization failed"))};
   window.__soyoGoogleReady=finish;
   const script=document.createElement("script");
   const fail=error=>{if(!unavailable){loading=null;script.remove()}reject(error)};
   script.src="https://maps.googleapis.com/maps/api/js?key="+encodeURIComponent(key)+"&libraries=marker&loading=async&callback=__soyoGoogleReady&v=weekly&language=ko";
   script.onerror=()=>fail(Error("SDK unavailable"));document.head.appendChild(script);
 });return loading;
}
export default function GoogleMap({children,onPick,onSelect,onViewport,...options}){
 const root=useRef(null),adapter=useRef(null),latest=useRef(options),callbacks=useRef({onPick,onSelect,onViewport});
 const [failed,fail]=useState(false);
 const enabled=approved&&key&&typeof window!=="undefined"&&/^https?:$/.test(window.location.protocol);
 const config=JSON.stringify({...options,pick:!!onPick});
 useEffect(()=>{
   latest.current=JSON.parse(config);callbacks.current={onPick,onSelect,onViewport};
 },[config,onPick,onSelect,onViewport]);
 const point=options.stops?.find(s=>s.n===options.focus)?.p||options.stops?.[0]?.p||options.center||[20,0];
 const external="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(point.join(","));
 useEffect(()=>{
   if(!enabled||failed||unavailable)return;
   let active=true;
   const error=()=>{if(active)fail(true)};
   const timer=setTimeout(error,15000);
   window.addEventListener("soyo-google-error",error);
   sdk().then(g=>{
     if(!active||unavailable)return;clearTimeout(timer);
     adapter.current=drawGoogle(g,root.current,latest.current,
       p=>callbacks.current.onPick?.(p),n=>callbacks.current.onSelect?.(n),v=>callbacks.current.onViewport?.(v));
     const tileTimer=setTimeout(error,15000);
     const tiles=g.event.addListenerOnce(adapter.current.map,"tilesloaded",()=>clearTimeout(tileTimer));
     adapter.current.watchCleanup=()=>{clearTimeout(tileTimer);tiles.remove()};
   }).catch(error);
   return()=>{active=false;clearTimeout(timer);window.removeEventListener("soyo-google-error",error);adapter.current?.watchCleanup?.();adapter.current?.dispose();adapter.current=null};
 },[enabled,failed]);
 useEffect(()=>{adapter.current?.update(JSON.parse(config))},[config]);
 if(!enabled||failed||unavailable)return <div style={{height:"100%",display:"flex",flexDirection:"column"}}>
   <div role="status" style={{fontSize:12,padding:4,background:"#FFF3CE",color:"#392F26"}}>기본 지도 사용 중 (<a style={{color:"#195951",fontWeight:700}} href={external} target="_blank" rel="noreferrer">Google 지도에서 보기</a>)</div>
   <div style={{flex:1,minHeight:0}}>{children}</div>
 </div>;
 return <div style={{position:"relative",width:"100%",height:"100%"}}>
   <div ref={root} aria-label="Google 지도" style={{width:"100%",height:"100%"}}/>
 </div>;
}
