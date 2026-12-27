// Stateful adapter: only markers and straight lines change between days.
const {valid}=require("./route");
const {routePadding,createMarkerNode,createCandidateNode}=require("./mapMarker");

// 구글 기본 POI(호텔·미술관·공항·상점·정류장 등) 아이콘을 숨겨 내 저장 장소가 또렷하게 보이도록 정리
const CLEAN_MAP_STYLES=[
 {featureType:"poi",stylers:[{visibility:"off"}]},
 {featureType:"transit.station.airport",stylers:[{visibility:"off"}]},
 {featureType:"transit",elementType:"labels.icon",stylers:[{visibility:"off"}]},
 {featureType:"road",elementType:"labels.icon",stylers:[{visibility:"off"}]},
];

function createOverlayMarker(g,map,position,content,title,zIndex,onClick){
 class HtmlPin extends g.OverlayView{
  constructor(){super();this.div=null}
  onAdd(){
   const div=document.createElement("div");
   div.style.position="absolute";
   div.style.transform="translate(-50%,-50%)";
   div.style.cursor="pointer";
   div.style.zIndex=String(zIndex||1);
   if(title)div.title=title;
   div.appendChild(content);
   if(onClick){
    div.addEventListener("click",e=>{e.stopPropagation();onClick()});
   }
   this.div=div;
   const panes=this.getPanes();
   (panes?.overlayMouseTarget||panes?.overlayLayer)?.appendChild(div);
  }
  draw(){
   if(!this.div)return;
   const proj=this.getProjection();
   if(!proj)return;
   const pt=proj.fromLatLngToDivPixel(new g.LatLng(position.lat,position.lng));
   if(!pt)return;
   this.div.style.left=Math.round(pt.x)+"px";
   this.div.style.top=Math.round(pt.y)+"px";
  }
  onRemove(){
   if(this.div&&this.div.parentNode)this.div.parentNode.removeChild(this.div);
   this.div=null;
  }
 }
 const pin=new HtmlPin();
 pin.setMap(map);
 return pin;
}

