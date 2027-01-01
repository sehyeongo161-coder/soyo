const {valid}=require('./route')
const {layoutNames,routePadding,createMarkerNode,MARKER_WIDTH,MARKER_HEIGHT,createCandidateNode,CANDIDATE_SIZE,bindPlaceDetails,createPinMotion}=require('./mapMarker')

function drawNaver(m,root,initial,onPick,onSelect,onViewport){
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
 const pinMotion=createPinMotion()
 let options=initial,selected=initSelected,all=initAll,pinRecords=[],disposed=false,userMoved=false,inFit=false

 function listenMap(type,fn){mapHandlers.push(m.Event.addListener(map,type,fn))}
 function listen(target,type,fn){handlers.push(m.Event.addListener(target,type,fn))}

 function clearLayers(){
  handlers.forEach(h=>m.Event.removeListener(h));handlers.length=0
  layers.forEach(l=>l.setMap(null));layers.length=0
  pinRecords=[]
 }

 function refreshNames(){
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
    x:offset.x,y:offset.y,priority:rec.priority,label:rec.el.querySelector?.('[data-place-name]'),
    detail:rec.priority===1000&&rec.el.querySelector?.('[data-selected-name]'),
   })
  }
  layoutNames(pins,width,height)
 }

 function reportViewport(){
  if(disposed||options.pick||!onViewport)return
  const center=map.getCenter?.()
  if(!center)return
  const p=[center.lat(),center.lng()]
  if(valid(p))onViewport({center:p,zoom:map.getZoom?.()??options.zoom,moved:userMoved})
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
  const animatePin=pinMotion(next.day,selected)

  const path=stops.map(s=>point(s.p))
  if(path.length>1)layers.push(new m.Polyline({map,path,strokeColor:tint,strokeWeight:4,strokeStyle:'shortdash',strokeOpacity:0.95}))

  function marker(position,n,highlight,type,title){
   const el=createMarkerNode(n,type,tint,highlight,title)
   const pin=new m.Marker({map,position,zIndex:highlight?1000:2,icon:{content:el,anchor:new m.Point((n==='+'?MARKER_HEIGHT:MARKER_WIDTH)/2,MARKER_HEIGHT/2)}})
   layers.push(pin)
   return {pin,el}
  }

  function bind(pin,el,s,isCandidate){
   animatePin?.(el,s)
   const value=isCandidate?{candidateId:s.id}:{n:s.n}
   listen(pin,'click',()=>{if(s!==selected)onSelect?.(isCandidate?value:s.n)})
   if(s===selected)bindPlaceDetails(el,()=>onSelect?.({...value,openInfo:true}))
  }

  validCandidates.forEach(s=>{
   const coord=point(s.p)
   const el=createCandidateNode(s.type,s===selected,s.title)
   const pin=new m.Marker({map,position:coord,zIndex:s===selected?1000:1,icon:{content:el,anchor:new m.Point(CANDIDATE_SIZE/2,CANDIDATE_SIZE/2)}})
   layers.push(pin)
   pinRecords.push({coord,el,priority:s===selected?1000:1})
   bind(pin,el,s,true)
  })
  stops.forEach((s,i)=>{
   const {pin,el}=marker(path[i],s.n,s===selected,s.type,s.title)
   pinRecords.push({coord:path[i],el,priority:s===selected?1000:2})
   bind(pin,el,s,false)
  })

  let draft=initialPin?marker(point(initialPin),'+',true).pin:null
  listen(map,'click',e=>{
   if(!pick){
    if(selected)onSelect?.(null)
    return
   }
   if(!e.coord)return
   const p=[e.coord.lat(),e.coord.lng()]
   if(!valid(p))return
   if(draft)draft.setPosition(e.coord)
   else draft=marker(e.coord,'+',true).pin
   onPick(p)
  })

  if(!keepCamera)fit()
  reportViewport()
  refreshNames()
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
    refreshNames()
   }
  },120)
 })
 observer.observe(host)
 update({...initial,keepCamera:false})
 listenMap('dragstart',()=>{userMoved=true})
 listenMap('zoom_changed',()=>{if(!inFit)userMoved=true;refreshNames()})
 listenMap('idle',()=>{refreshNames();reportViewport()})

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
