const test=require('node:test')
const assert=require('node:assert/strict')
const {createInitialState}=require('./seed')
const {routeFor,tint,locationOf}=require('./route')
test('preserve original order and separate days',()=>{
 const [g,h]=createInitialState().destinations
 for(const trip of [g,h]){
  for(const day of [0,1])assert.equal(routeFor(trip,day).length,3)
 }
 assert.deepEqual(routeFor(g,0).map(x=>x.n),[2,4,5])
 assert.deepEqual(routeFor(g,1).map(x=>x.n),[2,3,5])
 assert.notEqual(tint(0),tint(1))
})
test('new, edited and deleted positions',()=>{
 const trip={name:'여행',days:[{items:[]}]}
 const items=trip.days[0].items
 assert.equal(routeFor(trip,0).length,0)
 items.push({place:'A',position:[35,127]},{place:'B'},{place:'C',position:[36,128]})
 assert.deepEqual(routeFor(trip,0).map(x=>x.n),[1,3])
 items[1].position=[34,128]
 assert.deepEqual(routeFor(JSON.parse(JSON.stringify(trip)),0).map(x=>x.n),[1,2,3])
 items.reverse()
 assert.deepEqual(routeFor(trip,0)[0].p,[36,128])
 items[1].position=null
 items.shift()
 assert.deepEqual(routeFor(trip,0).map(x=>x.n),[2])
 assert.equal(locationOf({name:'구례'},{place:'사성암',position:null}),undefined)
})

const { categorySvg, glyphParts, resolveCategoryKey, getCategoryStyle } = require("./categoryArt");
const { markerMarkup, MARKER_WIDTH, MARKER_HEIGHT } = require("./mapMarker");
test("route includes the same type as each numbered itinerary item",()=>{
 const trip={name:"Test",days:[{items:[
  {place:"카페",type:"카페",position:[35,127]},
  {place:"No pin",type:"쇼핑"},
  {place:"식당",type:"식사",position:[35.1,127.1]}
 ]}]};
 assert.deepEqual(routeFor(trip,0).map(x=>[x.n,x.type]),[[1,"카페"],[3,"식사"]]);
});
test("map badges keep order and the matching shared category glyph and palette",()=>{
 const types=["식사","카페","간식","술집","관광","산책","집","숙소","이동","편의점","쇼핑","기타"];
 const svgs=types.map(type=>categorySvg(type,19));
 assert.equal(new Set(svgs).size,types.length);
 types.forEach((type,i)=>{
  const html=markerMarkup(i+1,type,"#49B838",i===0);
  assert(html.includes('aria-label="'+(i+1)+'번 '+type+'"'));
  assert(html.includes('width:'+MARKER_WIDTH+'px;height:'+MARKER_HEIGHT+'px'));
  assert(html.includes(getCategoryStyle(type).bg));
  assert(html.includes(svgs[i]));
  assert(glyphParts(type,true).some(([,p])=>p.fill==="#FFFFFF"||p.stroke==="#FFFFFF"));
 });
 assert.equal(resolveCategoryKey("식비"),"식사");
 assert.equal(resolveCategoryKey("__proto__"),"기타");
 assert(markerMarkup(1,"교통","#49B838",false).includes('aria-label="1번 교통"'));
 assert(markerMarkup(1,"교통","#49B838",false).includes(categorySvg("교통",19)));
 assert(markerMarkup(10,"bad<script>","bad<script>").includes("10번 기타"));
 assert(!markerMarkup(10,"bad<script>","bad<script>").includes("<script>"));
 assert(!markerMarkup("+",null,"#49B838",true).includes("<svg"));
 assert(markerMarkup(1,"카페","#49B838",true).includes("3px solid #ffbf60"));
});

test("candidate badge is the same category glyph but has no visit number",()=>{
 const {candidateMarkerMarkup,CANDIDATE_SIZE}=require("./mapMarker");
 const html=candidateMarkerMarkup("카페");
 assert(html.includes('aria-label="카페"'));
 assert(candidateMarkerMarkup("교통").includes('aria-label="교통"'));
 assert(html.includes(categorySvg("카페",23)));
 assert(html.includes("width:"+CANDIDATE_SIZE+"px"));
 assert(!html.includes("번 "));
 assert(candidateMarkerMarkup("카페",true).includes("3px solid #ffbf60"));
});

