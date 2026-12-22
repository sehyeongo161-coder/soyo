// Stateful adapter: only markers and straight lines change between days.
const {valid}=require("./route");
function drawGoogle(g,root,initial,onPick=()=>{},onSelect=()=>{}){
 const latLng=p=>({lat:p[0],lng:p[1]});
 const map=new g.Map(root,{center:latLng(initial.center),zoom:initial.zoom||12,
   mapId:"DEMO_MAP_ID",streetViewControl:false,mapTypeControl:false,fullscreenControl:false,
   clickableIcons:false,gestureHandling:"greedy"});
 let options=initial,markers=[],lines=[],handles=[],disposed=false;
 const info=new g.InfoWindow();
 function clear(){
   info.close();handles.forEach(h=>h.remove());handles=[];
   markers.forEach(m=>{m.map=null});markers=[];
   lines.forEach(l=>l.setMap(null));lines=[];
 }
 function fit(){
   const stops=options.stops||[],active=stops.find(s=>s.n===options.focus);
   if(active){map.setCenter(latLng(active.p));map.setZoom(16)}
   else if(stops.length>1&&new Set(stops.map(s=>String(s.p))).size>1){
     const bounds=new g.LatLngBounds();stops.forEach(s=>bounds.extend(latLng(s.p)));
     map.fitBounds(bounds,64);
     handles.push(g.event.addListenerOnce(map,"idle",()=>{if(map.getZoom()>16)map.setZoom(16)}));
   }else{map.setCenter(latLng(stops[0]?.p||options.center));map.setZoom(stops.length?15:options.zoom||12)}
 }
 function update(next){
   if(disposed)return;
   clear();options=next;
   const stops=(next.stops||[]).filter(s=>valid(s.p));
   options={...next,stops};
   stops.forEach(s=>{
     const node=document.createElement("div");
     node.textContent=String(s.n);
     Object.assign(node.style,{background:next.tint||"#49B838",border:"3px solid white",
       borderRadius:"50%",color:"white",width:"34px",height:"34px",display:"grid",
       placeItems:"center",font:"bold 15px system-ui",boxShadow:"0 2px 7px #0005",
       outline:s.n===next.focus?"3px solid #ffbf60":"none"});
     const marker=new g.marker.AdvancedMarkerElement({map,position:latLng(s.p),title:s.title,content:node,zIndex:s.n===next.focus?1000:1});
     handles.push(marker.addListener("click",()=>{
       const label=document.createElement("span");label.textContent=s.title;
       info.setContent(label);info.open({map,anchor:marker});map.panTo(latLng(s.p));onSelect(s.n);
     }));
     markers.push(marker);
     if(s.n===next.focus){const label=document.createElement("span");label.textContent=s.title;info.setContent(label);info.open({map,anchor:marker})}
   });
   if(stops.length>1)lines.push(new g.Polyline({map,path:stops.map(s=>latLng(s.p)),geodesic:true,
     strokeColor:next.tint||"#49B838",strokeOpacity:0,strokeWeight:4,
     icons:[{icon:{path:"M 0,-1 0,1",strokeOpacity:1,scale:2},offset:"0",repeat:"12px"}]}));
   if(next.pick)handles.push(map.addListener("click",e=>{
     const p=[e.latLng.lat(),e.latLng.lng()];if(valid(p))onPick(p);
   }));
   if(next.pick&&valid(next.initialPin))markers.push(new g.marker.AdvancedMarkerElement({map,position:latLng(next.initialPin),title:"선택 위치"}));
   fit();
 }
 const observer=new ResizeObserver(()=>{g.event.trigger(map,"resize");fit()});
 observer.observe(root);
 update(initial);
 return {map,update,dispose(){disposed=true;clear();observer.disconnect();g.event.clearInstanceListeners(map);root.replaceChildren()}};
}
module.exports={drawGoogle};
