const test=require("node:test"),assert=require("node:assert/strict");
const {drawGoogle}=require("./googleLayer");
const {isOverseasTrip}=require("./model");
const {centerFor,mapLink}=require("./mapRegion");
test("domestic/overseas provider classification and stored/city/country fallback",()=>{
 assert.equal(isOverseasTrip({province:"대만"}),true);
 assert.equal(isOverseasTrip({province:"전남"}),false);
 const centers={타이베이:[25.033,121.565],대만:[23.5,121]};
 const t={name:"타이베이 맛집 여행",province:"대만"};
 assert.deepEqual(centerFor(t,[{p:[25.04,121.51]}],centers),[25.04,121.51]);
 assert.deepEqual(centerFor(t,[],centers),centers.타이베이);
 assert.deepEqual(centerFor({...t,name:"아직 미정"},[],centers),centers.대만);
 assert.match(mapLink(t,"타이베이 101"),/^https:\/\/www.google.com\/maps\/search/);
 assert.match(mapLink({province:"전남"},"구례"),/map.naver.com/);
});
test("Taipei numbered markers, straight route, focus, resize, update without another map",()=>{
 let maps=0,observer,disconnected=false,selected,picked;
 const pins=[],polylines=[],listeners=[];
 global.document={createElement:()=>({style:{},textContent:""})};
 global.ResizeObserver=class{constructor(fn){observer=fn}observe(){}disconnect(){disconnected=true}};
 class Obj{
 constructor(options){this.options=options;this.map=options?.map}
 addListener(type,fn){const handle={type,fn,removed:false,remove(){this.removed=true}};listeners.push(handle);return handle}
 setMap(map){this.map=map}
 close(){}setContent(x){this.content=x}open(){}panTo(p){this.center=p}
 setCenter(p){this.center=p}setZoom(z){this.zoom=z}getZoom(){return this.zoom}
 fitBounds(b){this.bounds=b}
 }
 const g={Map:class extends Obj{constructor(o,c){super(c);maps++;g.current=this}},
 marker:{AdvancedMarkerElement:class extends Obj{constructor(o){super(o);pins.push(this)}}},
 Polyline:class extends Obj{constructor(o){super(o);polylines.push(this)}},
 InfoWindow:Obj,LatLngBounds:class{constructor(){this.points=[]}extend(p){this.points.push(p)}},
 event:{trigger(){},clearInstanceListeners(){},addListenerOnce:(m,t,fn)=>m.addListener(t,fn)}};
 const stops=[{n:1,p:[25.033,121.565],title:"10:00 타이베이101 <script>",type:"카페"},{n:3,p:[25.037,121.499],title:"용산사",type:"관광"}];
 const options={center:[25,121],zoom:12,stops,tint:"#123456"};
 const api=drawGoogle(g,{replaceChildren(){}},options,p=>picked=p,n=>selected=n);
 assert.equal(maps,1);
 assert.deepEqual(pins.map(p=>p.options.content.innerHTML.match(/aria-label="(\d+)번/)[1]),["1","3"]);
 assert(pins[0].options.content.innerHTML.includes('1번 카페'));
 assert(pins[0].options.content.innerHTML.includes('<svg'));
 assert(pins[1].options.content.innerHTML.includes('3번 관광'));
 assert(!pins[0].options.content.innerHTML.includes('<script>'));
 assert.equal(pins[0].options.title,stops[0].title);
 assert.deepEqual(polylines[0].options.path,[{lat:25.033,lng:121.565},{lat:25.037,lng:121.499}]);
 listeners.find(l=>l.type==="click").fn();assert.equal(selected,1);
 const prev=pins.slice();
 api.update({...options,focus:3,day:1,pick:true,initialPin:[25.1,121.6]});
 assert.equal(maps,1);assert(prev.every(p=>p.map===null));
 assert.deepEqual(g.current.center,{lat:25.037,lng:121.499});assert.equal(g.current.zoom,16);
 const click=listeners.filter(l=>l.type==="click"&&!l.removed).at(-1);
 click.fn({latLng:{lat:()=>25.04,lng:()=>121.53}});assert.deepEqual(picked,[25.04,121.53]);
 api.update({...options,focus:0,fitVersion:1});assert.equal(maps,1);
 observer();assert(g.current.bounds.points.length===2);
 const candidate={id:"c",p:[25.1,121.5],title:"후보",type:"카페"};
 const previousCount=pins.length;
 api.update({...options,candidates:[candidate],focusCandidate:"c"});
 assert.equal(maps,1);
 assert.equal(pins.length,previousCount+stops.length+1);
 assert(pins[previousCount].options.content.innerHTML.includes("후보 장소 · 카페"));
 assert(!pins[previousCount].options.content.innerHTML.includes("번 "));
 assert.deepEqual(g.current.center,{lat:25.1,lng:121.5});
 assert.deepEqual(polylines.at(-1).options.path,[{lat:25.033,lng:121.565},{lat:25.037,lng:121.499}]);
 api.update({...options,candidates:[candidate]});
 assert.equal(g.current.bounds.points.length,3);
 api.dispose();assert(disconnected);assert(listeners.every(l=>l.removed));
 delete global.document;delete global.ResizeObserver;
});
test("clean Google map style hides default POI and airport icons when OverlayView is available",()=>{
 const {CLEAN_MAP_STYLES}=require("./googleLayer");
 assert(CLEAN_MAP_STYLES.some(s=>s.featureType==="poi"&&s.stylers?.some(x=>x.visibility==="off")));
 assert(CLEAN_MAP_STYLES.some(s=>s.featureType==="transit.station.airport"&&s.stylers?.some(x=>x.visibility==="off")));
 assert(CLEAN_MAP_STYLES.some(s=>s.featureType==="transit"&&s.elementType==="labels.icon"));
});

test("SDK transient load failures remove scripts and permit retry",async()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const source=fs.readFileSync(require.resolve('./GoogleMap.web.js'),'utf8');
 const scripts=[];
 const context={window:{},client:'key',key:'key',Event:class {},document:{
  createElement:()=>({remove(){this.removed=true}}),head:{appendChild(script){scripts.push(script)}}}};
 vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf('let loading'),source.indexOf('export default')),context);
 const first=context.sdk();scripts[0].onerror();await assert.rejects(first);
 assert.equal(scripts[0].removed,true);
 const second=context.sdk();assert.equal(scripts.length,2);
 scripts[1].onerror();await assert.rejects(second);
});

