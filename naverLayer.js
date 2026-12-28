const {valid}=require('./route')
const {routePadding,createMarkerNode,MARKER_WIDTH,MARKER_HEIGHT,createCandidateNode,CANDIDATE_SIZE}=require('./mapMarker')
const {layoutPins}=require('./googleLayer')

function drawNaver(m,root,initial,onPick,onSelect){
 const point=p=>new m.LatLng(p[0],p[1])
 const initStops=(initial.stops||[]).filter(s=>valid(s.p))
 const initCandidates=(initial.candidates||[]).filter(s=>valid(s.p))
 const initAll=[...initStops,...initCandidates]
 const initSelected=initStops.find(s=>s.n===initial.focus)||initCandidates.find(s=>s.id===initial.focusCandidate)
 const map=new m.Map(root,{
  center:point(initSelected?.p||initial.initialPin||initAll[0]?.p||initial.center),
  zoom:initSelected?16:initial.zoom,
  zoomControl:true,
  zoomControlOptions:{position:m.Position.RIGHT_CENTER},
 })
 const mapHandlers=[],handlers=[],layers=[]
 let options=initial,selected=initSelected,all=initAll,pinRecords=[],disposed=false,userMoved=false,inFit=false

 function listenMap(type,fn){mapHandlers.push(m.Event.addListener(map,type,fn))}
 function listen(target,type,fn){handlers.push(m.Event.addListener(target,type,fn))}
 const popup=new m.InfoWindow({content:' ',borderWidth:0,pixelOffset:new m.Point(0,-6)})

 function clearLayers(){
  handlers.forEach(h=>m.Event.removeListener(h));handlers.length=0
  popup.close()
  layers.forEach(l=>l.setMap(null));layers.length=0
  pinRecords=[]
 }

 function spread(){
  if(disposed||!pinRecords.length||typeof map.getProjection!=='function')return
  const proj=map.getProjection()
  if(!proj||typeof proj.fromCoordToOffset!=='function')return
  const width=root.clientWidth||root.parentElement?.clientWidth||360
  const height=root.clientHeight||root.parentElement?.clientHeight||360
  const pins=[]
  for(const rec of pinRecords){
   const offset=proj.fromCoordToOffset(rec.coord)
   if(!offset)continue
   pins.push({
    x:offset.x,y:offset.y,w:rec.w,h:rec.h,priority:rec.priority,
    move(dx,dy){
     if(rec.el?.style)rec.el.style.transform=dx||dy?`translate(${dx}px,${dy}px)`:''
    },
   })
  }
  if(pins.length>1)layoutPins(pins,width,height)
 }

 function fit(){
  const hostHeight=root.clientHeight||root.parentElement?.clientHeight||0
  if(options.pick||hostHeight<125||!all.length)return
  inFit=true
  userMoved=false
  try{
   if(selected){
    map.setCenter(point(selected.p))
    if(typeof map.setZoom==='function')map.setZoom(16)
    return
   }
   const ys=all.map(s=>s.p[0]),xs=all.map(s=>s.p[1])
   const sw=[Math.min(...ys),Math.min(...xs)],ne=[Math.max(...ys),Math.max(...xs)]
   if(sw[0]===ne[0]&&sw[1]===ne[1]){
    map.setCenter(point(sw))
    if(typeof map.setZoom==='function')map.setZoom(15)
   }else{
    map.fitBounds(new m.LatLngBounds(point(sw),point(ne)),routePadding(hostHeight))
   }
  }finally{
   inFit=false
  }
 }

 function update(next){
  if(disposed)return
  clearLayers()
  options=next
  const {stops:rawStops=[],candidates:rawCandidates=[],focus,focusCandidate,tint='#196B62',initialPin,pick,keepCamera}=next
  const stops=rawStops.filter(s=>valid(s.p))
  const validCandidates=rawCandidates.filter(s=>valid(s.p))
  all=[...stops,...validCandidates]
  selected=stops.find(s=>s.n===focus)||validCandidates.find(s=>s.id===focusCandidate)

  const path=stops.map(s=>point(s.p))
  if(path.length>1)layers.push(new m.Polyline({map,path,strokeColor:tint,strokeWeight:4,strokeStyle:'shortdash',strokeOpacity:0.95}))

  function marker(position,n,highlight,type){
   const el=createMarkerNode(n,type,tint,highlight)
   const pin=new m.Marker({map,position,zIndex:highlight?1000:2,icon:{content:el,anchor:new m.Point((n==='+'?MARKER_HEIGHT:MARKER_WIDTH)/2,MARKER_HEIGHT/2)}})
   layers.push(pin)
   return {pin,el}
  }

  function bind(pin,s,isCandidate){
   const openInfo=()=>onSelect?.(isCandidate?{candidateId:s.id,openInfo:true}:{n:s.n,openInfo:true})
   const show=()=>{
    const label=document.createElement('div')
    label.textContent=s.title+' ›'
    label.style.cssText='padding:10px 14px;font:600 14px system-ui;color:#392F26;background:#FFFCF3;border:1.5px solid #392F26;border-radius:9px;max-width:220px;cursor:pointer'
    label.addEventListener?.('click',e=>{e.stopPropagation();openInfo()})
    popup.setContent(label)
    popup.open(map,pin)
   }
   listen(pin,'click',()=>{show();onSelect?.(isCandidate?{candidateId:s.id}:s.n)})
   if(s===selected)show()
  }

  validCandidates.forEach(s=>{
   const coord=point(s.p)
   const el=createCandidateNode(s.type,s===selected)
   const pin=new m.Marker({map,position:coord,zIndex:s===selected?1000:1,icon:{content:el,anchor:new m.Point(CANDIDATE_SIZE/2,CANDIDATE_SIZE/2)}})
   layers.push(pin)
   pinRecords.push({coord,el,w:CANDIDATE_SIZE,h:CANDIDATE_SIZE,priority:s===selected?1000:1})
   bind(pin,s,true)
  })
  stops.forEach((s,i)=>{
   const {pin,el}=marker(path[i],s.n,s===selected,s.type)
   pinRecords.push({coord:path[i],el,w:MARKER_WIDTH,h:MARKER_HEIGHT,priority:s===selected?1000:2})
   bind(pin,s,false)
  })

  let draft=initialPin?marker(point(initialPin),'+',true).pin:null
  listen(map,'click',e=>{
   popup.close()
   if(!pick||!e.coord)return
   const p=[e.coord.lat(),e.coord.lng()]
   if(!valid(p))return
   if(draft)draft.setPosition(e.coord)
   else draft=marker(e.coord,'+',true).pin
   onPick(p)
  })

  if(!keepCamera)fit()
  spread()
 }

 let timer
 // setSize writes pixel dimensions on the SDK root. Observe its flexible parent
 // so a sheet resize still reaches the map after those inline dimensions change.
 const host=root.parentElement||root
 const observer=new ResizeObserver(()=>{
  clearTimeout(timer)
  timer=setTimeout(()=>{
   if(host.clientHeight&&host.clientWidth){
    map.setSize(new m.Size(host.clientWidth,host.clientHeight))
    if(!options.keepCamera&&!options.pick&&!userMoved){
     if(selected)map.setCenter(point(selected.p))
     else fit()
    }
    spread()
   }
  },120)
 })
 observer.observe(host)
 update(initial)
 listenMap('dragstart',()=>{userMoved=true})
 listenMap('zoom_changed',()=>{if(!inFit)userMoved=true;spread()})
 listenMap('idle',spread)

 function dispose(){
  disposed=true
  observer.disconnect()
  clearTimeout(timer)
  clearLayers()
  mapHandlers.forEach(h=>m.Event.removeListener(h));mapHandlers.length=0
  map.destroy?.()
 }
 dispose.update=update
 dispose.dispose=dispose
 dispose.map=map
 return dispose
}
module.exports={drawNaver}
