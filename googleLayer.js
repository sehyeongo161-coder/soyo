// Stateful adapter: only markers and straight lines change between days.
const {valid}=require("./route");
const {routePadding,createMarkerNode,createCandidateNode,layoutNames}=require("./mapMarker");

// 구글 기본 POI(호텔·미술관·공항·상점·정류장 등) 아이콘을 숨기고, 앱과 어우러지는 은은한 파스텔 톤을 적용
const CLEAN_MAP_STYLES=[
 {featureType:"poi",stylers:[{visibility:"off"}]},
 {featureType:"poi.park",elementType:"geometry",stylers:[{visibility:"on"},{color:"#D7ECE1"}]},
 {featureType:"transit.station.airport",stylers:[{visibility:"off"}]},
 {featureType:"transit",elementType:"labels.icon",stylers:[{visibility:"off"}]},
 {featureType:"road",elementType:"labels.icon",stylers:[{visibility:"off"}]},
 {featureType:"landscape",elementType:"geometry",stylers:[{color:"#FAF4E4"}]},
 {featureType:"landscape.man_made",elementType:"geometry",stylers:[{color:"#F2E9D4"}]},
 {featureType:"water",elementType:"geometry",stylers:[{color:"#BCE3EA"}]},
 {featureType:"water",elementType:"labels.text.fill",stylers:[{color:"#2C636E"}]},
 {featureType:"road",elementType:"geometry.fill",stylers:[{color:"#FFFDF7"}]},
 {featureType:"road",elementType:"geometry.stroke",stylers:[{color:"#E3D3B3"}]},
 {featureType:"road.highway",elementType:"geometry.fill",stylers:[{color:"#FFF6DC"}]},
 {featureType:"road.highway",elementType:"geometry.stroke",stylers:[{color:"#D9C398"}]},
 {featureType:"road",elementType:"labels.text.fill",stylers:[{color:"#5E4F40"}]},
 {featureType:"administrative",elementType:"labels.text.fill",stylers:[{color:"#5E4F40"}]},
 {elementType:"labels.text.stroke",stylers:[{color:"#FAF4E4"}]},
 {featureType:"water",elementType:"labels.text.stroke",stylers:[{color:"#E5F5F8"}]},
];

function createOverlayMarker(g,map,position,content,title,zIndex,onClick,requestLayout){
 class HtmlPin extends g.OverlayView{
  constructor(){super();this.div=null}
  onAdd(){
   const div=document.createElement("div");
   div.style.position="absolute";
   div.style.transform="translate(-50%,-50%)";
   div.style.pointerEvents="none";
   content.style.pointerEvents="auto";
   content.style.cursor="pointer";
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
  refreshAnchor(){
   if(!this.div)return false;
   const proj=this.getProjection();
   if(!proj)return false;
   const latLng=new g.LatLng(position.lat,position.lng);
   const pixel=proj.fromLatLngToContainerPixel(latLng);
   if(!pixel)return false;
   this.soyoAnchor={x:pixel.x,y:pixel.y,priority:zIndex,label:content.querySelector?.("[data-place-name]")};
   return true;
  }
  draw(){
   if(!this.div)return;
   const proj=this.getProjection();
   if(!proj)return;
   const latLng=new g.LatLng(position.lat,position.lng);
   const pt=proj.fromLatLngToDivPixel(latLng);
   if(!pt)return;
   this.div.style.left=Math.round(pt.x)+"px";
   this.div.style.top=Math.round(pt.y)+"px";
   if(this.refreshAnchor())requestLayout();
  }
  onRemove(){
   if(this.div&&this.div.parentNode)this.div.parentNode.removeChild(this.div);
   this.div=null;this.soyoAnchor=null;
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
 let options=initial,markers=[],lines=[],handles=[],mapHandles=[],disposed=false,userMoved=false,inFit=false;
 let pendingFrame=null;
 const requestLayout=()=>{
   if(pendingFrame!==null||disposed)return;
   pendingFrame=requestAnimationFrame(()=>{
     pendingFrame=null;
     layoutNames(markers.map(m=>m.soyoAnchor).filter(Boolean),root.clientWidth,root.clientHeight);
   });
 };
 if(typeof map.addListener==="function"){
   mapHandles.push(map.addListener("dragstart",()=>{userMoved=true;}));
   mapHandles.push(map.addListener("zoom_changed",()=>{if(!inFit)userMoved=true;}));
   // 카메라 이동 후 보이는 장소명을 다시 계산한다.
   mapHandles.push(map.addListener("idle",()=>{
     if(!useCleanOverlay||disposed)return;
     let updated=false;
     for(const m of markers)if(m.refreshAnchor?.())updated=true;
     if(updated)requestLayout();
   }));
 }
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
   if(pendingFrame!==null){cancelAnimationFrame(pendingFrame);pendingFrame=null}
   info.close();handles.forEach(h=>h.remove());handles=[];
   markers.forEach(m=>{if(typeof m.setMap==="function")m.setMap(null);else m.map=null});markers=[];
   lines.forEach(l=>l.setMap(null));lines=[];
 }
 function fit(){
   inFit=true;
   userMoved=false;
   try{
     const stops=options.stops||[],candidates=options.candidates||[],all=[...stops,...candidates];
     const active=stops.find(s=>s.n===options.focus)||candidates.find(s=>s.id===options.focusCandidate);
     if(active){map.setCenter(latLng(active.p));map.setZoom(16)}
     else if(all.length>1&&new Set(all.map(s=>String(s.p))).size>1){
       const bounds=new g.LatLngBounds();all.forEach(s=>bounds.extend(latLng(s.p)));
       map.fitBounds(bounds,routePadding(root.clientHeight));
       handles.push(g.event.addListenerOnce(map,"idle",()=>{inFit=true;try{if(map.getZoom()>16)map.setZoom(16)}finally{inFit=false}}));
     }else{map.setCenter(latLng(all[0]?.p||options.center));map.setZoom(all.length?15:options.zoom||12)}
   }finally{
     inFit=false;
   }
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
     const content=createCandidateNode(s.type,active,s.title);
     if(useCleanOverlay){
       const show=()=>openLabel(pos,null,s.title,()=>onSelect({candidateId:s.id,openInfo:true}));
       const marker=createOverlayMarker(g,map,pos,content,s.title,active?1000:1,()=>{show();onSelect({candidateId:s.id})},requestLayout);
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
     const node=createMarkerNode(s.n,s.type,next.tint,s.n===next.focus,s.title);
     if(useCleanOverlay){
       const show=()=>openLabel(pos,null,s.title,()=>onSelect({n:s.n,openInfo:true}));
       const marker=createOverlayMarker(g,map,pos,node,s.title,s.n===next.focus?1000:2,()=>{show();onSelect(s.n)},requestLayout);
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
 const observer=new ResizeObserver(()=>{
   g.event.trigger(map,"resize");
   // 사용자가 지도를 움직였거나 위치 선택/카메라 고정 중이면 시점을 초기화하지 않고 핀 분산만 다시 맞춘다.
   if(options.keepCamera||options.pick||userMoved){
     if(useCleanOverlay){
       for(const m of markers)m.refreshAnchor?.();
       requestLayout();
     }
     return;
   }
   fit();
 });
 observer.observe(root);
 update(initial);
 return {map,update,dispose(){disposed=true;clear();mapHandles.forEach(h=>h.remove());mapHandles=[];observer.disconnect();g.event.clearInstanceListeners(map);root.replaceChildren()}};
}
module.exports={drawGoogle,CLEAN_MAP_STYLES};