test("nearby candidates separate without moving the selected anchor or losing their positions on zoom",()=>{
 const {layoutPins}=require("./googleLayer");
 const pins=Array.from({length:8},(_,i)=>({x:120+i,y:240+i,w:32,h:32,priority:i===7?1000:1,
   move(dx,dy){this.dx=dx;this.dy=dy}}));
 layoutPins(pins,390,700);
 assert.equal(pins[7].dx,0);
 assert.equal(pins[7].dy,0);
 for(const a of pins)for(const b of pins)if(a!==b)
  assert.ok(Math.abs(a.x+a.dx-b.x-b.dx)>=37||Math.abs(a.y+a.dy-b.y-b.dy)>=37);
 pins.forEach((p,i)=>{p.x=30+45*i});
 layoutPins(pins,390,700);
 assert.ok(pins.every(p=>p.dx===0&&p.dy===0));
});

test("dense schedule markers (56x34) disperse cleanly without collapsing back to origin, and OverlayView updates on idle pan without ResizeObserver clobbering user camera",()=>{
 const {layoutPins}=require("./googleLayer");
 const schedulePins=Array.from({length:12},(_,i)=>({x:195,y:340,w:56,h:34,priority:i===0?1000:2,
   move(dx,dy){this.dx=dx;this.dy=dy}}));
 layoutPins(schedulePins,390,700);
 assert.equal(schedulePins[0].dx,0);
 assert.equal(schedulePins[0].dy,0);
 for(const a of schedulePins)for(const b of schedulePins)if(a!==b)
  assert.ok(Math.abs(a.x+a.dx-b.x-b.dx)>=61||Math.abs(a.y+a.dy-b.y-b.dy)>=39);

 // OverlayView 경로: idle(팬) 시 좌표 재계산 및 ResizeObserver가 사용자 이동 후 카메라를 덮어쓰지 않음 확인
 let observer,rafCb,fitCalls=0;
 const mapListeners=[];
 const createdNodes=[];
 global.document={createElement:()=>{
   const node={style:{},children:[],appendChild(c){this.children.push(c);c.parentNode=this},removeChild(){},addEventListener(){}};
   createdNodes.push(node);
   return node;
 }};
 global.ResizeObserver=class{constructor(fn){observer=fn}observe(){}disconnect(){}};
 global.requestAnimationFrame=fn=>{rafCb=fn;return 1};
 global.cancelAnimationFrame=()=>{rafCb=null};
 let panShiftX=500;
 class OverlayView{
   setMap(m){
     this._map=m;
     if(m){this.onAdd();this.draw();}else{this.onRemove();}
   }
   getPanes(){return {overlayMouseTarget:{appendChild(){}}}}
   getProjection(){
     return {
       fromLatLngToDivPixel:()=>({x:100,y:100}),
       fromLatLngToContainerPixel:ll=>({x:ll.lat*10-panShiftX,y:250}),
     };
   }
 }
 class MapMock{
   constructor(){this.zoom=14}
   addListener(type,fn){const h={type,fn,remove(){this.removed=true}};mapListeners.push(h);return h}
   setCenter(p){this.center=p}
   setZoom(z){this.zoom=z}
   getZoom(){return this.zoom}
   fitBounds(){fitCalls++}
 }
 const g={
   Map:MapMock,OverlayView,LatLng:class{constructor(lat,lng){this.lat=lat;this.lng=lng}},
   LatLngBounds:class{extend(){}},Polyline:class{setMap(){}},InfoWindow:class{close(){}setContent(){}setPosition(){}setOptions(){}open(){}},
   Size:class{},event:{trigger(){},clearInstanceListeners(){},addListenerOnce:()=>({remove(){}})},
 };
 const stops=[{n:1,p:[35,127],title:"A",type:"카페"},{n:2,p:[35,127],title:"B",type:"관광"}];
 const api=drawGoogle(g,{clientWidth:390,clientHeight:700,replaceChildren(){}},{center:[35,127],zoom:14,stops});
 if(rafCb)rafCb();
 // 팬으로 화면 안으로 들어온 뒤 idle 이벤트 발생 -> 분산 계산 트리거
 panShiftX=155;
 mapListeners.find(l=>l.type==="idle").fn();
 assert.ok(typeof rafCb==="function");
 rafCb();
 // 사용자가 드래그한 뒤 ResizeObserver가 발생해도 fit()이 강제 호출되지 않음
 mapListeners.find(l=>l.type==="dragstart").fn();
 const beforeFit=fitCalls;
 observer();
 assert.equal(fitCalls,beforeFit);
 api.dispose();
 delete global.document;delete global.ResizeObserver;delete global.requestAnimationFrame;delete global.cancelAnimationFrame;
});

