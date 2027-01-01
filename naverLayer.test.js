const test=require('node:test')
const assert=require('node:assert/strict')
const {drawNaver}=require('./naverLayer')
const {routeFor}=require('./route')
const {createInitialState}=require('./seed')
test('NAVER map adapter with a simulated SDK',()=>{
 const markers=[],lines=[],listeners=[]
 global.document={createElement:()=>({style:{}})}
 global.ResizeObserver=class{observe(){}disconnect(){}}
 class ObjectMock{constructor(o){this.o=o} setMap(){} close(){} fitBounds(){}}
 const m={Map:ObjectMock,Marker:class extends ObjectMock{constructor(o){super(o);markers.push(o)}},Polyline:class extends ObjectMock{constructor(o){super(o);lines.push(o)}},InfoWindow:ObjectMock,LatLng:class{constructor(a,b){this.lat=()=>a;this.lng=()=>b}},Point:ObjectMock,LatLngBounds:ObjectMock,Position:{RIGHT_CENTER:1},Event:{addListener:(target,type,fn)=>{listeners.push(fn);return fn},removeListener:h=>listeners.splice(listeners.indexOf(h),1)}}
 const stops=routeFor(createInitialState().destinations[0],0)
 const root={clientHeight:300}
 const dispose=drawNaver(m,root,{center:[35,127],zoom:10,stops})
 assert.deepEqual(markers.map(p=>p.icon.content.innerHTML.match(/aria-label="(\d+)번/)[1]),['2','4','5'])
 assert(markers.every((p,i)=>p.icon.content.innerHTML.includes('<svg')&&p.icon.content.innerHTML.includes(stops[i].type)))
 assert.equal(markers[0].icon.anchor.o,require("./mapMarker").MARKER_WIDTH/2)
 assert.deepEqual(lines[0].path.map(p=>[p.lat(),p.lng()]),stops.map(s=>s.p))
 dispose();assert.equal(listeners.length,0)
 const markerCount=markers.length,lineCount=lines.length
 const clearOverlay=drawNaver(m,root,{center:[35,127],zoom:10,stops,candidates:[{id:"c",p:[35.3,127.4],type:"카페",title:"후보"}]})
 const overlay=markers.slice(markerCount)
 assert.equal(overlay.length,stops.length+1)
 assert.match(overlay[0].icon.content.innerHTML,/aria-label="카페"/)
 assert(!overlay[0].icon.content.innerHTML.includes("번 "))
 assert.equal(lines.length,lineCount+1)
 assert.deepEqual(lines.at(-1).path.map(p=>[p.lat(),p.lng()]),stops.map(s=>s.p))
 clearOverlay();assert.equal(listeners.length,0)
 let picked
 const clear=drawNaver(m,root,{center:[35,127],zoom:10,pick:true},p=>picked=p)
 listeners[0]({coord:new m.LatLng(35.1,127.1)})
 assert.deepEqual(picked,[35.1,127.1]);clear()
})

test('sheet resize expands a map whose SDK root retains its old pixel size',async()=>{
 let callback,observed,size,center,disconnected=false
 global.document={createElement:()=>({style:{}})}
 global.ResizeObserver=class{constructor(fn){callback=fn}observe(target){observed=target}disconnect(){disconnected=true}}
 const host={clientWidth:390,clientHeight:24}
 const root={parentElement:host,clientWidth:390,clientHeight:24}
 class Base{setMap(){}close(){}setContent(){}open(){}}
 const m={Map:class extends Base{setSize(s){size=s;root.clientHeight=s.height}setCenter(p){center=p}},
  Marker:Base,Polyline:Base,InfoWindow:Base,
  Size:class{constructor(width,height){Object.assign(this,{width,height})}},
  LatLng:class{constructor(lat,lng){Object.assign(this,{lat,lng})}},Point:Base,
  Position:{RIGHT_CENTER:1},Event:{addListener:()=>1,removeListener(){}}}
 const dispose=drawNaver(m,root,{center:[35,127],zoom:10,focus:2,stops:[{n:2,p:[35.2,127.3],title:'selected'}]})
 assert.equal(observed,host)
 host.clientHeight=688
 callback()
 await new Promise(resolve=>setTimeout(resolve,150))
 assert.deepEqual([size.width,size.height],[390,688])
 assert.deepEqual([center.lat,center.lng],[35.2,127.3])
 dispose()
 assert.equal(disconnected,true)
})

test("SDK transient load failures remove scripts and permit retry",async()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const source=fs.readFileSync(require.resolve('./NaverMap.web.js'),'utf8');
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

test("drawNaver supports stateful update without recreating the map instance and updates selection highlight on keepCamera", (t) => {
  let mapCount = 0, backgroundClick, selected, cameraChanges = 0;
  const markers = [], motions = [];
  let reduce = false;
  const beforeMatchMedia = global.matchMedia;
  t.after(() => {
    if (beforeMatchMedia) global.matchMedia = beforeMatchMedia;
    else delete global.matchMedia;
  });
  global.matchMedia = query => ({ matches: reduce && query === "(prefers-reduced-motion: reduce)" });
  global.document = { createElement: () => ({ style: {}, querySelector(selector) {
    if (selector === "[data-pin-badge]") return { animate: () => motions.push(this) };
    if (selector === "[data-selected-name]" && this.innerHTML.includes("data-selected-name")) {
      return { addEventListener: (type,fn) => { this[type] = fn; } };
    }
  } }) };
  global.ResizeObserver = class { observe() {} disconnect() {} };
  class Base { constructor(o) { this.o = o; } setMap() {} fitBounds() { cameraChanges++; } setCenter() { cameraChanges++; } setZoom() { cameraChanges++; } }
  const m = {
    Map: class extends Base { constructor(r, o) { super(o); mapCount++; } },
    Marker: class extends Base { constructor(o) { super(o); markers.push(o); } },
    Polyline: Base,
    LatLng: class { constructor(a, b) { this.lat = () => a; this.lng = () => b; } },
    Point: Base, LatLngBounds: Base, Position: { RIGHT_CENTER: 1 },
    Event: { addListener(target, type, fn) { if (target instanceof m.Map && type === "click") backgroundClick = fn; if (target instanceof m.Marker && type === "click") target.o.click = fn; return fn; }, removeListener() {} },
  };
  const stops = [{ n: 1, p: [35.1, 127.1], title: "A", type: "카페" }, { n: 2, p: [35.2, 127.2], title: "B", type: "관광" }];
  const api = drawNaver(m, { clientHeight: 300 }, { center: [35, 127], zoom: 10, stops, keepCamera: true }, undefined, value => { selected = value; });
  assert.equal(cameraChanges, 1);
  api.update({ center: [35, 127], zoom: 10, stops, focus: 1 });
  assert.deepEqual(motions, [markers.at(-2).icon.content]);
  assert.equal(mapCount, 1);
  assert.equal(markers.at(-2).zIndex, 1000);
  assert.match(markers.at(-2).icon.content.innerHTML, /data-selected-name[^>]*>A</);
  const before = cameraChanges;
  markers.at(-1).click();
  assert.equal(selected, 2);
  api.update({ center: [35, 127], zoom: 10, stops, focus: 2, keepCamera: true });
  assert.equal(motions.length, 3);
  assert.equal(motions[1], markers.at(-2).icon.content);
  assert.equal(motions[2], markers.at(-1).icon.content);
  assert.equal(mapCount, 1);
  assert.equal(markers.at(-1).zIndex, 1000);
  assert.doesNotMatch(markers.at(-2).icon.content.innerHTML, /data-selected-name/);
  markers.at(-1).icon.content.click({ stopPropagation() {} });
  markers.at(-1).click();
  assert.deepEqual(selected, { n: 2, openInfo: true });
  const candidates = [{id: "c", p: [35.3,127.4], title: "정원", type: "카페"}];
  reduce = true;
  api.update({ center: [35, 127], zoom: 10, stops, candidates, focusCandidate: "c", keepCamera: true });
  assert.equal(motions.length, 3);
  assert.equal(markers.at(-3).zIndex, 1000);
  markers.at(-3).icon.content.click({ stopPropagation() {} });
  markers.at(-3).click();
  assert.deepEqual(selected, { candidateId: "c", openInfo: true });
  backgroundClick({});
  assert.equal(selected, null);
  api.update({ center: [35, 127], zoom: 10, stops, candidates, keepCamera: true });
  assert.equal(motions.length, 3);
  reduce = false;
  api.update({ center: [35, 127], zoom: 10, stops, candidates, keepCamera: true });
  assert.equal(motions.length, 3);
  assert.equal(cameraChanges, before);
  assert.ok(markers.slice(-3).every(marker => marker.zIndex !== 1000 && !marker.icon.content.innerHTML.includes("data-selected-name")));
  api();
});

test("NaverMap.web injectWarmStyle guards null document.head, injects once, and targets tile hosts only", () => {
  const vm = require("node:vm"), fs = require("node:fs");
  const source = fs.readFileSync(require.resolve("./NaverMap.web.js"), "utf8");
  const slice = source.slice(source.indexOf("let loading"), source.indexOf("export default"));

  // 1) SSR (document 없음)에서 무오류 반환
  const ssrCtx = { window: {}, client: "key", Event: class {} };
  vm.createContext(ssrCtx);
  vm.runInContext(slice, ssrCtx);
  ssrCtx.injectWarmStyle();

  // 2) document.head가 처음엔 null이었다가 나중에 준비되면 정상 1회 주입
  const appended = [];
  const doc = {
    head: null,
    createElement: (tag) => ({ tag, id: "", textContent: "" }),
    getElementById: (id) => appended.find((el) => el.id === id) || null,
  };
  const ctx = { window: {}, client: "key", Event: class {}, document: doc };
  vm.createContext(ctx);
  vm.runInContext(slice, ctx);
  ctx.injectWarmStyle();
  assert.equal(appended.length, 0);

  doc.head = { appendChild(el) { appended.push(el); } };
  ctx.injectWarmStyle();
  ctx.injectWarmStyle();
  assert.equal(appended.length, 1);
  assert.equal(appended[0].id, "soyo-naver-warm-style");
  assert.ok(appended[0].textContent.includes("nrbe.pstatic.net"));
  assert.ok(appended[0].textContent.includes("map.pstatic.net"));
  assert.ok(!appended[0].textContent.includes('img[src*="pstatic.net"]'));
  assert.ok(!appended[0].textContent.includes('img[src*="naver"]'));
});

test('map idle publishes a moved center and releases listeners on close', () => {
  global.ResizeObserver=class{observe(){}disconnect(){}};
  const listeners = new Map(), seen = [];
  const m = {
    Map:class{
      constructor(options){this.center=options.center;}
      getCenter(){return this.center;}
      getZoom(){return 14;}
    },
    Position:{RIGHT_CENTER:1},
    LatLng:class{constructor(a,b){this.lat=()=>a;this.lng=()=>b;}},
    Event:{
      addListener:(_,type,fn)=>{listeners.set(type,fn);return type;},
      removeListener:type=>listeners.delete(type),
    },
  };
  const api=drawNaver(m,{clientHeight:300},{center:[37.57,126.98],zoom:10},null,null,v=>seen.push(v));
  listeners.get('dragstart')();
  api.map.center=new m.LatLng(35.815,127.153);
  listeners.get('idle')();
  assert.deepEqual(seen.at(-1),{center:[35.815,127.153],zoom:14,moved:true});
  api();
  assert.equal(listeners.size,0);
});
