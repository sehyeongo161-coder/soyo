import MapProvider from './MapProvider'
import React from 'react'
import RouteView from './RouteView'
const {css,js,license}=require('./leafletAssets.json')
const {valid}=require('./route')
const {markerMarkup,MARKER_WIDTH,MARKER_HEIGHT,candidateMarkerMarkup,CANDIDATE_SIZE}=require('./mapMarker')
const base=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>${css}
body,html,#map{margin:0;width:100%;height:100%;background:#eaf4e4}
.leaflet-control-attribution{font-size:10px}
.leaflet-control-zoom{border:0!important;box-shadow:0 2px 10px #244f1e28;border-radius:12px!important;overflow:hidden}
.leaflet-tooltip{font:bold 13px system-ui;color:#1f3b1b;border-radius:10px;padding:7px 10px;max-width:190px;overflow:hidden;text-overflow:ellipsis}
.leaflet-popup-content-wrapper{border-radius:12px!important;box-shadow:0 4px 14px rgba(17,25,23,0.16)!important;padding:0!important}
.leaflet-popup-content{margin:0!important}
.soyo-popup-btn{display:inline-block;padding:8px 12px;font:700 13px system-ui;color:#191F28;white-space:nowrap;cursor:pointer;border:0;background:transparent}
#hint{position:absolute;bottom:22px;left:10px;z-index:600;pointer-events:none;background:#fffffff2;padding:6px 10px;border-radius:10px;color:#2f6b24;font:600 11px system-ui}
</style><div id="map"></div><div id="hint"></div><script>${js}\n</script>`
const logic=`
const map=L.map('map',{zoomControl:false,attributionControl:true,zoomSnap:.25,maxZoom:19,minZoom:2})
map.attributionControl.setPrefix(false)
L.control.zoom({position:'topright'}).addTo(map)
const {stops,candidates,center,zoom,focus,focusCandidate,tint,pick,day,markerWidth,markerHeight,candidateSize,pickMarkerHtml}=data
document.documentElement.style.setProperty('--tint',tint)
const hint=document.getElementById('hint')
hint.textContent=pick?'지도를 눌러 위치 지정':(day+1)+'일차 · 일정 '+stops.length+'곳 · 후보 '+candidates.length+'곳'
const pts=stops.map(x=>x.p)
const all=[...stops,...candidates]
const fitPts=all.map(x=>x.p)
const active=stops.find(x=>x.n===focus)||candidates.find(x=>x.id===focusCandidate)
function fit(){
 if(map.getSize().y<120)return
 if(active)map.setView(active.p,16,{animate:false})
 else if(new Set(fitPts.map(String)).size>1)map.fitBounds(fitPts,{paddingTopLeft:[44,68],paddingBottomRight:[63,55],maxZoom:16,animate:false})
 else map.setView(fitPts[0]||center,fitPts.length?15:zoom,{animate:false})
}
map.setView(center,zoom)
fit()
map.attributionControl.addAttribution('<a target="_blank" href="https://openfreemap.org">OpenFreeMap</a> · © <a target="_blank" href="https://openmaptiles.org/">OpenMapTiles</a> · © <a target="_blank" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>')
try{
const layer=L.maplibreGL({style:'https://tiles.openfreemap.org/styles/liberty',attributionControl:false,interactive:false}).addTo(map)
}catch(e){hint.textContent='지도 로딩 오류';console.error(e)}
if(pts.length>1){
 L.polyline(pts,{color:'white',weight:7,opacity:.92,interactive:false}).addTo(map)
 L.polyline(pts,{color:tint,weight:4,dashArray:'8 7',opacity:1,interactive:false}).addTo(map)
}
function badge(stop,offset){
 const width=stop.candidate?candidateSize:stop.n==='+'?markerHeight:markerWidth
 const height=stop.candidate?candidateSize:markerHeight
 return L.divIcon({className:'soyo-marker',iconSize:[width,height],iconAnchor:[width/2-offset[0],height/2-offset[1]],html:stop.markerHtml})
}
function sendMsg(msg){
 if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(msg))
 else parent.postMessage(msg,'*')
}
const pins=all.map(s=>{
 const btn=document.createElement('button')
 btn.type='button'
 btn.className='soyo-popup-btn'
 btn.textContent=s.title+' ›'
 btn.addEventListener('click',e=>{
  e.stopPropagation()
  sendMsg({type:'soyo-select',value:s.candidate?{candidateId:s.id,openInfo:true}:{n:s.n,openInfo:true}})
 })
 const m=L.marker(s.p,{icon:badge(s,[0,0]),title:s.title,keyboard:true,riseOnHover:true,zIndexOffset:s===active?1000:s.candidate?0:20}).addTo(map)
 m.bindPopup(btn,{closeButton:false,autoPan:false,offset:[0,-18],minWidth:20})
 m.on('click',()=>{
  m.openPopup()
  sendMsg({type:'soyo-select',value:s.candidate?{candidateId:s.id}:{n:s.n}})
 })
 if(s===active)m.openPopup()
 return m
})
let leaders=[]
function spread(){
 leaders.forEach(l=>l.remove());leaders=[]
 const taken=[]
 pins.forEach((m,i)=>{
 const a=map.latLngToLayerPoint(m.getLatLng())
 let q=a
 for(let k=0;k<180&&taken.some(b=>Math.abs(b.x-q.x)<markerWidth+3&&Math.abs(b.y-q.y)<markerHeight+3);k++){
 const angle=k*2.4,r=38+Math.floor(k/6)*19
 q=a.add([Math.cos(angle)*r,Math.sin(angle)*r])
 }
 taken.push(q)
 if(q!==a)leaders.push(L.polyline([m.getLatLng(),map.layerPointToLatLng(q)],{color:all[i].candidate?'#9ca9a2':tint,weight:1.5,interactive:false}).addTo(map))
 const offset=q.subtract(a)
 m.setIcon(badge(all[i],[offset.x,offset.y]))
 if(m.getPopup())m.getPopup().options.offset=[offset.x,offset.y-18]
 })
}
map.on('zoomend',spread);spread()
let timer
new ResizeObserver(()=>{map.invalidateSize({pan:true,animate:false});clearTimeout(timer);timer=setTimeout(()=>{fit();spread()},130)}).observe(document.getElementById('map'))
if(pick){
 let marker=data.initialPin?L.marker(data.initialPin,{icon:badge({n:"+",markerHtml:pickMarkerHtml},[0,0]),interactive:false}).addTo(map):null
 map.on('click',e=>{
 const p=[+e.latlng.lat.toFixed(6),+e.latlng.wrap().lng.toFixed(6)]
 if(Math.abs(p[0])>=85)return
 if(marker)marker.remove()
 marker=L.marker(p,{icon:badge({n:'+',markerHtml:pickMarkerHtml},[0,0]),interactive:false}).addTo(map)
 const msg={type:'soyo-pin',p}
 if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(msg))
 else parent.postMessage(msg,'*')
 })
}
`
export default function RouteMap({stops=[],candidates=[],center,zoom,focus,focusCandidate,tint,day=0,initialPin,onPick,trip,onSelect,fitVersion,keepCamera}){
 const payload=JSON.stringify({stops:stops.map(s=>({...s,markerHtml:markerMarkup(s.n,s.type,tint,s.n===focus)})),candidates:candidates.filter(s=>valid(s.p)).map(s=>({...s,candidate:true,markerHtml:candidateMarkerMarkup(s.type,s.id===focusCandidate)})),center,zoom,focus,focusCandidate,tint,day,initialPin,pick:!!onPick,markerWidth:MARKER_WIDTH,markerHeight:MARKER_HEIGHT,candidateSize:CANDIDATE_SIZE,pickMarkerHtml:markerMarkup('+',null,tint,true)}).replace(/</g,'\\u003c')
 const nonCameraKey=JSON.stringify({stops,candidates,day,tint,fitVersion,initialPin,pick:!!onPick})
 const html=base+'<script>const data='+payload+';'+logic+'</script><!--'+license+'--></html>'
 return <MapProvider {...{stops,candidates,center,zoom,focus,focusCandidate,tint,day,initialPin,onPick,trip,onSelect,fitVersion,keepCamera}}><RouteView html={html} onPick={onPick?(p=>{if(valid(p))onPick(p)}):undefined} onSelect={onSelect} keepCamera={keepCamera} nonCameraKey={nonCameraKey}/></MapProvider>
}
