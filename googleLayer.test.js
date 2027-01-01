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
test("Google viewport follows idle, skips pin picking and stops on disposal",()=>{
 const events={},views=[];
 global.ResizeObserver=class{observe(){}disconnect(){}};
 const g={Map:class{
  addListener(type,fn){events[type]=fn;return {remove(){delete events[type]}}}
  setCenter(p){this.center=p}
  getCenter(){return {lat:()=>this.center.lat,lng:()=>this.center.lng}}
  setZoom(z){this.zoom=z}
  getZoom(){return this.zoom}
 },event:{clearInstanceListeners(){}}};
 const options={center:[35.68,139.76],zoom:12};
 const api=drawGoogle(g,{replaceChildren(){}},options,undefined,undefined,v=>views.push(v));
 assert.deepEqual(views[0],{...options,moved:false});
 events.dragstart();
 api.map.setCenter({lat:34.69,lng:135.5});
 events.idle();
 assert.deepEqual(views[1],{center:[34.69,135.5],zoom:12,moved:true});
 api.update({...options,pick:true});
 events.idle();
 assert.equal(views.length,2);
 api.dispose();
 assert.equal(events.idle,undefined);
});
test("Taipei numbered markers, straight route, focus, resize, update without another map",()=>{
 let maps=0,observer,disconnected=false,selected,picked;
 const pins=[],polylines=[],listeners=[],motions=[];
 global.document={createElement:()=>({style:{},querySelector(selector){
   if(selector==="[data-pin-badge]")return {animate:frames=>motions.push({content:this,frames})};
   if(selector==="[data-selected-name]"&&this.innerHTML.includes("data-selected-name"))
     return {addEventListener:(type,fn)=>{this[type]=fn}};
 }})};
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
 LatLngBounds:class{constructor(){this.points=[]}extend(p){this.points.push(p)}},
 event:{trigger(){},clearInstanceListeners(){},addListenerOnce:(m,t,fn)=>m.addListener(t,fn)}};
 const stops=[{n:1,p:[25.033,121.565],title:"10:00 타이베이101 <script>",type:"카페"},{n:3,p:[25.037,121.499],title:"용산사",type:"관광"}];
 const options={center:[25,121],zoom:12,stops,tint:"#123456"};
 const api=drawGoogle(g,{replaceChildren(){}},{...options,keepCamera:true},p=>picked=p,n=>selected=n);
 assert.equal(maps,1);
 assert.equal(g.current.bounds.points.length,2);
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
 const candidate={id:"c",p:[25.1,121.5],title:"커피 정원",type:"카페"};
 const previousCount=pins.length;
 api.update({...options,candidates:[candidate],focusCandidate:"c"});
 assert.equal(maps,1);
 assert.equal(pins.length,previousCount+stops.length+1);
 const content=pins[previousCount].options.content;
 assert.equal(motions.length,1);
 assert.equal(motions[0].content,content);
 assert.equal(motions[0].frames[0].transform,"scale(1)");
 assert.match(content.innerHTML,/aria-label="카페"/);
 assert.match(content.innerHTML,/data-selected-name[^>]*>커피 정원</);
 let stopped=false;
 content.click({stopPropagation(){stopped=true}});
 assert(stopped);
 listeners.filter(l=>l.type==="click"&&!l.removed)[0].fn();
 assert.deepEqual(selected,{candidateId:"c",openInfo:true});
 assert(!pins[previousCount].options.content.innerHTML.includes("번 "));
 assert.deepEqual(g.current.center,{lat:25.1,lng:121.5});
 assert.deepEqual(polylines.at(-1).options.path,[{lat:25.033,lng:121.565},{lat:25.037,lng:121.499}]);
 listeners.filter(l=>l.type==="click"&&!l.removed)[1].fn();
 assert.equal(selected,1);
 api.update({...options,candidates:[candidate],focus:1,keepCamera:true});
 assert.equal(motions.length,3);
 assert.equal(motions[1].content,pins.at(-3).options.content);
 assert.equal(motions[2].content,pins.at(-2).options.content);
 assert.deepEqual(motions[1].frames,motions[2].frames.slice().reverse());
 api.update({...options,candidates:[{...candidate}],stops:stops.map(s=>({...s})),focus:1,keepCamera:true});
 assert.equal(motions.length,3);
 assert.doesNotMatch(pins.at(-3).options.content.innerHTML,/data-selected-name/);
 pins.at(-2).options.content.click({stopPropagation(){}});
 listeners.filter(l=>l.type==="click"&&!l.removed)[1].fn();
 assert.deepEqual(selected,{n:1,openInfo:true});
 listeners.filter(l=>l.type==="click"&&!l.removed).at(-1).fn();
 assert.equal(selected,null);
 api.update({...options,candidates:[candidate],keepCamera:true});
 assert.equal(motions.length,4);
 assert.equal(motions[3].frames.at(-1).transform,"scale(1)");
 assert(pins.slice(-3).every(p=>p.options.zIndex!==1000&&!p.options.content.innerHTML.includes("data-selected-name")));
 assert.deepEqual(g.current.center,{lat:25.1,lng:121.5});
 assert.equal(g.current.zoom,16);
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

test("dense pins stay at their coordinates and names reappear with room",()=>{
 const {layoutNames,markerMarkup}=require("./mapMarker");
 const pins=Array.from({length:8},(_,i)=>({x:120+i,y:240+i,priority:1,label:{style:{}}}));
 layoutNames(pins,390,700);
 assert.ok(pins.every((p,i)=>p.x===120+i&&p.y===240+i&&p.label.style.display==="none"));
 pins.forEach((p,i)=>{p.x=70+120*(i%3);p.y=80+100*Math.floor(i/3)});
 layoutNames(pins,390,700);
 assert.ok(pins.every(p=>p.label.style.display==="block"));
 pins[1].x=150;
 pins[1].priority=2;
 layoutNames(pins,390,700);
 assert.equal(pins[0].label.style.display,"none");
 assert.equal(pins[1].label.style.display,"block");
 const html=markerMarkup(1,"카페","#196B62",false,"10:30  A&B <img>");
 assert.ok(html.includes("A&amp;B &lt;img&gt;")&&!html.includes("10:30"));
 const edges={};
 const detail={style:{setProperty(key,v){edges[key]=v}}};
 const near={x:75,y:136,priority:1,label:{style:{}}};
 layoutNames([{x:10,y:200,priority:1000,detail},near],390,700);
 assert.equal(edges["--left-edge"],"-6px");
 assert.equal(edges["--right-edge"],"376px");
 assert.equal(near.label.style.display,"none");
});

test("Google and Naver flip the selected name and release its collision area offscreen",()=>{
 const {layoutNames}=require("./mapMarker");
 const style={setProperty(){}};
 const selected={x:25,y:124,priority:1000,detail:{style}};
 const above={x:200,y:62,priority:1,label:{style:{}}};
 const below={x:200,y:131,priority:1,label:{style:{}}};
 const layout=()=>layoutNames([selected,above,below],390,700);
 layout();
 assert.equal(style.top,"calc(100% + 4px)");
 assert.equal(style.bottom,"auto");
 assert.equal(above.label.style.display,"block");
 assert.equal(below.label.style.display,"none");
 selected.y=125;
 layout();
 assert.equal(style.top,"auto");
 assert.equal(style.bottom,"calc(100% + 4px)");
 assert.equal(above.label.style.display,"none");
 assert.equal(below.label.style.display,"block");
 for(const [x,y] of [[-1,125],[391,125],[25,-1],[25,701]]){
   Object.assign(selected,{x,y});
   layout();
   assert.equal(style.display,"none");
   assert.equal(above.label.style.display,"block");
   assert.equal(below.label.style.display,"block");
   Object.assign(selected,{x:25,y:125});
   layout();
   assert.equal(style.display,"block");
   assert.equal(above.label.style.display,"none");
 }
});

test("OverlayView keeps identical coordinates and refreshes names without resetting camera",()=>{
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
 const overlays=createdNodes.filter(n=>n.style.position==='absolute');
 assert.equal(overlays.length,2);
 assert.ok(overlays.every(n=>n.style.left==='100px'&&n.style.top==='100px'&&n.children.length===1));
 // 지도 이동 후 이름을 다시 배치한다.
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
