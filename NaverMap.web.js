import React,{useEffect,useRef,useState} from 'react'
import {drawNaver} from './naverLayer'
const client=process.env.EXPO_PUBLIC_NAVER_MAP_ID
let loading,unavailable=false,warmStyleInjected=false
function injectWarmStyle(){
 if(warmStyleInjected||typeof document==='undefined')return
 warmStyleInjected=true
 const style=document.createElement('style')
 style.textContent='.soyo-naver-warm{background:#F6F0E2}.soyo-naver-warm img[src*="pstatic.net"],.soyo-naver-warm img[src*="naver"]{filter:sepia(0.11) saturate(0.94) brightness(1.01) hue-rotate(-3deg)}'
 document.head?.appendChild(style)
}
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
 const apiRef=useRef(null)
 useEffect(()=>{
  callback.current=onPick
  selectCb.current=onSelect
 },[onPick,onSelect])
 const [failed,fail]=useState(false)
 const config=JSON.stringify({...options,pick:!!onPick})
 const enabled=client&&typeof window!=='undefined'&&/^https?:$/.test(window.location.protocol)
 useEffect(()=>()=>{
  try{apiRef.current?.()}catch(error){console.warn("NAVER map cleanup failed",error)}
  apiRef.current=null
 },[])
 useEffect(()=>{
  if(!enabled||failed||unavailable)return
  injectWarmStyle()
  let active=true
  const next=JSON.parse(config)
  if(apiRef.current?.update){
   apiRef.current.update(next)
   return
  }
  const fallback=()=>{if(active)fail(true)}
  const timer=setTimeout(fallback,15000)
  window.addEventListener('soyo-map-error',fallback)
  sdk().then(m=>{
   if(!active||unavailable||!root.current)return
   clearTimeout(timer)
   apiRef.current=drawNaver(m,root.current,next,p=>callback.current?.(p),v=>selectCb.current?.(v))
  }).catch(fallback)
  return ()=>{active=false;clearTimeout(timer);window.removeEventListener('soyo-map-error',fallback)}
 },[config,failed,enabled])
 if(!enabled)return children
 if(failed||unavailable)return <div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column'}}><div role="status" style={{padding:4,fontSize:12,color:'#974721',background:'#FFF3CE'}}>네이버 지도 연결 실패 · 기본 지도 사용 중</div><div style={{flex:1,minHeight:0}}>{children}</div></div>
 return <div ref={root} className="soyo-naver-warm" aria-label="네이버 지도" style={{width:'100%',height:'100%'}}/>
}
