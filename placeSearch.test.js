const test=require("node:test"),assert=require("node:assert/strict");
const {createPlaceSearch}=require("./server/placeSearch.cjs");
const {positionOf,normalizePlace}=require("./placeResult");
const now=()=>new Date("2026-12-21T02:00:00Z");
function fixture(extra={}){
 let stored={};
 const store={load:()=>structuredClone(stored),save:value=>{stored=structuredClone(value)}};
 const options={googleQuotaVerified:true,clientId:"fake-id",clientSecret:"fake-secret",store,now,fetchImpl:async()=>({ok:true,json:async()=>({items:[{title:"<b>사성암</b>",roadAddress:"전남 구례군",mapx:"1274808500",mapy:"351801700",category:"관광"}]})}),...extra};
 return {handler:createPlaceSearch(options),options,usage:()=>stored};
}
async function run(handler,{method="GET",headers={},query="구례 사성암"}={}){
 let body="",status;
 const response={setHeader(){},writeHead(s){status=s},end(s){body=s}};
 await handler({method,headers:{host:"localhost:8190",...headers}},response,new URL("http://localhost:8190/api/places/search?q="+encodeURIComponent(query)));
 return {status,body:JSON.parse(body)};
}
test("coordinates, safe display text and result order",()=>{
 assert.deepEqual(positionOf("1274808500","351801700"),[35.18017,127.48085]);
 assert.deepEqual(positionOf("127.48","35.18"),[35.18,127.48]);
 assert.equal(positionOf("",""),null);
 assert.equal(positionOf("invalid","35"),null);
 const p=normalizePlace({title:"<b>A</b> &amp; B",link:"javascript:alert(1)",category:"카페,디저트>카페"});
 assert.equal(p.name,"A & B");assert.equal(p.link,"");assert.equal(p.type,"카페");
});
test("success keeps keys on upstream headers only",async()=>{
 let url,headers;
 const f=fixture({fetchImpl:async(u,o)=>{url=u;headers=o.headers;return {ok:true,json:async()=>({items:[{title:"A",mapx:"127.1",mapy:"35.1"},{title:"B"}]})}}});
 const r=await run(f.handler);
 assert.equal(r.status,200);
 assert.deepEqual(r.body.items.map(x=>x.name),["A","B"]);
 assert.equal(url.origin,"https://naverapihub.apigw.ntruss.com");
 assert.equal(url.searchParams.get("display"),"5");
 assert.equal(headers["X-NCP-APIGW-API-KEY"],"fake-secret");
 assert.equal(JSON.stringify(r.body).includes("fake-secret"),false);
});
test("invalid queries, cross origin and unsupported methods never call NAVER",async()=>{
 let calls=0;
 const f=fixture({fetchImpl:async()=>{calls++;throw Error()}});
 assert.equal((await run(f.handler,{query:"a"})).status,400);
 assert.equal((await run(f.handler,{headers:{origin:"https://untrusted.example"}})).status,403);
 assert.equal((await run(f.handler,{headers:{"sec-fetch-site":"cross-site"}})).status,403);
 assert.equal((await run(f.handler,{method:"POST"})).status,405);
 assert.equal(calls,0);
});
test("daily quota persists across handler restart",async()=>{
 const f=fixture({dailyLimit:1});
 assert.equal((await run(f.handler)).status,200);
 const restart=createPlaceSearch(f.options);
 assert.equal((await run(restart)).status,429);
 assert.equal(f.usage().dayCount,1);
});
test("monthly quota survives day change and resets next month",async()=>{
 let date=now();
 const f=fixture({monthlyLimit:1,now:()=>date});
 assert.equal((await run(f.handler)).status,200);
 date=new Date("2026-12-22T02:00:00Z");
 assert.equal((await run(f.handler)).status,429);
 date=new Date("2027-01-01T02:00:00Z");
 assert.equal((await run(f.handler)).status,200);
});
test("failure responses redact upstream details and count attempted requests",async()=>{
 const f=fixture({fetchImpl:async()=>{throw Error("fake-secret upstream-details")}});
 const r=await run(f.handler);
 assert.equal(r.status,502);
 assert.equal(JSON.stringify(r.body).includes("fake-secret"),false);
 assert.equal(f.usage().dayCount,1);
});
test("missing keys or broken quota storage prevents upstream calls",async()=>{
 assert.equal((await run(fixture({clientSecret:""}).handler)).status,503);
 assert.equal((await run(fixture({store:{load(){throw Error()}}}).handler)).status,503);
 assert.equal((await run(fixture({store:{load:()=>({}),save(){throw Error()}}}).handler)).status,503);
});
test("concurrent requests are capped",async()=>{
 let finish;
 const f=fixture({maxConcurrent:1,fetchImpl:()=>new Promise(r=>finish=r)});
 const first=run(f.handler);
 assert.equal((await run(f.handler)).status,429);
 finish({ok:true,json:async()=>({items:[]})});
 assert.equal((await first).status,200);
});
test("google places search keeps api key on upstream headers and normalizes results",async()=>{
 let url,opts;
 const f=fixture({
  googleApiKey:"fake-google-key",
  fetchImpl:async(u,o)=>{
   url=u;opts=o;
   return {
    ok:true,
    json:async()=>({
     places:[
      {
       id:"ChIJ123",
       displayName:{text:"도쿄 타워"},
       formattedAddress:"4 Chome-2-8 Shibakoen, Minato City, Tokyo",
       location:{latitude:35.65858,longitude:139.74543},
       primaryTypeDisplayName:{text:"관광 명소"},
       types:["tourist_attraction"],
       googleMapsUri:"https://maps.google.com/?cid=123"
      }
     ]
    })
   };
  }
 });
 let body="",status;
 const response={setHeader(){},writeHead(s){status=s},end(s){body=s}};
 await f.handler(
  {method:"GET",headers:{host:"localhost:8190"}},
  response,
  new URL("http://localhost:8190/api/places/search?provider=google&q="+encodeURIComponent("도쿄 타워"))
 );
 const parsed=JSON.parse(body);
 assert.equal(status,200);
 assert.equal(parsed.source,"GOOGLE");
 assert.equal(parsed.items[0].name,"도쿄 타워");
 assert.deepEqual(parsed.items[0].position,[35.65858,139.74543]);
 assert.equal(url.origin,"https://places.googleapis.com");
 assert.equal(opts.method,"POST");
 assert.equal(opts.headers["X-Goog-Api-Key"],"fake-google-key");
 // Keep the exact Pro-or-lower field mask: adding hours, ratings, or website fields can increase the billed SKU.
 assert.equal(opts.headers["X-Goog-FieldMask"],"places.id,places.displayName,places.formattedAddress,places.location,places.types,places.primaryTypeDisplayName,places.googleMapsUri");
 assert.equal(body.includes("fake-google-key"),false);
});
test("missing google api key returns 503 with fallback link and rejects unknown provider",async()=>{
 const f=fixture({googleApiKey:""});
 let body="",status;
 const response={setHeader(){},writeHead(s){status=s},end(s){body=s}};
 await f.handler(
  {method:"GET",headers:{host:"localhost:8190"}},
  response,
  new URL("http://localhost:8190/api/places/search?provider=google&q="+encodeURIComponent("도쿄 타워"))
 );
 assert.equal(status,503);
 assert.ok(JSON.parse(body).searchUrl.includes("google.com/maps"));
 await f.handler(
  {method:"GET",headers:{host:"localhost:8190"}},
  response,
  new URL("http://localhost:8190/api/places/search?provider=unknown&q="+encodeURIComponent("도쿄 타워"))
 );
 assert.equal(status,400);
});
test("vercel https origin with x-forwarded-proto is allowed and memoryUsage works",async()=>{
 const {memoryUsage}=require("./server/placeSearch.cjs");
 const f=fixture({store:memoryUsage()});
 const vercelHost="soyo-app.example";
 const ok=await run(f.handler,{
  headers:{
   host:vercelHost,
   "x-forwarded-host":vercelHost,
   "x-forwarded-proto":"https",
   origin:"https://"+vercelHost
  }
 });
 assert.equal(ok.status,200);
 const blocked=await run(f.handler,{
  headers:{
   host:vercelHost,
   "x-forwarded-host":vercelHost,
   "x-forwarded-proto":"https",
   origin:"https://untrusted.example"
  }
 });
 assert.equal(blocked.status,403);
});
test("Google quota verification blocks upstream even with a key",async()=>{
 let calls=0;
 const f=fixture({googleApiKey:"fake-google-key",googleQuotaVerified:false,
 fetchImpl:async()=>{calls++;throw Error("must not call")}});
 let code,body;const res={setHeader(){},writeHead(s){code=s},end(s){body=JSON.parse(s)}};
 await f.handler({method:"GET",headers:{host:"localhost:8190"}},res,new URL("http://localhost:8190/api/places/search?provider=google&q=Taipei"));
 assert.equal(code,503);assert.equal(calls,0);assert.match(body.searchUrl,/google.com/);
});
test("Google counters are separate, bounded at 100/day, persisted across restart",async()=>{
 let stored={},calls=0,clock=new Date("2026-12-21T02:00:00Z");
 const store={load:()=>structuredClone(stored),save:v=>{stored=structuredClone(v)}};
 const opts={googleApiKey:"fake",googleQuotaVerified:true,store,googleDailyLimit:500,googleMonthlyLimit:99999,
 clientId:"fake",clientSecret:"fake",now:()=>clock,perMinute:1000,
 fetchImpl:async()=>{calls++;return {ok:true,json:async()=>({places:[],items:[]})}}};
 let handler=createPlaceSearch(opts),status;
 const res={setHeader(){},writeHead(s){status=s},end(){}};
 const req={method:"GET",headers:{host:"localhost:8190"}};
 const url=new URL("http://localhost:8190/api/places/search?provider=google&q=Taipei");
 for(let i=0;i<100;i++){await handler(req,res,url);assert.equal(status,200)}
 handler=createPlaceSearch(opts);
 await handler(req,res,url);assert.equal(status,429);assert.equal(calls,100);
 const naver=await run(handler);assert.equal(naver.status,200);assert.equal(stored.google.dayCount,100);assert.equal(stored.dayCount,1);
 clock=new Date("2026-12-22T02:00:00Z");await handler(req,res,url);assert.equal(status,200);
 stored.google.monthCount=3000;handler=createPlaceSearch(opts);
 await handler(req,res,url);assert.equal(status,429);
});


