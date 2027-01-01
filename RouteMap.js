import MapProvider from './MapProvider'
import React from 'react'
import RouteView from './RouteView'
const {css,js,license}=require('./leafletAssets.json')
const {valid}=require('./route')
const {markerMarkup,MARKER_WIDTH,MARKER_HEIGHT,candidateMarkerMarkup,CANDIDATE_SIZE,SELECTED_NAME_STYLE,PIN_MOTION}=require('./mapMarker')
const base=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>${css}
body,html,#map{margin:0;width:100%;height:100%;background:#F9F1DD}
.soyo-marker>[data-pin-badge]{outline:3px solid transparent}
.soyo-marker.selected>[data-pin-badge]{outline-color:#ffbf60;transform:scale(${PIN_MOTION.scale})}
@media (prefers-reduced-motion:no-preference){
 .soyo-marker>[data-pin-badge]{transition:transform ${PIN_MOTION.clear}ms ${PIN_MOTION.easing},outline-color ${PIN_MOTION.clear}ms ${PIN_MOTION.easing}}
 .soyo-marker.selected>[data-pin-badge]{transition-duration:${PIN_MOTION.select}ms}
}
.leaflet-control-attribution{font-size:10px}
.leaflet-control-zoom{margin-top:92px!important;margin-right:16px!important;border:2px solid #392F26!important;box-shadow:2px 2px 0 #392F26;border-radius:12px!important;overflow:hidden}
.leaflet-control-zoom a{background:#FFFCF3!important;color:#392F26!important}
.soyo-marker [data-selected-name]{${SELECTED_NAME_STYLE}}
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
let active=stops.find(x=>x.n===focus)||candidates.find(x=>x.id===focusCandidate)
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
map.attributionControl.addAttribution('<a target="_blank" href="https://openfreemap.org">OpenFreeMap</a> | © <a target="_blank" href="https://openmaptiles.org/">OpenMapTiles</a> | © <a target="_blank" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>')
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
function badge(stop){
 const width=stop.candidate?candidateSize:stop.n==='+'?markerHeight:markerWidth
 const height=stop.candidate?candidateSize:markerHeight
 // 처음부터 선택된 핀은 DOM에 붙기 전에 최종 크기를 지정한다.
 return L.divIcon({className:stop===active?'soyo-marker selected':'soyo-marker',iconSize:[width,height],iconAnchor:[width/2,height/2],html:stop.markerHtml})
}
function sendMsg(msg){
 if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(msg))
 else parent.postMessage(msg,'*')
}
const details=document.createElement('button')
details.type='button'
details.setAttribute('data-selected-name','')
L.DomEvent.disableClickPropagation(details)
details.addEventListener('click',e=>{
 e.stopPropagation()
 if(active)sendMsg({type:'soyo-select',value:active.candidate?{candidateId:active.id,openInfo:true}:{n:active.n,openInfo:true}})
})
const pins=all.map(s=>{
 const m=L.marker(s.p,{icon:badge(s),title:s.title,keyboard:true,riseOnHover:true,zIndexOffset:s.candidate?0:20}).addTo(map)
 m.on('click',()=>{
  if(s===active)return
  if(!pick){
   userMoved=true
   selectMarker(s)
  }
  sendMsg({type:'soyo-select',value:s.candidate?{candidateId:s.id}:{n:s.n}})
 })
 return m
})
function refreshNames(){
 const size=map.getSize()
 const points=pins.map(m=>map.latLngToContainerPoint(m.getLatLng()))
 const visible=points.filter(p=>p.x>=0&&p.x<=size.x&&p.y>=0&&p.y<=size.y)
 const selected=points[all.indexOf(active)]
 let selectedName
 if(visible.includes(selected)){
  const below=selected.y<125&&selected.y+52<=size.y
  details.style.display='block'
  details.style.top=below?'calc(100% + 4px)':'auto'
  details.style.bottom=below?'auto':'calc(100% + 4px)'
  details.style.setProperty('--left-edge',4-selected.x+'px')
  details.style.setProperty('--right-edge',size.x-selected.x-4+'px')
  const inset=Math.min(114,size.x/2)
  selectedName={x:Math.max(inset,Math.min(size.x-inset,selected.x)),y:selected.y+(below?35:-35)}
 }else details.style.display='none'
 const names=[]
 points.forEach(({x,y},i)=>{
  const label=pins[i].getElement()?.querySelector('[data-place-name]')
  if(!label)return
  const show=all[i]!==active&&x>=48&&x<=size.x-48&&y+38<=size.y&&y>=0&&
   !(selectedName&&Math.abs(x-selectedName.x)<164&&Math.abs(y+28-selectedName.y)<27)&&
   !visible.some(p=>p!==points[i]&&Math.abs(x-p.x)<72&&p.y>y-12&&p.y<y+62)&&
   !names.some(p=>Math.abs(x-p.x)<100&&Math.abs(y-p.y)<22)
  label.style.display=show?'block':'none'
  if(show)names.push(points[i])
 })
}
function reportViewport(){
 if(pick)return
 const c=map.getCenter().wrap()
 sendMsg({type:'soyo-viewport',value:{center:[c.lat,c.lng],zoom:map.getZoom(),moved:userMoved}})
}
map.on('moveend',()=>{refreshNames();reportViewport()})
reportViewport()
// keepCamera에서는 WebView를 다시 읽지 않으므로 핀도 여기에서 갱신한다.
function selectMarker(next){
 if(active && active!==next){
  const old=pins[all.indexOf(active)]
  old.getElement()?.classList.remove('selected')
  old.setZIndexOffset(active.candidate?0:20)
 }
 active=next
 if(active){
  const pin=pins[all.indexOf(active)]
  const el=pin.getElement()
  el.classList.add('selected')
  details.textContent=el.querySelector('[data-place-name]')?.textContent||'장소'
  el.appendChild(details)
  pin.setZIndexOffset(1000)
 }else details.remove()
 refreshNames()
}
selectMarker(active)
if(!pick)map.on('click',()=>{
 if(!active)return
 userMoved=true
 selectMarker(null)
 sendMsg({type:'soyo-select',value:null})
})
let timer
new ResizeObserver(()=>{map.invalidateSize({pan:true,animate:false});clearTimeout(timer);timer=setTimeout(()=>{if(!pick&&!userMoved)fit();refreshNames()},130)}).observe(document.getElementById('map'))
if(pick){
 let marker=data.initialPin?L.marker(data.initialPin,{icon:badge({n:"+",markerHtml:pickMarkerHtml}),interactive:false}).addTo(map):null
 map.on('click',e=>{
 const p=[+e.latlng.lat.toFixed(6),+e.latlng.wrap().lng.toFixed(6)]
 if(Math.abs(p[0])>=85)return
 if(marker)marker.remove()
 marker=L.marker(p,{icon:badge({n:'+',markerHtml:pickMarkerHtml}),interactive:false}).addTo(map)
 const msg={type:'soyo-pin',p}
 if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(msg))
 else parent.postMessage(msg,'*')
 })
}
`
export default function RouteMap({stops=[],candidates=[],center,zoom,focus,focusCandidate,tint,day=0,initialPin,onPick,trip,onSelect,onViewport,fitVersion,keepCamera}){
 const payload=JSON.stringify({stops:stops.map(s=>({...s,markerHtml:markerMarkup(s.n,s.type,tint,false,s.title)})),candidates:candidates.filter(s=>valid(s.p)).map(s=>({...s,candidate:true,markerHtml:candidateMarkerMarkup(s.type,false,s.title)})),center,zoom,focus,focusCandidate,tint,day,initialPin,pick:!!onPick,markerWidth:MARKER_WIDTH,markerHeight:MARKER_HEIGHT,candidateSize:CANDIDATE_SIZE,pickMarkerHtml:markerMarkup('+',null,tint,true)}).replace(/</g,'\\u003c')
 const nonCameraKey=JSON.stringify({stops,candidates,day,tint,fitVersion,initialPin,pick:!!onPick})
 const html=base+'<script>const data='+payload+';'+logic+'</script><!--'+license+'--></html>'
 return <MapProvider {...{stops,candidates,center,zoom,focus,focusCandidate,tint,day,initialPin,onPick,trip,onSelect,onViewport,fitVersion,keepCamera}}><RouteView onViewport={onViewport} html={html} onPick={onPick?(p=>{if(valid(p))onPick(p)}):undefined} onSelect={onSelect} keepCamera={keepCamera} nonCameraKey={nonCameraKey}/></MapProvider>
}