function drawGoogle(g,root,initial,onPick=()=>{},onSelect=()=>{}){
 const latLng=p=>({lat:p[0],lng:p[1]});
 const useCleanOverlay=typeof g.OverlayView==="function"&&typeof g.LatLng==="function";
 const mapOptions={
  center:latLng(initial.center),
  zoom:initial.zoom||12,
  streetViewControl:false,
  mapTypeControl:false,
  fullscreenControl:false,
  clickableIcons:false,
  gestureHandling:"greedy",
  ...(useCleanOverlay?{styles:CLEAN_MAP_STYLES}:{mapId:"DEMO_MAP_ID"}),
 };
 const map=new g.Map(root,mapOptions);
 let options=initial,markers=[],lines=[],handles=[],disposed=false;
 const info=new g.InfoWindow({headerDisabled:true,disableAutoPan:true});
 const makeLabel=(title,onOpen)=>{
   const label=document.createElement("span");
   label.textContent=title+" ›";
   if(label.style){
     label.style.display="inline-block";
     label.style.padding="6px 9px";
     label.style.background="#FFFCF3";
     label.style.border="1.5px solid #392F26";
     label.style.borderRadius="9px";
     label.style.fontWeight="700";
     label.style.fontSize="13px";
     label.style.lineHeight="1.3";
     label.style.color="#392F26";
     label.style.whiteSpace="nowrap";
     label.style.cursor="pointer";
   }
   label.addEventListener?.("click",onOpen);
   return label;
 };
 function openLabel(pos,anchor,title,onOpen){
   info.setContent(makeLabel(title,onOpen));
   if(useCleanOverlay){
     info.setPosition?.(pos);
     if(typeof g.Size==="function")info.setOptions?.({pixelOffset:new g.Size(0,-24)});
     info.open({map,shouldFocus:false});
   }else{
     info.open({map,anchor,shouldFocus:false});
   }
 }
 function clear(){
   info.close();handles.forEach(h=>h.remove());handles=[];
   markers.forEach(m=>{if(typeof m.setMap==="function")m.setMap(null);else m.map=null});markers=[];
   lines.forEach(l=>l.setMap(null));lines=[];
 }
 function fit(){
   const stops=options.stops||[],candidates=options.candidates||[],all=[...stops,...candidates];
   const active=stops.find(s=>s.n===options.focus)||candidates.find(s=>s.id===options.focusCandidate);
   if(active){map.setCenter(latLng(active.p));map.setZoom(16)}
   else if(all.length>1&&new Set(all.map(s=>String(s.p))).size>1){
     const bounds=new g.LatLngBounds();all.forEach(s=>bounds.extend(latLng(s.p)));
     map.fitBounds(bounds,routePadding(root.clientHeight));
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
     const pos=latLng(s.p);
     const content=createCandidateNode(s.type,active);
     if(useCleanOverlay){
       const show=()=>openLabel(pos,null,s.title,()=>onSelect({candidateId:s.id,openInfo:true}));
       const marker=createOverlayMarker(g,map,pos,content,s.title,active?1000:1,()=>{show();onSelect({candidateId:s.id})});
       markers.push(marker);if(active)show();
     }else{
       const marker=new g.marker.AdvancedMarkerElement({map,position:pos,title:s.title,content,anchorTop:"-50%",zIndex:active?1000:1});
       const show=()=>openLabel(pos,marker,s.title,()=>onSelect({candidateId:s.id,openInfo:true}));
       handles.push(marker.addListener("click",()=>{show();onSelect({candidateId:s.id})}));
       markers.push(marker);if(active)show();
     }
   });
   stops.forEach(s=>{
     const pos=latLng(s.p);
     const node=createMarkerNode(s.n,s.type,next.tint,s.n===next.focus);
     if(useCleanOverlay){
       const show=()=>openLabel(pos,null,s.title,()=>onSelect({n:s.n,openInfo:true}));
       const marker=createOverlayMarker(g,map,pos,node,s.title,s.n===next.focus?1000:2,()=>{show();onSelect(s.n)});
       markers.push(marker);if(s.n===next.focus)show();
     }else{
       const marker=new g.marker.AdvancedMarkerElement({map,position:pos,title:s.title,content:node,anchorTop:"-50%",zIndex:s.n===next.focus?1000:2});
       const show=()=>openLabel(pos,marker,s.title,()=>onSelect({n:s.n,openInfo:true}));
       handles.push(marker.addListener("click",()=>{show();onSelect(s.n)}));
       markers.push(marker);if(s.n===next.focus)show();
     }
   });
   if(stops.length>1)lines.push(new g.Polyline({map,path:stops.map(s=>latLng(s.p)),geodesic:true,
     strokeColor:next.tint||"#196B62",strokeOpacity:0,strokeWeight:4,
     icons:[{icon:{path:"M 0,-1 0,1",strokeOpacity:1,scale:2},offset:"0",repeat:"12px"}]}));
   if(next.pick)handles.push(map.addListener("click",e=>{
     const p=[e.latLng.lat(),e.latLng.lng()];if(valid(p))onPick(p);
   }));
   else handles.push(map.addListener("click",()=>info.close()));
   if(next.pick&&valid(next.initialPin)){
     if(useCleanOverlay&&typeof g.Marker==="function"){
       markers.push(new g.Marker({map,position:latLng(next.initialPin),title:"선택 위치"}));
     }else if(g.marker?.AdvancedMarkerElement){
       markers.push(new g.marker.AdvancedMarkerElement({map,position:latLng(next.initialPin),title:"선택 위치"}));
     }
   }
   if(!next.keepCamera)fit();
 }
 const observer=new ResizeObserver(()=>{g.event.trigger(map,"resize");fit()});
 observer.observe(root);
 update(initial);
 return {map,update,dispose(){disposed=true;clear();observer.disconnect();g.event.clearInstanceListeners(map);root.replaceChildren()}};
}
module.exports={drawGoogle,CLEAN_MAP_STYLES};
