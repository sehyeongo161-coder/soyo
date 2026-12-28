import MapProvider from './MapProvider'
import React from 'react'
import RouteView from './RouteView'
const {css,js,license}=require('./leafletAssets.json')
const {valid}=require('./route')
const {markerMarkup,MARKER_WIDTH,MARKER_HEIGHT,candidateMarkerMarkup,CANDIDATE_SIZE}=require('./mapMarker')
const base=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>${css}
body,html,#map{margin:0;width:100%;height:100%;background:#F9F1DD}
.leaflet-control-attribution{font-size:10px}
.leaflet-control-zoom{margin-top:92px!important;margin-right:16px!important;border:2px solid #392F26!important;box-shadow:2px 2px 0 #392F26;border-radius:12px!important;overflow:hidden}
.leaflet-control-zoom a,.leaflet-popup-content-wrapper,.leaflet-popup-tip{background:#FFFCF3!important;color:#392F26!important}
.leaflet-tooltip{font:bold 13px system-ui;color:#392F26;border-radius:10px;padding:7px 10px;max-width:190px;overflow:hidden;text-overflow:ellipsis}
.leaflet-popup-content-wrapper{border:1.6px solid #392F26;border-radius:12px!important;box-shadow:2px 2px 0 #392F26!important;padding:0!important}
.leaflet-popup-content{margin:0!important}
.soyo-popup-btn{display:inline-block;padding:8px 12px;font:700 13px system-ui;color:#392F26;white-space:nowrap;cursor:pointer;border:0;background:transparent}
#hint:empty{display:none}
#hint{position:absolute;bottom:28px;left:10px;z-index:600;pointer-events:none;background:#FFFCF3;padding:6px 10px;border-radius:10px;color:#195951;font:600 11px system-ui}
</style><div id="map"></div><div id="hint"></div><script>${js}\n</script>`
const logic=`
const map=L.map('map',{zoomControl:false,attributionControl:true,zoomSnap:.25,maxZoom:19,minZoom:2})
map.attributionControl.setPrefix(false)
L.control.zoom({position:'topright',zoomInTitle:'확대',zoomOutTitle:'축소'}).addTo(map)
const {stops,candidates,center,zoom,focus,focusCandidate,tint,pick,day,markerWidth,markerHeight,candidateSize,pickMarkerHtml}=data
document.documentElement.style.setProperty('--tint',tint)
const hint=document.getElementById('hint')
hint.textContent=pick?'지도를 눌러 위치 지정':''
const pts=stops.map(x=>x.p)
const all=[...stops,...candidates]
const fitPts=all.map(x=>x.p)
const active=stops.find(x=>x.n===focus)||candidates.find(x=>x.id===focusCandidate)
let userMoved=false,inFit=false
function fit(){
 if(map.getSize().y<120)return
 inFit=true;userMoved=false
 try{
  if(active)map.setView(active.p,16,{animate:false})
  else if(new Set(fitPts.map(String)).size>1){
   const edge=Math.min(104,Math.floor(map.getSize().y*.3))
   map.fitBounds(fitPts,{paddingTopLeft:[45,edge],paddingBottomRight:[65,edge],maxZoom:16,animate:false})
  }
  else map.setView(fitPts[0]||center,fitPts.length?15:zoom,{animate:false})
 }finally{inFit=false}
}
map.on('dragstart',()=>{userMoved=true})
map.on('zoomstart',()=>{if(!inFit)userMoved=true})
map.setView(center,zoom)
fit()
map.attributionControl.addAttribution('<a target="_blank" href="https://openfreemap.org">OpenFreeMap</a> · © <a target="_blank" href="https://openmaptiles.org/">OpenMapTiles</a> · © <a target="_blank" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>')
try{
const layer=L.maplibreGL({style:'https://tiles.openfreemap.org/styles/liberty',attributionControl:false,interactive:false}).addTo(map)
const glMap=layer.getMaplibreMap&&layer.getMaplibreMap()
if(glMap){
 const paint=(id,prop,val)=>{if(!id)return;try{glMap.setPaintProperty(id,prop,val)}catch(_){}}
 const applyPastel=()=>{
  let layers=[]
  try{layers=glMap.getStyle()?.layers||[]}catch(_){return}
  for(const l of layers){
   const id=l.id||''
   if(!id)continue
   if(l.type==='background')paint(id,'background-color','#FAF4E4')
   else if(l.type==='fill'){
    if(/water|ocean|lake|river/i.test(id))paint(id,'fill-color','#BCE3EA')
    else if(/park|wood|grass|forest|garden|meadow|green|cemetery/i.test(id)){
     paint(id,'fill-color','#D7ECE1')
     if(id==='park')paint(id,'fill-outline-color','#B7D9C8')
    }
    else if(/building/i.test(id))paint(id,'fill-color','#F0E6CE')
   }else if(l.type==='fill-extrusion'&&/building/i.test(id)){
    paint(id,'fill-extrusion-color','#F0E6CE')
   }else if(l.type==='line'){
    if(/waterway/i.test(id))paint(id,'line-color','#BCE3EA')
    else if(id==='park_outline')paint(id,'line-color','#C7E2D4')
   }
  }
 }
 if(glMap.isStyleLoaded&&glMap.isStyleLoaded())applyPastel()
 else glMap.once('style.load',applyPastel)
}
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
 return m
})
let leaders=[]
function spread(){
 leaders.forEach(l=>l.remove());leaders=[]
 const taken=[]
 const order=all.map((_,i)=>i).sort((a,b)=>(all[b]===active?1:0)-(all[a]===active?1:0))
 order.forEach(i=>{
 const m=pins[i]
 const a=map.latLngToLayerPoint(m.getLatLng())
 let q=a
 for(let k=0;k<180&&taken.some(b=>Math.abs(b.x-q.x)<markerWidth+3&&Math.abs(b.y-q.y)<markerHeight+3);k++){
 const angle=k*2.4,r=38+Math.floor(k/6)*19
 q=a.add([Math.cos(angle)*r,Math.sin(angle)*r])
 }
 taken.push(q)
 if(q!==a)leaders.push(L.polyline([m.getLatLng(),map.layerPointToLatLng(q)],{color:all[i].candidate?'#806F5C':tint,weight:1.5,interactive:false}).addTo(map))
 const offset=q.subtract(a)
 m.setIcon(badge(all[i],[offset.x,offset.y]))
 if(m.getPopup()){
  m.getPopup().options.offset=[offset.x,offset.y-18]
  if(m.isPopupOpen&&m.isPopupOpen())m.getPopup().update()
 }
 })
}
map.on('zoomend',spread);spread()
const activeIdx=all.indexOf(active)
if(activeIdx>=0)pins[activeIdx].openPopup()
let timer
new ResizeObserver(()=>{map.invalidateSize({pan:true,animate:false});clearTimeout(timer);timer=setTimeout(()=>{if(!pick&&!userMoved)fit();spread()},130)}).observe(document.getElementById('map'))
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