test("domestic trips use NAVER and overseas trips use Google Maps, including legacy countries", () => {
 const {placeSearchProvider,placeSearchPath,isOverseasTrip}=require("./model");
 assert.equal(placeSearchProvider({scope:"domestic",province:"전북",name:"전주"}),"naver");
 assert.equal(placeSearchProvider({province:"경기",name:"수원"}),"naver");
 for(const trip of [{scope:"overseas",province:"대만",name:"타이베이"},{province:"일본",name:"도쿄"},{scope:"domestic",province:"대만",name:"타이베이"},{scope:"overseas",province:"기타 해외",name:"시드니"}]){
  assert.equal(isOverseasTrip(trip),true);
  assert.equal(placeSearchProvider(trip),"google");
  const url=new URL(placeSearchPath(trip,"타이베이 카페"),"http://localhost:8190");
  assert.equal(url.pathname,"/api/places/search");
  assert.equal(url.searchParams.get("provider"),"google");
  assert.equal(url.searchParams.get("q"),"타이베이 카페");
 }
 assert.equal(new URL(placeSearchPath({province:"서울"},"광화문"),"http://localhost:8190").searchParams.get("provider"),"naver");
});
test("overseas Google search forwards regionCode and locationBias around the trip city", async () => {
 const {placeSearchPath}=require("./model");
 let sentBody=null;
 const f=fixture({
  googleApiKey:"fake-google-key",
  googleQuotaVerified:true,
  fetchImpl:async(_u,o)=>{
   sentBody=JSON.parse(o.body);
   return {ok:true,json:async()=>({places:[]})};
  }
 });
 const reqUrl=new URL(placeSearchPath({scope:"overseas",province:"대만",name:"타이베이"},"Xing Fu Tang"),"http://localhost:8190");
 let status;
 const res={setHeader(){},writeHead(s){status=s},end(){}};
 await f.handler({method:"GET",headers:{host:"localhost:8190"}},res,reqUrl);
 assert.equal(status,200);
 assert.equal(sentBody.textQuery,"Xing Fu Tang");
 assert.equal(sentBody.regionCode,"TW");
 assert.equal(sentBody.locationBias.circle.center.latitude,25.033);
 assert.equal(sentBody.locationBias.circle.center.longitude,121.5654);
 assert.equal(sentBody.pageSize,8);
});

