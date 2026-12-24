// Stateful adapter: only markers and straight lines change between days.
const {valid}=require("./route");
const {createMarkerNode,createCandidateNode}=require("./mapMarker");
function drawGoogle(g,root,initial,onPick=()=>{},onSelect=()=>{}){
 const latLng=p=>({lat:p[0],lng:p[1]});
 const map=new g.Map(root,{center:latLng(initial.center),zoom:initial.zoom||12,
   mapId:"DEMO_MAP_ID",streetViewControl:false,mapTypeControl:false,fullscreenControl:false,
   clickableIcons:false,gestureHandling:"greedy"});
 let options=initial,markers=[],lines=[],handles=[],disposed=false;
 const info=new g.InfoWindow({headerDisabled:true,disableAutoPan:true});
 const makeLabel=(title,onOpen)=>{
   const label=document.createElement("span");
   label.textContent=title+" ›";
   if(label.style){
     label.style.display="inline-block";
     label.style.padding="2px 4px";
     label.style.fontWeight="700";
     label.style.fontSize="13px";
     label.style.lineHeight="1.3";
     label.style.color="#191F28";
     label.style.whiteSpace="nowrap";
     label.style.cursor="pointer";
   }
   label.addEventListener?.("click",onOpen);
   return label;
 };
 function clear(){
   info.close();handles.forEach(h=>h.remove());handles=[];
   markers.forEach(m=>{m.map=null});markers=[];
   lines.forEach(l=>l.setMap(null));lines=[];
 }
 function fit(){
   const stops=options.stops||[],candidates=options.candidates||[],all=[...stops,...candidates];
   const active=stops.find(s=>s.n===options.focus)||candidates.find(s=>s.id===options.focusCandidate);
   if(active){map.setCenter(latLng(active.p));map.setZoom(16)}
   else if(all.length>1&&new Set(all.map(s=>String(s.p))).size>1){
     const bounds=new g.LatLngBounds();all.forEach(s=>bounds.extend(latLng(s.p)));
     map.fitBounds(bounds,64);
     handles.push(g.event.addListenerOnce(map,"idle",()=>{if(map.getZoom()>16)map.setZoom(16)}));
   }else{map.setCenter(latLng(all[0]?.p||options.center));map.setZoom(all.length?15:options.zoom||12)}
 }
 function update(next){
   if(disposed)return;
   clear();options=next;
   const stops=(next.stops||[]).filter(s=>valid(s.p));
   const candidates=(next.candidates||[]).filter(s=>valid(s.p));
   options={...next,stops,candidates};
   candidates.forEach(s=>{
     const active=s.id===next.focusCandidate;
     const marker=new g.marker.AdvancedMarkerElement({map,position:latLng(s.p),title:s.title,content:createCandidateNode(s.type,active),anchorTop:"-50%",zIndex:active?1000:1});
     const show=()=>{info.setContent(makeLabel(s.title,()=>onSelect({candidateId:s.id,openInfo:true})));info.open({map,anchor:marker,shouldFocus:false})};
     handles.push(marker.addListener("click",()=>{show();onSelect({candidateId:s.id})}));
     markers.push(marker);if(active)show();
   });
   stops.forEach(s=>{
     const node=createMarkerNode(s.n,s.type,next.tint,s.n===next.focus);
     const marker=new g.marker.AdvancedMarkerElement({map,position:latLng(s.p),title:s.title,content:node,anchorTop:"-50%",zIndex:s.n===next.focus?1000:2});
     const show=()=>{info.setContent(makeLabel(s.title,()=>onSelect({n:s.n,openInfo:true})));info.open({map,anchor:marker,shouldFocus:false})};
     handles.push(marker.addListener("click",()=>{
       show();onSelect(s.n);
     }));
     markers.push(marker);
     if(s.n===next.focus)show();
   });
   if(stops.length>1)lines.push(new g.Polyline({map,path:stops.map(s=>latLng(s.p)),geodesic:true,
     strokeColor:next.tint||"#49B838",strokeOpacity:0,strokeWeight:4,
     icons:[{icon:{path:"M 0,-1 0,1",strokeOpacity:1,scale:2},offset:"0",repeat:"12px"}]}));
   if(next.pick)handles.push(map.addListener("click",e=>{
     const p=[e.latLng.lat(),e.latLng.lng()];if(valid(p))onPick(p);
   }));
   else handles.push(map.addListener("click",()=>info.close()));
   if(next.pick&&valid(next.initialPin))markers.push(new g.marker.AdvancedMarkerElement({map,position:latLng(next.initialPin),title:"선택 위치"}));
   if(!next.keepCamera)fit();
 }
 const observer=new ResizeObserver(()=>{g.event.trigger(map,"resize");fit()});
 observer.observe(root);
 update(initial);
 return {map,update,dispose(){disposed=true;clear();observer.disconnect();g.event.clearInstanceListeners(map);root.replaceChildren()}};
}
module.exports={drawGoogle};