test("selected names are separate from collision-hidden text and escape place titles",()=>{
 const {candidateMarkerMarkup}=require("./mapMarker");
 for(const html of [markerMarkup(1,"카페","#196B62",true,"10:30  A&B <img>"),candidateMarkerMarkup("카페",true,"A&B <img>")]){
  assert.match(html,/<button type="button" data-selected-name [^>]*background:transparent[^>]*>A&amp;B &lt;img&gt;<\/button>/);
  assert.doesNotMatch(html,/data-place-name|10:30|<img>|후보 장소/);
 }
 assert.doesNotMatch(markerMarkup("+",null,"#196B62",true),/data-selected-name/);
 assert.doesNotMatch(candidateMarkerMarkup("카페",false,"A"),/data-selected-name/);
});

test("place names stay outside the scaling badge on selection and release",()=>{
 const {candidateMarkerMarkup,createPinMotion}=require("./mapMarker");
 for(const active of [true,false]){
   for(const html of [markerMarkup(1,"카페",tint(0),active,"카페"),candidateMarkerMarkup("카페",active,"정원")]){
     assert.match(html,/^<div data-pin-badge /);
     assert.match(html,active?/<\/div><button type="button" data-selected-name /:/<\/div><span data-place-name /);
   }
 }
 const motion=createPinMotion();
 assert.equal(motion(0,{n:1}),undefined);
 assert.equal(motion(0,{n:1,title:"시간 변경"}),undefined);
 assert.equal(motion(1,{n:2}),undefined);
});

test("native WebView preserves its source only for matching camera-only updates",()=>{
 const source=require('node:fs').readFileSync(require.resolve('./RouteView.js'),'utf8');
 const ref={current:null};
 assert.match(source,/<WebView key=\{version\}/);
 const render=new Function('html','keepCamera','nonCameraKey','useRef',source.slice(source.indexOf(' const cached='),source.indexOf(' return <WebView'))+';return {source,version}');
 const draw=(html,keepCamera=false,key='day1-fit0')=>render(html,keepCamera,key,()=>ref);
 const first=draw('A');
 assert.equal(draw('B',true).source,first.source);
 assert.equal(draw('clear',true).version,first.version);
 const reselected=draw('A');
 assert.notEqual(reselected.version,first.version);
 assert.equal(draw('A').source,reselected.source);
 const overview=draw('clear');
 assert.equal(draw('B',true).source,overview.source);
 const reset=draw('clear',false,'day1-fit1');
 assert.notEqual(reset.version,overview.version);
 assert.notEqual(draw('clear',false,'day1-fit2').version,reset.version);
 const changed=draw('content',true,'day2-fit2');
 assert.equal(changed.source.html,'content');
 assert.equal(draw('B',true,'day2-fit2').source,changed.source);
});

