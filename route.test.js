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
 const types=["식사","카페","관광","산책","숙소","이동","쇼핑","기타"];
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
 assert(markerMarkup(10,"bad<script>","bad<script>").includes("10번 기타"));
 assert(!markerMarkup(10,"bad<script>","bad<script>").includes("<script>"));
 assert(!markerMarkup("+",null,"#49B838",true).includes("<svg"));
 assert(markerMarkup(1,"카페","#49B838",true).includes("3px solid #ffbf60"));
});

test("candidate badge is the same category glyph but has no visit number",()=>{
 const {candidateMarkerMarkup,CANDIDATE_SIZE}=require("./mapMarker");
 const html=candidateMarkerMarkup("카페");
 assert(html.includes('aria-label="후보 장소 · 카페"'));
 assert(html.includes(categorySvg("카페",23)));
 assert(html.includes("width:"+CANDIDATE_SIZE+"px"));
 assert(!html.includes("번 "));
 assert(candidateMarkerMarkup("카페",true).includes("3px solid #ffbf60"));
});

test("native WebView preserves its source only for matching camera-only updates",()=>{
 const source=require('node:fs').readFileSync(require.resolve('./RouteView.js'),'utf8');
 const ref={current:null};
 const render=new Function('html','keepCamera','nonCameraKey','useRef',source.slice(source.indexOf(' const cached='),source.indexOf(' return <WebView'))+';return source');
 const first=render('first',false,'a',()=>ref);
 assert.equal(render('camera',true,'a',()=>ref),first);
 const changed=render('content',true,'b',()=>ref);assert.notEqual(changed,first);
 assert.equal(changed.html,'content');
 assert.equal(render('content',false,'b',()=>ref),changed);
 assert.notEqual(render('camera2',false,'b',()=>ref),changed);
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
 for(const name of "location map compass calendar earth settings camera search star star-outline checkbox checkmark-circle ellipse-outline square-outline time document-text card images-outline cloud-offline-outline cloud-download-outline cloud-upload-outline navigate pricetag pencil build-outline lock-closed-outline eye-outline eye-off-outline swap-horizontal close-circle add remove refresh sync checkmark close open-outline expand locate reorder-three-outline download-outline trash-outline chevron-back chevron-forward chevron-up chevron-down arrow-back".split(" ")){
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
