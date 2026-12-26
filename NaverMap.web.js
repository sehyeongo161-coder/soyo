import React,{useEffect,useRef,useState} from 'react'
import {drawNaver} from './naverLayer'
const client=process.env.EXPO_PUBLIC_NAVER_MAP_ID
let loading,unavailable=false
function sdk(){
 if(!loading)loading=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  const fail=error=>{if(!unavailable){loading=null;script.remove()}reject(error)}
  window.navermap_authFailure=()=>{
    unavailable=true
    window.dispatchEvent(new Event('soyo-map-error'))
    reject(new Error('NAVER authorization failed'))
  }
  script.src='https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId='+encodeURIComponent(client)
  script.onload=()=>window.naver?.maps?resolve(window.naver.maps):fail(new Error('SDK missing'))
  script.onerror=()=>fail(new Error('SDK unavailable'))
  document.head.appendChild(script)
 })
 return loading
}
export default function NaverMap({children,onPick,onSelect,...options}){
 const root=useRef(null), callback=useRef(onPick), selectCb=useRef(onSelect)
 const disposeRef=useRef(null), lastNonCameraRef=useRef(null)
 useEffect(()=>{
  callback.current=onPick
  selectCb.current=onSelect
 },[onPick,onSelect])
 const [failed,fail]=useState(false)
 const keepCamera=!!options.keepCamera
 const config=JSON.stringify({...options,pick:!!onPick})
 const nonCamera=JSON.stringify({
  stops:options.stops,
  candidates:options.candidates,
  day:options.day,
  tint:options.tint,
  fitVersion:options.fitVersion,
  initialPin:options.initialPin,
  pick:!!onPick,
 })
 const enabled=client&&typeof window!=='undefined'&&/^https?:$/.test(window.location.protocol)
 useEffect(()=>()=>{
  try{disposeRef.current?.()}catch(error){console.warn("NAVER map cleanup failed",error)}
  disposeRef.current=null
 },[])
 useEffect(()=>{
 if(!enabled||failed||unavailable)return
 if(disposeRef.current&&keepCamera&&lastNonCameraRef.current===nonCamera)return
 lastNonCameraRef.current=nonCamera
 let active=true
 const fallback=()=>{if(active)fail(true)}
 const timer=setTimeout(fallback,15000)
 window.addEventListener('soyo-map-error',fallback)
 sdk().then(m=>{
 if(!active||unavailable)return
 clearTimeout(timer)
 try{disposeRef.current?.()}catch(error){console.warn("NAVER map cleanup failed",error)}
 disposeRef.current=drawNaver(m,root.current,JSON.parse(config),p=>callback.current?.(p),v=>selectCb.current?.(v))
 }).catch(fallback)
 return ()=>{active=false;clearTimeout(timer);window.removeEventListener('soyo-map-error',fallback)}
 },[config,nonCamera,keepCamera,failed,enabled])
 if(!enabled)return children
 if(failed||unavailable)return <div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column'}}><div role="status" style={{padding:4,fontSize:12,color:'#974721',background:'#fff3db'}}>네이버 지도 연결 실패 · 기본 지도 사용 중</div><div style={{flex:1,minHeight:0}}>{children}</div></div>
 return <div ref={root} aria-label="네이버 지도" style={{width:'100%',height:'100%'}}/>
}