test("Google search uses the viewed area, keeps explicit place text and can drop all trip hints",async()=>{
 const {placeSearchPath}=require("./model");
 const trip={scope:"overseas",province:"일본",name:"도쿄"};
 const bodies=[];
 const f=fixture({googleApiKey:"fake",googleQuotaVerified:true,fetchImpl:async(_u,o)=>{
  bodies.push(JSON.parse(o.body));
  return {ok:true,json:async()=>({places:[]})};
 }});
 for(const priority of [{center:[34.69372,135.50228],radius:2500},{global:true}]){
  const url=new URL(placeSearchPath(trip,"교토 카페",priority),"http://localhost:8190");
  await f.handler({method:"GET",headers:{host:"localhost:8190"}},{setHeader(){},writeHead(s){assert.equal(s,200)},end(){}},url);
 }
 assert.equal(bodies[0].textQuery,"교토 카페");
 assert.deepEqual(bodies[0].locationBias.circle,{center:{latitude:34.694,longitude:135.502},radius:2500});
 assert.equal(bodies[1].locationBias,undefined);
 assert.equal(bodies[1].regionCode,undefined);
 assert.equal(bodies[1].textQuery,"교토 카페");
});

test("deployed search only accepts the app itself and the listed Pages origin",async()=>{
 const f=fixture({requireClient:true,extraOrigins:["https://user.github.io"],perMinute:50});
 const call=async headers=>{const sent={};let status;await f.handler({method:"GET",headers:{host:"a.vercel.app","x-forwarded-proto":"https",...headers}},{setHeader(k,v){sent[k]=v},writeHead(s){status=s},end(){}},new URL("https://a.vercel.app/api/places/search?q=test"));return {status,sent}};
 assert.equal((await call({})).status,403);
 assert.equal((await call({"sec-fetch-site":"same-origin"})).status,200);
 assert.equal((await call({referer:"https://a.vercel.app/trip"})).status,200);
 assert.equal((await call({"x-soyo-client":"native"})).status,200);
 const pages=await call({origin:"https://user.github.io","sec-fetch-site":"cross-site"});
 assert.equal(pages.status,200);assert.equal(pages.sent["Access-Control-Allow-Origin"],"https://user.github.io");
 const other=await call({origin:"https://evil.github.io","sec-fetch-site":"cross-site"});
 assert.equal(other.status,403);assert.equal(other.sent["Access-Control-Allow-Origin"],undefined);
});

