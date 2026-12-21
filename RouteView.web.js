import React,{useRef,useEffect} from 'react'
export default function RouteView({html,onPick}){
 const frame=useRef(null)
 useEffect(()=>{
 if(!onPick)return
 function receive(e){if(e.source===frame.current?.contentWindow&&e.data?.type==='soyo-pin')onPick(e.data.p)}
 window.addEventListener('message',receive)
 return ()=>window.removeEventListener('message',receive)
 },[onPick])
 return <iframe ref={frame} title={onPick?'일정 위치 선택':'일차별 여행 동선'} srcDoc={html} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" style={{width:'100%',height:'100%',border:0}}/>
}
