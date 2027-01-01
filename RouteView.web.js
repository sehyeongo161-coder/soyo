import React,{useRef,useEffect} from 'react'
export default function RouteView({html,onPick,onSelect,onViewport,keepCamera,nonCameraKey}){
 const frame=useRef(null)
 const loadedRef=useRef(false)
 const lastNonCameraRef=useRef(null)
 useEffect(()=>{
  if(!frame.current)return
  if(loadedRef.current&&keepCamera&&lastNonCameraRef.current===nonCameraKey)return
  loadedRef.current=true
  lastNonCameraRef.current=nonCameraKey
  frame.current.srcdoc=html
 },[html,keepCamera,nonCameraKey])
 useEffect(()=>{
  if(!onPick&&!onSelect&&!onViewport)return
  function receive(e){
   if(e.source!==frame.current?.contentWindow)return
   if(e.data?.type==='soyo-viewport')onViewport?.(e.data.value)
   else if(e.data?.type==='soyo-pin')onPick?.(e.data.p)
   else if(e.data?.type==='soyo-select')onSelect?.(e.data.value)
  }
  window.addEventListener('message',receive)
  return ()=>window.removeEventListener('message',receive)
 },[onPick,onSelect,onViewport])
 return <iframe ref={frame} title={onPick?'일정 위치 선택':'일차별 여행 동선'} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" style={{width:'100%',height:'100%',border:0}}/>
}