test("Leaflet moves one clickable label between pins and clears selection without refitting",()=>{
 const src=require("node:fs").readFileSync(require.resolve("./RouteMap.js"),"utf8");
 const logic=src.split("const logic=`")[1].split("`")[0];
 const events={},pins=[],messages=[],views=[];
 let viewChanges=0,resize;
 const selectedPoint={x:25,y:124};
 const map={
  attributionControl:{setPrefix(){},addAttribution(){}},
  getCenter:()=>({wrap:()=>({lat:35.815,lng:127.153})}),getZoom:()=>14,
  getSize:()=>({x:360,y:480}),latLngToContainerPoint:p=>p[0]===35?selectedPoint:{x:200,y:131},
  setView(){viewChanges++},fitBounds(){viewChanges++},invalidateSize(){},
  on(type,fn){events[type]=fn},
 };
 const details={style:{setProperty(){}},setAttribute(){},addEventListener(type,fn){this[type]=fn},remove(){this.parent=null}};
 const L={
  map:()=>map,control:{zoom:()=>({addTo(){}})},maplibreGL:()=>({addTo:()=>({})}),
  DomEvent:{disableClickPropagation(){}},divIcon:o=>o,
  marker(p,opts){
   const label={style:{},textContent:opts.icon.html};
   const el={classList:{add(){el.selected=true},remove(){el.selected=false}},
    querySelector:()=>label,appendChild(btn){btn.parent=el}};
   const pin={el,icon:opts.icon,addTo(){return this},on(type,fn){this[type]=fn},getElement:()=>el,
    getLatLng:()=>p,setZIndexOffset(z){this.z=z}};
   pins.push(pin);
   return pin;
  },
 };
 require("node:vm").runInNewContext(logic,{
  L,data:{focus:1,stops:[{n:1,p:[35,127],markerHtml:"카페"}],
   candidates:[{id:"c",candidate:true,p:[36,128],markerHtml:"정원"}]},
  document:{documentElement:{style:{setProperty(){}}},getElementById:()=>({}),createElement:()=>details},
  window:{ReactNativeWebView:{postMessage:msg=>{
    const {type,value}=JSON.parse(msg);
    (type==="soyo-viewport"?views:messages).push(value);
  }}},
  ResizeObserver:class{constructor(fn){resize=fn}observe(){}},clearTimeout(){},setTimeout:fn=>fn(),
 });
 const before=viewChanges;
 assert.deepEqual(views,[{center:[35.815,127.153],zoom:14,moved:false}]);
 assert.equal(pins[0].icon.className,"soyo-marker selected");
 assert.equal(pins[1].icon.className,"soyo-marker");
 assert.equal(details.parent,pins[0].el);
 assert.equal(details.textContent,"카페");
 const other=pins[1].el.querySelector().style;
 assert.equal(details.style.top,"calc(100% + 4px)");
 assert.equal(details.style.bottom,"auto");
 assert.equal(other.display,"none");
 selectedPoint.x=-1;
 events.dragstart();
 events.moveend();
 assert.equal(views.at(-1).moved,true);
 assert.equal(details.style.display,"none");
 assert.equal(other.display,"block");
 selectedPoint.x=25;
 events.moveend();
 assert.equal(details.style.display,"block");
 assert.equal(other.display,"none");
 selectedPoint.y=125;
 events.moveend();
 assert.equal(details.style.top,"auto");
 assert.equal(details.style.bottom,"calc(100% + 4px)");
 assert.equal(other.display,"block");
 details.click({stopPropagation(){}});
 pins[0].click();
 pins[1].click();
 assert.equal(pins[0].el.selected,false);
 assert.equal(pins[0].z,20);
 assert.equal(pins[1].z,1000);
 assert.equal(details.parent,pins[1].el);
 assert.equal(details.textContent,"정원");
 details.click({stopPropagation(){}});
 pins[1].click();
 events.click();
 events.click();
 resize();
 assert.equal(details.parent,null);
 assert.equal(pins[1].el.selected,false);
 assert.equal(pins[1].z,0);
 assert.equal(viewChanges,before);
 assert.deepEqual(messages,[{n:1,openInfo:true},{candidateId:"c"},{candidateId:"c",openInfo:true},null]);
});

test("transport drawings are distinct, use ink outlines and work in both renderers",()=>{
 const modes=["도보","자동차","대중교통","택시","자전거","기차","항공"];
 assert.equal(new Set(modes.map(mode=>categorySvg(mode))).size,modes.length);
 for(const mode of modes){
  assert.equal(resolveCategoryKey(mode),mode);
  assert.ok(glyphParts(mode).every(([tag,part])=>["Circle","Rect","Path"].includes(tag)&&part.stroke==="#392F26"));
  assert.ok(markerMarkup(2,mode,tint(0)).includes(categorySvg(mode,19)));
 }
 assert.ok(!categorySvg("기타",'"><script>').includes("<script>"));
});
test("all screen icons have a drawing and the photo viewer controls keep their contrast",()=>{
 const {iconParts}=require("./appArt");
 for(const name of "location map compass calendar earth settings camera search star star-outline checkbox checkmark-circle ellipse-outline square-outline time document-text card images-outline cloud-offline-outline cloud-download-outline cloud-upload-outline navigate pricetag pencil build-outline lock-closed-outline eye-outline eye-off-outline swap-horizontal close-circle add remove refresh sync checkmark close open-outline expand locate download-outline trash-outline chevron-back chevron-forward chevron-up chevron-down arrow-back".split(" ")){
  assert.ok(iconParts(name,"#392F26")?.length,name);
 }
 assert.equal(iconParts("trash-outline","#FFFFFF")[0][1].stroke,"#FFFFFF");
});

test("map controls leave room for the top and bottom markers on short screens",()=>{
 const {routePadding}=require("./mapMarker");
 const tall=routePadding(700),short=routePadding(190);
 assert.ok(tall.top>=96 && tall.bottom>=96);
 assert.ok(short.top+short.bottom<=190*0.6);
});