test("Google pastel map styles preserve rule ordering, water label contrast, and pass styles when OverlayView is available",()=>{
 const {CLEAN_MAP_STYLES}=require("./googleLayer");
 const poiOffIdx=CLEAN_MAP_STYLES.findIndex(s=>s.featureType==="poi"&&s.stylers?.some(x=>x.visibility==="off"));
 const parkOnIdx=CLEAN_MAP_STYLES.findIndex(s=>s.featureType==="poi.park"&&s.elementType==="geometry"&&s.stylers?.some(x=>x.visibility==="on")&&s.stylers?.some(x=>x.color==="#D7ECE1"));
 const globalStrokeIdx=CLEAN_MAP_STYLES.findIndex(s=>!s.featureType&&s.elementType==="labels.text.stroke");
 const waterStrokeIdx=CLEAN_MAP_STYLES.findIndex(s=>s.featureType==="water"&&s.elementType==="labels.text.stroke");
 assert.ok(poiOffIdx>=0&&parkOnIdx>poiOffIdx);
 assert.ok(globalStrokeIdx>=0&&waterStrokeIdx>globalStrokeIdx);
 assert.ok(CLEAN_MAP_STYLES.some(s=>s.featureType==="landscape"&&s.stylers?.some(x=>x.color==="#FAF4E4")));
 assert.ok(CLEAN_MAP_STYLES.some(s=>s.featureType==="water"&&s.elementType==="geometry"&&s.stylers?.some(x=>x.color==="#BCE3EA")));

 let capturedOptions=null;
 global.document={createElement:()=>({style:{},appendChild(){},addEventListener(){}})};
 global.ResizeObserver=class{observe(){}disconnect(){}};
 global.requestAnimationFrame=()=>1;
 global.cancelAnimationFrame=()=>{};
 class OverlayView{setMap(){}}
 const g={
   Map:class{constructor(r,o){capturedOptions=o}addListener(){return{remove(){}}}setCenter(){}setZoom(){}getZoom(){return 12}fitBounds(){}},
   OverlayView,LatLng:class{constructor(a,b){this.lat=a;this.lng=b}},LatLngBounds:class{extend(){}},
   Polyline:class{setMap(){}},InfoWindow:class{close(){}setContent(){}setPosition(){}setOptions(){}open(){}},
   Size:class{},event:{trigger(){},clearInstanceListeners(){},addListenerOnce:()=>({remove(){}})},
 };
 const api=drawGoogle(g,{clientWidth:360,clientHeight:600,replaceChildren(){}},{center:[25,121],zoom:12,stops:[]});
 assert.equal(capturedOptions.styles,CLEAN_MAP_STYLES);
 assert.equal(capturedOptions.mapId,undefined);
 api.dispose();
 delete global.document;delete global.ResizeObserver;delete global.requestAnimationFrame;delete global.cancelAnimationFrame;
});