test("category matching excludes history, regions and barber shops",()=>{
 const { normalizeGooglePlace } = require("./placeResult");
 for(const category of ['역사','지역','barber_shop','gas_station','electric_vehicle_charging_station','radio_station','tv_station','police_station','fire_station','교통,수송>주유소','교통,수송>주차장'])assert.notEqual(normalizePlace({category}).type,'교통');
 assert.notEqual(normalizePlace({category:'barber_shop'}).type,'식사');
 for(const category of ['기차역','지하철역','전철역','교통,수송>지하철,전철','교통,수송>여객선>선착장','KTX','SRT','공항','버스터미널','train_station','bus_terminal','bus_stop','ferry_terminal'])assert.equal(normalizePlace({category}).type,'교통');
 assert.equal(normalizeGooglePlace({types:['electric_vehicle_charging_station']}).type,'관광');
 assert.equal(normalizeGooglePlace({types:['bus_stop']}).type,'교통');
 for (const type of ["train","transit","bus","subway"])
   assert.equal(normalizeGooglePlace({types:[type]}).type,"교통");
 assert.equal(normalizeGooglePlace({types:['ferry_terminal']}).type,'교통');
});
test("convenience stores take priority over general shopping and food types",()=>{
 const {normalizeGooglePlace}=require("./placeResult");
 assert.equal(normalizePlace({category:"쇼핑,유통>편의점"}).type,"편의점");
 assert.equal(normalizeGooglePlace({types:["convenience_store","food","store"]}).type,"편의점");
 assert.equal(normalizePlace({category:"コンビニ"}).type,"편의점");
 assert.equal(normalizePlace({category:"department_store"}).type,"쇼핑");
});
test("pub categories are distinct from restaurants and non-alcoholic bars",()=>{
 const {normalizeGooglePlace}=require("./placeResult");
 for(const category of ["음식점>술집>호프,요리주점","일식>이자카야","펍","와인바","bar","pub","居酒屋"])
   assert.equal(normalizePlace({category}).type,"술집");
 for(const category of ["barber_shop","juice_bar","sushi bar","커피바"])
   assert.notEqual(normalizePlace({category}).type,"술집");
 assert.equal(normalizeGooglePlace({types:["wine_bar","restaurant"]}).type,"술집");
 assert.equal(normalizeGooglePlace({types:["restaurant","bar"]}).type,"식사");
});
test("bakeries and rice cake shops are distinct from cafes and tteok dishes",()=>{
 const {normalizeGooglePlace}=require("./placeResult");
 const type=category=>normalizePlace({category}).type;
 for(const category of ["카페,디저트>베이커리","음식점>제과,베이커리","카페,디저트>떡,한과","떡집","빵집","bakery"])
   assert.equal(type(category),"간식",category);
 for(const category of ["카페,디저트>카페","카페,디저트","카페,디저트>빙수"]) assert.equal(type(category),"카페",category);
 for(const category of ["분식>떡볶이","한식>떡갈비","한식>떡국"]) assert.notEqual(type(category),"간식",category);
 const google=(text,types)=>normalizeGooglePlace({primaryTypeDisplayName:text&&{text},types}).type;
 assert.equal(google("베이커리",["bakery","cafe","food"]),"간식");
 assert.equal(google("",["bakery","food"]),"간식");
 assert.equal(google("카페",["bakery","cafe","food"]),"카페");
 assert.equal(google("커피숍",["coffee_shop","bakery","cafe"]),"카페");
});
test("saved bakery places keep their type while existing cafes stay cafes",()=>{
 const {savedPlaces,candidateFields}=require("./model");
 const trip={candidates:{places:[{id:"a",name:"빵",type:"간식"},{id:"b",name:"차",type:"카페"}],cafes:[{id:"c",name:"옛 카페"}]}};
 assert.deepEqual(savedPlaces(trip).map(x=>x.type),["간식","카페","카페"]);
 assert.equal(candidateFields(savedPlaces(trip)[0]).type,"간식");
});
test("empty Google coordinates never introduce a zero location bias",async()=>{
 for(const coords of ['lat=&lng=','lat=%20&lng=%20','lat=0&lng=0']){
  let request;
  const f=fixture({googleApiKey:'key',fetchImpl:async(u,o)=>{request=JSON.parse(o.body);return {ok:true,json:async()=>({places:[]})}}});
  const res={setHeader(){},writeHead(){},end(){}};
  await f.handler({method:'GET',headers:{host:'localhost:8190'}},res,new URL('http://localhost:8190/api/places/search?q=test&provider=google&'+coords));
  assert.equal(!!request.locationBias,coords==='lat=0&lng=0');
 }
});
test("Windows passes only NAVER map links to the ego launcher",()=>{
 const {egoNaverLink}=require("./mapRegion");
 const ua="Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
 const url="https://map.naver.com/p/search/"+encodeURIComponent("전주 & 떡 #1");
 assert.equal(new URL(egoNaverLink(url,ua)).searchParams.get("url"),url);
 assert.equal(egoNaverLink(url,"iPhone"),null);
 for(const bad of ["https://map.naver.com.example.org/","https://www.google.com/maps","https://user@map.naver.com/","file://map.naver.com/a"])
   assert.equal(egoNaverLink(bad,ua),null);
});
test("NAVER place buttons show the pin without starting a route, or search with the address",()=>{
 const {naverAppLink}=require("./mapRegion");
 const trip={province:"전북"}, app="https://example.org/soyo/", name="빵 & 떡 #1";
 const place={name,address:"전주시"};
 const pin=new URL(naverAppLink(trip,{...place,position:[35.815,127.153]},app));
 assert.equal(pin.protocol+pin.host,"nmap:place");
 assert.deepEqual(Object.fromEntries(pin.searchParams),{lat:"35.815",lng:"127.153",name,appname:app});
 const search=new URL(naverAppLink(trip,place,app));
 assert.equal(search.host,"search");
 assert.equal(search.searchParams.get("query"),name+" 전주시");
 assert.equal(naverAppLink({province:"일본"},place,app),null);
});
test("NAVER iOS car routes pass only the destination, with Korean names safely encoded",()=>{
 const {naverDirections}=require("./mapRegion");
 const app="https://example.org/soyo/trip", name="전주 & 한옥마을 #1";
 const url=new URL(naverDirections({province:"전북"},{name,position:[35.815,127.153]},app));
 assert.equal(url.protocol,"nmap:");
 assert.equal(url.host+url.pathname,"route/car");
 assert.deepEqual(Object.fromEntries(url.searchParams),{dlat:"35.815",dlng:"127.153",dname:name,appname:app});
});
test("unpinned domestic places open app search and foreign trips bypass NAVER",()=>{
 const {naverDirections}=require("./mapRegion");
 const place={place:"테스트 역",address:"전주시",position:null};
 for(const position of [null,[0,0],[NaN,127]]) {
  const url=new URL(naverDirections({province:"전북"},{...place,position},"com.example.soyo"));
  assert.equal(url.host,"search");
  assert.equal(url.searchParams.get("query"),"테스트 역 전주시");
 }
 assert.equal(naverDirections({province:"일본"},place,"com.example.soyo"),null);
});
test("web directions default to driving on NAVER and walking on Google",()=>{
 const source=require('node:fs').readFileSync(require.resolve('./PlaceInfoPopup.js'),'utf8');
 const build=new Function('placeSearchProvider',source.slice(source.indexOf('function latLngToMercator'),source.indexOf('function buildExternalUrls'))+';return buildDirectionUrl')(require("./model").placeSearchProvider);
 const kr={name:"나들이",province:"전북"},jp={name:"도쿄",province:"일본"};
 const pinned={name:"테스트",position:[35.8,127.1]},unpinned={name:"테스트"};
 for(const place of [pinned,unpinned]) for(const from of [null,[35.7,127]]) {
  assert.match(new URL(build(kr,place,true,from)).pathname,/\/car$/);
  assert.equal(new URL(build(kr,place,false,from)).searchParams.get("pathType"),"0");
  const google=new URL(build(jp,place,false,from)).searchParams;
  assert.equal(google.get("travelmode"),"walking");
  assert.equal(google.get("destination"),place.position?"35.8,127.1":"테스트");
 }
});
test("official map links reject lookalike domains",()=>{
 const source=require('node:fs').readFileSync(require.resolve('./PlaceInfoPopup.js'),'utf8');
 const build=new Function('isGoogle',source.slice(source.indexOf('  const isOfficialMapLink ='),source.indexOf('  const officialLink ='))+';return isOfficialMapLink');
 const google=build(true),naver=build(false);
 for(const url of ['https://google.evil.com','https://evilgoogle.com','https://maps.google.com.evil.com'])assert.equal(google(url),false);
 for(const url of ['https://evilmap.naver.com','https://place.naver.com.evil.com'])assert.equal(naver(url),false);
 assert.equal(google('https://maps.google.com'),true);assert.equal(naver('https://map.naver.com'),true);
});

