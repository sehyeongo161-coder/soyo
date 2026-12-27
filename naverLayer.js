const {valid}=require('./route')
const {routePadding,createMarkerNode,MARKER_WIDTH,MARKER_HEIGHT,createCandidateNode,CANDIDATE_SIZE}=require('./mapMarker')
function drawNaver(m,root,{center,zoom,stops=[],candidates=[],focus,focusCandidate,tint='#196B62',initialPin,pick},onPick,onSelect){
 const point=p=>new m.LatLng(p[0],p[1])
 const validCandidates=candidates.filter(s=>valid(s.p))
 const all=[...stops,...validCandidates]
 const selected=stops.find(s=>s.n===focus)||validCandidates.find(s=>s.id===focusCandidate)
 const map=new m.Map(root,{center:point(selected?.p||initialPin||all[0]?.p||center),zoom:selected?16:zoom,zoomControl:true,zoomControlOptions:{position:m.Position.RIGHT_CENTER}})
 const handlers=[],layers=[]
 function listen(target,type,fn){handlers.push(m.Event.addListener(target,type,fn))}
 const path=stops.map(s=>point(s.p))
 if(path.length>1)layers.push(new m.Polyline({map,path,strokeColor:tint,strokeWeight:4,strokeStyle:'shortdash',strokeOpacity:0.95}))
 function fit(){
 if(selected||pick||root.clientHeight<125||!all.length)return
 const ys=all.map(s=>s.p[0]),xs=all.map(s=>s.p[1])
 const sw=[Math.min(...ys),Math.min(...xs)],ne=[Math.max(...ys),Math.max(...xs)]
 if(sw[0]===ne[0]&&sw[1]===ne[1]){map.setCenter(point(sw));map.setZoom(15)}
 else map.fitBounds(new m.LatLngBounds(point(sw),point(ne)),routePadding(root.clientHeight))
 }
 function marker(position,n,highlight,type){
 const el=createMarkerNode(n,type,tint,highlight)
 const pin=new m.Marker({map,position,zIndex:highlight?1000:2,icon:{content:el,anchor:new m.Point((n==='+'?MARKER_HEIGHT:MARKER_WIDTH)/2,MARKER_HEIGHT/2)}})
 layers.push(pin)
 return pin
 }
 const popup=new m.InfoWindow({content:' ',borderWidth:0,pixelOffset:new m.Point(0,-6)})
 function bind(pin,s,isCandidate){
 const openInfo=()=>onSelect?.(isCandidate?{candidateId:s.id,openInfo:true}:{n:s.n,openInfo:true})
 const show=()=>{const label=document.createElement('div');label.textContent=s.title+' ›';label.style.cssText='padding:10px 14px;font:600 14px system-ui;color:#392F26;background:#FFFCF3;border:1.5px solid #392F26;border-radius:9px;max-width:220px;cursor:pointer';label.addEventListener?.('click',e=>{e.stopPropagation();openInfo()});popup.setContent(label);popup.open(map,pin)}
 listen(pin,'click',()=>{show();onSelect?.(isCandidate?{candidateId:s.id}:s.n)})
 if(s===selected)show()
 }
 validCandidates.forEach(s=>{
 const pin=new m.Marker({map,position:point(s.p),zIndex:s===selected?1000:1,icon:{content:createCandidateNode(s.type,s===selected),anchor:new m.Point(CANDIDATE_SIZE/2,CANDIDATE_SIZE/2)}})
 layers.push(pin);bind(pin,s,true)
 })
 stops.forEach((s,i)=>bind(marker(path[i],s.n,s===selected,s.type),s,false))
 let draft=initialPin?marker(point(initialPin),'+',true):null
 listen(map,'click',e=>{
 popup.close()
 if(!pick||!e.coord)return
 const p=[e.coord.lat(),e.coord.lng()]
 if(!valid(p))return
 if(draft)draft.setPosition(e.coord)
 else draft=marker(e.coord,'+',true)
 onPick(p)
 })
 let timer
 // setSize writes pixel dimensions on the SDK root. Observe its flexible parent
 // so a sheet resize still reaches the map after those inline dimensions change.
 const host=root.parentElement||root
 const observer=new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{if(host.clientHeight&&host.clientWidth){map.setSize(new m.Size(host.clientWidth,host.clientHeight));if(selected)map.setCenter(point(selected.p));else fit()}},120)})
 observer.observe(host)
 fit()
 return ()=>{observer.disconnect();clearTimeout(timer);handlers.forEach(h=>m.Event.removeListener(h));popup.close();layers.forEach(l=>l.setMap(null));map.destroy?.()}
}
module.exports={drawNaver}