test("RouteMap inline pastel script parses cleanly and colors 2D/3D buildings, parks, water, and isolates layer errors",()=>{
 const vm=require("node:vm"),fs=require("node:fs");
 const src=fs.readFileSync(require.resolve("./RouteMap.js"),"utf8");
 const start=src.indexOf("const logic=`")+13;
 const tail=src.slice(start);
 const endMatch=tail.match(/`\r?\nexport default/);
 assert.ok(start>13 && endMatch && endMatch.index>0);
 const logic=tail.slice(0,endMatch.index);
 new vm.Script(logic);

 // applyPastel 블록 추출 및 모의 glMap 실행 검증
 const fnStart=logic.indexOf("if(glMap){");
 const fnEnd=logic.indexOf("}catch(e){hint.textContent");
 const calls=[];
 let onceCb=null;
 const glMap={
  isStyleLoaded:()=>false,
  once(ev,cb){if(ev==="style.load")onceCb=cb},
  getStyle:()=>({layers:[
   {id:"background",type:"background"},
   {id:"water",type:"fill"},
   {id:"park",type:"fill"},
   {id:"park_outline",type:"line"},
   {id:"building",type:"fill"},
   {id:"building-3d",type:"fill-extrusion"},
   {id:"waterway_river",type:"line"},
  ]}),
  setPaintProperty(id,prop,val){
   if(id==="water")throw new Error("simulated layer error");
   calls.push([id,prop,val]);
  },
 };
 const ctx={glMap};
 vm.createContext(ctx);
 vm.runInContext(logic.slice(fnStart,fnEnd),ctx);
 assert.equal(typeof onceCb,"function");
 onceCb();
 assert.ok(calls.some(([id,p,v])=>id==="background"&&p==="background-color"&&v==="#FAF4E4"));
 assert.ok(calls.some(([id,p,v])=>id==="park"&&p==="fill-color"&&v==="#D7ECE1"));
 assert.ok(calls.some(([id,p,v])=>id==="park"&&p==="fill-outline-color"&&v==="#B7D9C8"));
 assert.ok(calls.some(([id,p,v])=>id==="park_outline"&&p==="line-color"&&v==="#C7E2D4"));
 assert.ok(calls.some(([id,p,v])=>id==="building"&&p==="fill-color"&&v==="#F0E6CE"));
 assert.ok(calls.some(([id,p,v])=>id==="building-3d"&&p==="fill-extrusion-color"&&v==="#F0E6CE"));
 assert.ok(calls.some(([id,p,v])=>id==="waterway_river"&&p==="line-color"&&v==="#BCE3EA"));
});

test('같은 구간도 선택한 교통수단에 따라 시간을 바꾸고 노선이나 좌표가 없으면 추정하지 않는다',()=>{
 const {transferMinutes}=require('./route')
 assert.deepEqual(['도보','자동차','택시','자전거'].map(mode=>transferMinutes(.32,mode)),[6,1,1,2])
 for(const mode of ['대중교통','기차','항공'])assert.equal(transferMinutes(.32,mode),null)
 assert.equal(transferMinutes(null,'자동차'),null)
 assert.equal(transferMinutes(200,'도보'),null)
})
test('transfer estimates use straight distance, walking up to 2km and driving above',()=>{
 const {estimateTransfer,formatDistance}=require('./route')
 const trip={name:'여행'}
 const at=(lat,lng=127)=>({place:'x',position:[lat,lng]})
 // 위도 0.01도는 약 1.11km다.
 const north=km=>at(35+km/111.195)
 const estimate=(km,options)=>{const e=estimateTransfer(trip,at(35),north(km),options);return[e.mode,e.minutes]}
 assert.deepEqual(estimate(1.2),['도보',21])
 assert.deepEqual(estimate(0),['도보',1])
 assert.deepEqual(estimate(1.99),['도보',35])
 assert.deepEqual(estimate(5),['자동차',17])
 assert.deepEqual(estimate(20),['자동차',35])
 assert.deepEqual(estimate(100),['자동차',110])
 assert.deepEqual(estimate(501),[null,null])
 assert.deepEqual(estimate(101,{overseas:true}),[null,null])
 assert.equal(estimate(99,{overseas:true})[0],'자동차')
 assert.equal(estimateTransfer(trip,at(34.8,126.4),at(33.5,126.5)).mode,null)
 assert.equal(estimateTransfer(trip,at(33.5,126.5),at(33.25,126.56)).mode,'자동차')
 assert.equal(estimateTransfer(trip,at(37.55,129.1),at(37.49,130.9)).mode,null)
 assert.equal(estimateTransfer(trip,at(35),{place:'x'}),null)
 assert.equal(estimateTransfer(trip,{place:'x',position:null},at(35)),null)
 assert.equal(estimateTransfer({name:'구례'},{place:'사성암'},{place:'화엄사'}).mode,'자동차')
 assert.deepEqual([0,0.354,0.999,1.23,2,450.4].map(formatDistance),['10m','350m','1km','1.2km','2km','450km'])
})