const photoQuery="/api/places/search?provider=google&photo=1&q=Taipei101&lat=25.0340&lng=121.5645";
const foundPlace={
 displayName:{text:"타이베이 101"},location:{latitude:25.0339,longitude:121.5646},googleMapsUri:"https://maps.google.com/?cid=1",
 photos:[{name:"places/abc/photos/def",widthPx:4000,heightPx:3000,authorAttributions:[{displayName:"작성자",uri:"//maps.google.com/contrib/1",photoUri:"//lh3.googleusercontent.com/a"}]}],
};
function photoFixture({places=[foundPlace],...extra}={}){
 const calls=[];
 const f=fixture({googleApiKey:"fake-google-key",googlePhotoVerified:true,
  fetchImpl:async(u,o)=>{
   calls.push({url:u,options:o});
   return {ok:true,json:async()=>u.pathname.endsWith("/media")?{photoUri:"https://lh3.googleusercontent.com/p/x"}:{places}};
  },...extra});
 return {...f,calls};
}
async function get(handler,path){
 let status,body="";
 await handler({method:"GET",headers:{host:"localhost:8190"}},{setHeader(){},writeHead(s){status=s},end(s){body=s}},new URL(path,"http://localhost:8190"));
 return {status,body:JSON.parse(body),text:body};
}
test("NAVER image search sends only region and name for domestic places",()=>{
 const {naverImageQuery}=require("./model");
 const trip={province:"전북",municipality:"전주시",name:"비공개 제목"};
 const place={place:"예시 카페",address:"서울 강남구 예시로 123",position:[37,127]};
 assert.equal(naverImageQuery(trip,place),"서울 강남구 예시 카페");
 assert.equal(naverImageQuery(trip,{name:"가게"}),"전주시 가게");
 assert.equal(naverImageQuery({province:"일본"},place),"");
});
test("image permission errors offer external search without exposing upstream details",async()=>{
 for(const status of [401,403,429,500]){
  const f=fixture({fetchImpl:async()=>({ok:false,status,json:async()=>({message:"private diagnostics"})})});
  const r=await get(f.handler,"/api/places/search?provider=naver&images=1&q=example");
  assert.equal(r.status,status===429?429:status===500?502:503);
  assert.equal(r.body.code==="NAVER_IMAGE_ACCESS",status===401||status===403);
  assert.equal(r.text.includes("private diagnostics"),false);
 }
});
test("NAVER image pages keep three ordered thumbnails, safe links and shared quota",async()=>{
 const calls=[];
 const f=fixture({dailyLimit:2,fetchImpl:async u=>{
   calls.push(u);
   const items=[1,2,3,4].map(n=>({title:"<b>사진</b>"+n,thumbnail:"https://search.pstatic.net/"+n,link:"https://example.org/"+n}));
   items[1].link="javascript:alert(1)";
   items[2].thumbnail="https://evil.example.org/3";
   return {ok:true,json:async()=>({total:6,items})};
 }});
 const url="/api/places/search?provider=naver&images=1&q=abc&start=";
 for(const bad of ["0","2","-2","1.1","1003"])assert.equal((await get(f.handler,url+bad)).status,400);
 assert.equal((await get(f.handler,url.replace("naver","google")+"1")).status,400);
 assert.equal(calls.length,0);
 const a=await get(f.handler,url+"1");
 assert.equal(a.status,200);
 assert.equal(a.body.hasNext,true);
 assert.equal(calls[0].pathname,"/search/v1/image");
 assert.equal(calls[0].searchParams.get("display"),"3");
 assert.equal(calls[0].searchParams.get("sort"),"sim");
 assert.deepEqual(a.body.items.map(x=>x.title),["사진1","사진2","사진3"]);
 assert.equal(a.body.items[0].thumbnail,"https://search.pstatic.net/1");
 assert.equal(a.body.items[1].link,"");
 assert.equal(a.body.items[2].thumbnail,"");
 assert.equal((await get(f.handler,url+"4")).body.hasNext,false);
 assert.equal(calls[1].searchParams.get("start"),"4");
 assert.equal((await run(f.handler)).status,429);
});
test("unverified photo quota never calls or counts",async()=>{
 const f=photoFixture({googlePhotoVerified:false});
 const r=await get(f.handler,photoQuery);
 assert.equal(r.status,503);assert.match(r.body.searchUrl,/google.com/);
 assert.equal(f.calls.length,0);assert.deepEqual(f.usage(),{});
});
test("photo lookup keeps the key in headers and normalizes attributions",async()=>{
 const f=photoFixture();
 const r=await get(f.handler,photoQuery);
 assert.equal(r.status,200);
 assert.deepEqual(r.body.photo,{uri:"https://lh3.googleusercontent.com/p/x",width:4000,height:3000,
  authors:[{name:"작성자",uri:"https://maps.google.com/contrib/1",avatar:"https://lh3.googleusercontent.com/a"}],link:"https://maps.google.com/?cid=1"});
 assert.equal(r.body.name,"타이베이 101");
 const [search,media]=f.calls;
 assert.equal(search.options.headers["X-Goog-FieldMask"],"places.id,places.displayName,places.location,places.googleMapsUri,places.photos");
 const sent=JSON.parse(search.options.body);
 assert.equal(sent.pageSize,1);assert.equal(sent.locationBias.circle.radius,500);
 assert.equal(media.url.href,"https://places.googleapis.com/v1/places/abc/photos/def/media?maxWidthPx=1200&maxHeightPx=1200&skipHttpRedirect=true");
 assert.equal(media.options.headers["X-Goog-Api-Key"],"fake-google-key");
 assert.equal(media.options.redirect,"error");
 assert.equal(r.text.includes("fake-google-key"),false);
 assert.equal(f.usage().googlePhoto.dayCount,1);assert.equal(f.usage().google.dayCount,1);
});
test("missing or distant photos skip the media call and its counter",async()=>{
 for(const places of [[],[{...foundPlace,photos:[]}],[{...foundPlace,location:{latitude:25.06,longitude:121.5645}}],[{...foundPlace,location:undefined}]]){
  const f=photoFixture({places});
  const r=await get(f.handler,photoQuery);
  assert.equal(r.status,200);assert.equal(r.body.photo,null);
  assert.equal(f.calls.length,1);assert.equal(f.usage().googlePhoto,undefined);
 }
});
test("photo daily limit blocks every upstream call and stays at 100 or less",async()=>{
 let stored={googlePhoto:{day:"2026-12-21",dayCount:100}};
 const f=photoFixture({googlePhotoDailyLimit:500,store:{load:()=>structuredClone(stored),save:v=>{stored=v}}});
 assert.equal((await get(f.handler,photoQuery)).status,429);
 assert.equal(f.calls.length,0);
 stored={googlePhoto:{day:"2026-12-21",dayCount:-1}};
 const broken=photoFixture({store:{load:()=>structuredClone(stored),save(){}}});
 assert.equal((await get(broken.handler,photoQuery)).status,503);
 assert.equal(broken.calls.length,0);
});
test("concurrent photo requests cannot pass the daily limit",async()=>{
 const f=photoFixture({googlePhotoDailyLimit:1});
 const results=await Promise.all([get(f.handler,photoQuery),get(f.handler,photoQuery)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,429]);
 assert.equal(f.calls.filter(c=>c.url.pathname.endsWith("/media")).length,1);
 assert.equal(f.usage().googlePhoto.dayCount,1);
});
test("domestic place popups skip Google photos and keep NAVER search",()=>{
 const {placePhotoPath,placeSearchPath}=require("./model");
 const trip={name:"주말 나들이",province:"전북",municipality:"전주시"};
 const place={source:"naver",name:"한옥마을",address:"전북 전주시",position:[35.815,127.153]};
 assert.equal(placePhotoPath(trip,place),null);
 assert.equal(placePhotoPath(trip,{place:"카페"}),null);
 assert.equal(new URL(placeSearchPath(trip,place.name),"https://example.org").searchParams.get("provider"),"naver");
});

test("existing domestic Google IDs stay intact but cannot trigger a photo lookup",()=>{
 const {placePhotoPath,googlePlaceKey,googlePlaceId}=require("./model");
 const trip={province:"전북"};
 const a={name:"카페",address:"전북 전주시 완산구"},b={...a,address:"전북 전주시 덕진구"};
 const googlePlace={id:"ChIJraeA2rarQjQRPBBjyR3RxKw",key:googlePlaceKey(trip,a)};
 const saved={...a,googlePlace};
 assert.equal(placePhotoPath(trip,saved),null);
 assert.equal(googlePlaceId(trip,saved),googlePlace.id);
 assert.equal(googlePlaceId(trip,{...b,googlePlace}),"");
});

test("photo requests require Google and plain search responses stay unchanged",async()=>{
 const f=photoFixture();
 assert.equal((await get(f.handler,"/api/places/search?provider=naver&photo=1&q=Taipei")).status,400);
 assert.equal(f.calls.length,0);
 const r=await get(f.handler,"/api/places/search?provider=google&q=Taipei");
 assert.deepEqual(Object.keys(r.body),["items","source","searchUrl"]);
 assert.equal(f.calls.length,1);
});

const PLACE_ID="ChIJraeA2rarQjQRPBBjyR3RxKw";
const idQuery=photoQuery+"&placeId="+PLACE_ID;
function idFixture({detail=200,...extra}={}){
 const calls=[];
 const f=fixture({googleApiKey:"fake-google-key",googlePhotoVerified:true,
  fetchImpl:async(u,o)=>{
   calls.push({url:u,options:o});
   if(u.pathname==="/v1/places/"+PLACE_ID)return {ok:detail===200,status:detail,json:async()=>({id:PLACE_ID,photos:[{...foundPlace.photos[0],googleMapsUri:"https://maps.google.com/photo"}]})};
   return {ok:true,json:async()=>u.pathname.endsWith("/media")?{photoUri:"https://lh3.googleusercontent.com/p/x"}:{places:[{...foundPlace,id:PLACE_ID+"new"}]}};
  },...extra});
 return {...f,calls};
}
test("a place number skips text search and its counter, even when search is exhausted",async()=>{
 let stored={google:{day:"2026-12-21",dayCount:100,month:"2026-12",monthCount:3000}};
 const f=idFixture({store:{load:()=>structuredClone(stored),save:v=>{stored=structuredClone(v)}}});
 const r=await get(f.handler,idQuery);
 assert.equal(r.status,200);assert.equal(r.body.placeId,PLACE_ID);assert.equal(r.body.name,"");
 assert.equal(r.body.photo.link,"https://maps.google.com/photo");
 const [detail,media]=f.calls;
 assert.equal(f.calls.length,2);
 assert.equal(detail.url.href,"https://places.googleapis.com/v1/places/"+PLACE_ID+"?languageCode=ko");
 assert.deepEqual(detail.options.headers,{"X-Goog-Api-Key":"fake-google-key","X-Goog-FieldMask":"id,photos"});
 assert.equal(detail.options.method,undefined);
 assert.match(media.url.pathname,/media$/);
 assert.equal(stored.google.dayCount,100);assert.equal(stored.googlePhoto.dayCount,1);
});
test("an expired place number falls back to a counted text search",async()=>{
 for(const detail of [404,400]){
  const f=idFixture({detail});
  const r=await get(f.handler,idQuery);
  assert.equal(r.status,200);assert.equal(r.body.placeId,PLACE_ID+"new");
  assert.equal(f.calls.length,3);assert.equal(f.usage().google.dayCount,1);
 }
 let stored={google:{day:"2026-12-21",dayCount:100,month:"2026-12",monthCount:100}};
 const full=idFixture({detail:404,store:{load:()=>structuredClone(stored),save:v=>{stored=v}}});
 assert.equal((await get(full.handler,idQuery)).status,429);
 assert.equal(full.calls.length,1);
});
test("other place lookup errors do not fall back",async()=>{
 for(const [detail,status] of [[429,429],[403,502],[500,502]]){
  const f=idFixture({detail});
  assert.equal((await get(f.handler,idQuery)).status,status);
  assert.equal(f.calls.length,1);assert.deepEqual(f.usage(),{});
 }
});
test("a malformed place number is ignored and filtered results return no number",async()=>{
 const f=photoFixture({places:[{...foundPlace,id:PLACE_ID,location:{latitude:25.06,longitude:121.5645}}]});
 const r=await get(f.handler,photoQuery+"&placeId=../x");
 assert.equal(f.calls[0].url.pathname,"/v1/places:searchText");
 assert.equal(r.body.placeId,"");
});
test("photo and search requests have separate rate windows",async()=>{
 const f=photoFixture();
 for(let i=0;i<20;i++)assert.equal((await get(f.handler,photoQuery)).status,200);
 assert.equal((await get(f.handler,photoQuery)).status,429);
 for(let i=0;i<12;i++)assert.equal((await get(f.handler,"/api/places/search?provider=google&q=Taipei")).status,200);
 assert.equal((await get(f.handler,"/api/places/search?provider=google&q=Taipei")).status,429);
});
test("only three photo requests run at once",async()=>{
 const f=photoFixture();
 const results=await Promise.all([1,2,3,4].map(()=>get(f.handler,photoQuery)));
 assert.deepEqual(results.map(r=>r.status).sort(),[200,200,200,429]);
});

test("failures after the media request are marked as counted",async()=>{
 const failing=media=>photoFixture({fetchImpl:async u=>u.pathname.endsWith("/media")?media():{ok:true,json:async()=>({places:[foundPlace]})}});
 for(const [media,status] of [[()=>({ok:false,status:500}),502],[()=>({ok:false,status:429}),429],[()=>{throw Error("timeout")},502],[()=>({ok:true,json:async()=>({})}),502]]){
  const r=await get(failing(media).handler,photoQuery);
  assert.equal(r.status,status);assert.equal(r.body.counted,true);
 }
 const early=photoFixture({fetchImpl:async()=>{throw Error("timeout")}});
 assert.equal((await get(early.handler,photoQuery)).body.counted,undefined);
});
test("a fallback search after midnight counts on the new day",async()=>{
 let clock=new Date("2026-12-21T14:59:59Z");
 let stored={};
 const f=photoFixture({now:()=>clock,store:{load:()=>structuredClone(stored),save:v=>{stored=structuredClone(v)}},
  fetchImpl:async u=>{
   if(u.pathname.startsWith("/v1/places/ChIJ")){clock=new Date("2026-12-21T15:00:01Z");return {ok:false,status:404};}
   return {ok:true,json:async()=>({places:[]})};
  }});
 assert.equal((await get(f.handler,photoQuery+"&placeId=ChIJraeA2rarQjQRPBBjyR3RxKw")).status,200);
 assert.deepEqual(stored.google,{day:"2026-12-22",month:"2026-12",dayCount:1,monthCount:1});
});
