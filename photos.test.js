const test=require("node:test"),assert=require("node:assert/strict");
const {Buffer}=require("node:buffer");
const {GRACE,readTakenAt,photoDay,groupPhotos,fitSize,removalJob,nextStep,photoIds,photoOwner,photosOf,addedMessage,dayViews,dailyKey,parseDailyKey}=require("./photos");
const {createInitialState}=require("./seed");
const {syncStatePlaces,createVisitTrip,findVisitTrip}=require("./model");
const {validateState,repairState}=require("./backup");
const {syncPayload,readPayload}=require("./syncLogic");
const {mergeStates}=require("./mergeState");
const copy=x=>JSON.parse(JSON.stringify(x));
const trip=(photos,travelDate="2026-05-03")=>({basic:{travelDate},days:[{items:[]},{items:[]}],photos});
// 촬영 시각 하나만 든 최소 EXIF. 앞에 다른 바이트를 붙여 위치를 찾는지도 본다.
function exif(little,date){
 const b=Buffer.alloc(100),t=16;
 const u16=(v,o)=>little?b.writeUInt16LE(v,t+o):b.writeUInt16BE(v,t+o),u32=(v,o)=>little?b.writeUInt32LE(v,t+o):b.writeUInt32BE(v,t+o);
 b.write("Exif\0\0",10,"latin1");b.write(little?"II":"MM",t,"latin1");u16(42,2);u32(8,4);
 u16(1,8);u16(0x8769,10);u16(4,12);u32(1,14);u32(26,18);
 u16(1,26);u16(0x9003,28);u16(2,30);u32(20,32);u32(44,36);
 b.write(date+"\0",t+44,"latin1");
 return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);
}
test("capture time is read from both byte orders without a timezone shift",()=>{
 for(const little of [true,false])assert.equal(readTakenAt(exif(little,"2026:05:03 23:59:01")),"2026-05-03T23:59:01");
});
test("missing, blank or truncated capture times are ignored",()=>{
 assert.equal(readTakenAt(new ArrayBuffer(0)),"");
 assert.equal(readTakenAt(exif(true,"0000:00:00 00:00:00")),"");
 assert.equal(readTakenAt(exif(true,"2026:05:03 23:59:01").slice(0,50)),"");
});
test("photos follow the trip dates unless a day was chosen by hand",()=>{
 const p={id:"a",takenAt:"2026-05-04T01:00:00"};
 assert.equal(photoDay(trip([]),p),2);
 assert.equal(photoDay(trip([],"2026-05-04"),p),1);
 assert.equal(photoDay(trip([],""),p),0);
 assert.equal(photoDay(trip([],"2026-05-01"),p),0);
 assert.equal(photoDay(trip([]),{...p,day:1}),1);
 assert.equal(photoDay(trip([]),{...p,day:0}),0);
 assert.equal(photoDay(trip([]),{...p,day:9}),0);
});
test("groups run in day order with undated photos last",()=>{
 const g=groupPhotos(trip([{id:"u",addedAt:1},{id:"d2",takenAt:"2026-05-04T09:00:00"},{id:"late",takenAt:"2026-05-03T19:00:00"},{id:"early",takenAt:"2026-05-03T08:00:00"}]));
 assert.deepEqual(g.map(x=>[x.label,x.photos.map(p=>p.id)]),[["1일차 5.3 일",["early","late"]],["2일차 5.4 월",["d2"]],["날짜 미정",["u"]]]);
});
test("without a trip date the first shot is day 1, and out-of-range dates get their own group",()=>{
 const shots=[{id:"b",takenAt:"2026-05-04T09:00:00"},{id:"a",takenAt:"2026-05-03T09:00:00"},{id:"far",takenAt:"2026-05-09T09:00:00"},{id:"n"},{id:"by-hand",takenAt:"2026-05-09T09:00:00",day:0}];
 const shape=t=>groupPhotos(t).map(g=>[g.label,g.photos.map(p=>p.id)]);
 assert.deepEqual(shape(trip(shots,"")),[["1일차 5.3 일",["a"]],["2일차 5.4 월",["b"]],["5.9 토 (여행 기간 밖)",["far"]],["날짜 미정",["by-hand","n"]]]);
 assert.deepEqual(shape(trip(shots,"2026-05-04")).map(x=>x[0]),["1일차 5.4 월","5.3 일 (여행 기간 밖)","5.9 토 (여행 기간 밖)","날짜 미정"]);
});
test("a file date is used only inside a fixed trip period",()=>{
 const p={id:"a",savedAt:"2026-05-04T10:00:00"};
 assert.equal(photoDay(trip([p]),p),2);
 assert.equal(photoDay(trip([p],"2026-04-01"),p),0);
 assert.equal(photoDay(trip([p],""),p),0);
});
test("day views show every day, count by owner and filter the album",()=>{
 const t=trip([{id:"a",day:1,owner:"세현"},{id:"b",day:2,owner:"장금"},{id:"c",owner:"세현"}]);
 assert.deepEqual(dayViews(t).map(v=>[v.view,v.count]),[["all",3],[1,1],[2,1],[0,1]]);
 assert.deepEqual(dayViews(t,"장금").map(v=>[v.view,v.count]),[["all",1],[1,0],[2,1]]);
 assert.deepEqual(groupPhotos(t,undefined,2).flatMap(g=>g.photos.map(p=>p.id)),["b"]);
 assert.deepEqual(groupPhotos(t,"세현",0).flatMap(g=>g.photos.map(p=>p.id)),["c"]);
});
test("photos split by owner, and older photos without one stay in the full album",()=>{
 const t=trip([{id:"s",owner:"세현"},{id:"j",owner:"장금"},{id:"old"},{id:"odd",owner:"x"}]);
 const ids=owner=>groupPhotos(t,owner).flatMap(g=>g.photos.map(p=>p.id)).sort();
 assert.deepEqual(ids("세현"),["s"]);assert.deepEqual(ids("장금"),["j"]);
 assert.deepEqual(ids(),["j","odd","old","s"]);
 assert.equal(photosOf(t).length,4);assert.equal(photoOwner({owner:"x"}),"");
});
test("changing the owner on one device and the day on the other keeps both",()=>{
 const base=syncStatePlaces(createInitialState());base.destinations[0].photos=[{id:"a"}];
 const l=copy(base),r=copy(base);l.destinations[0].photos[0].owner="장금";r.destinations[0].photos[0].day=2;
 assert.deepEqual(mergeStates(base,l,r).state.destinations[0].photos,[{id:"a",day:2,owner:"장금"}]);
});
test("adding always reports where photos went and why any failed",()=>{
 const t=trip([]),s=(id,takenAt)=>({id,takenAt,owner:"세현"});
 assert.equal(addedMessage(t,[s("a","2026-05-03T01:00:00"),s("b")],[]),"세현 사진 2장을 담았어요. (1일차 5.3 일 1장, 날짜 미정 1장)");
 assert.match(addedMessage(t,[],["open"]),/^1장은 담지 못했어요. .*JPG/);
 assert.match(addedMessage(t,[s("a")],["?","store"]),/1장을 담았어요[^]*2장은 담지 못했어요/);
});
test("the added notice matches where the album really puts photos without a trip date",()=>{
 const added=[{id:"a",owner:"세현",takenAt:"2026-05-03T10:00:00"},{id:"b",owner:"세현",savedAt:"2026-05-03T12:00:00"}],t=trip([],"");
 assert.match(addedMessage(t,added,[]),/1일차 5\.3 일 1장, 날짜 미정 1장/);
 assert.deepEqual(groupPhotos({...t,photos:added}).map(g=>g.photos.length),[1,1]);
});
test("a photo deleted before upload is uploaded if a merge brings it back, else erased",()=>{
 const job=removalJob("a",{id:"a",op:"put",at:1},1000),at=used=>nextStep(job,{used,canUpload:true,settled:true,now:1000+GRACE});
 assert.equal(at(true),"upload");assert.equal(at(false),"erase");
 assert.equal(nextStep(job,{used:false,canUpload:true,settled:true,now:2000}),"wait");
 assert.equal(removalJob("a",undefined,1).op,"delete");
 assert.equal(removalJob("a",{op:"delete",at:0},1).op,"delete");
});
test("resizing keeps the ratio and never enlarges",()=>{
 assert.deepEqual(fitSize(4000,3000,1600),{width:1600,height:1200});
 assert.deepEqual(fitSize(300,200,1600),{width:300,height:200});
});
test("photos added on two devices are both kept through sync, and a delete carries over",()=>{
 const base=syncStatePlaces(createInitialState());base.destinations[0].photos=[{id:"old"}];
 const l=copy(base),r=copy(base);
 l.destinations[0].photos.push({id:"phone"});r.destinations[0].photos=[{id:"pc"}];
 l.destinations[1].photos=[{id:"l1"}];r.destinations[1].photos=[{id:"r1"}];
 const {state,clashes}=mergeStates(base,l,r);
 assert.equal(clashes,0);
 assert.deepEqual([...photoIds(readPayload(syncPayload(validateState(state))))].sort(),["l1","pc","phone","r1"]);
});
test("broken photo lists are repaired and good ones are untouched",()=>{
 const s=syncStatePlaces(createInitialState());
 s.destinations[0].photos=[{id:"a",takenAt:"2026-05-03T08:00:00"}];
 assert.equal(repairState(s),s);
 s.destinations[0].photos=[null,{},{id:"a"},{id:"a"}];s.destinations[1].photos="x";
 const fixed=repairState(s);
 assert.deepEqual(fixed.destinations[0].photos,[{id:"a"}]);assert.deepEqual(fixed.destinations[1].photos,[]);
});
test("files upload when allowed and are erased only after the grace period",()=>{
 const at=1000,now=at+GRACE,all={used:true,canUpload:true,settled:true,now};
 assert.equal(nextStep({op:"put",at},{...all,now:at}),"upload");
 assert.equal(nextStep({op:"put",at},{...all,canUpload:false}),"wait");
 assert.equal(nextStep({op:"delete",at},{...all,used:false,now:now-1}),"wait");
 assert.equal(nextStep({op:"delete",at},{...all,used:false,settled:false}),"wait");
 assert.equal(nextStep({op:"delete",at},{...all,used:false}),"erase");
 assert.equal(nextStep({op:"delete",at},all),"forget");
});
test("a footprint visit becomes a dated trip that can hold photos",()=>{
 const visit={id:"v1",date:"2026-05-03",endDate:"2026-05-05",spots:["죽녹원"],note:"좋았다"},t=createVisitTrip("전남:담양군",visit);
 assert.deepEqual([t.name,t.province,t.municipality,t.days.length,t.basic.travelDate,t.basic.status],["담양","전남","담양군",3,"2026-05-03","여행 완료"]);
 assert.equal(t.basic.memo,"다녀온 곳: 죽녹원\n좋았다");
 assert.equal(photoDay(t,{id:"a",takenAt:"2026-05-04T10:00:00"}),2);
 const state={...createInitialState(),visitedCities:["전남:담양군"],visitedCityMeta:{"전남:담양군":{visits:[visit]}}};
 const add=p=>({...copy(state),destinations:[{...createVisitTrip("전남:담양군",visit),photos:[{id:p}]},...copy(state).destinations]});
 const l=add("l"),r=add("r"),both=validateState(mergeStates(copy(state),l,r).state).destinations.filter(x=>x.id===t.id);
 assert.equal(both.length,1);assert.deepEqual(both[0].photos.map(p=>p.id).sort(),["l","r"]);
 assert.equal(findVisitTrip([t],"전남:담양군",visit),t);
 assert.equal(findVisitTrip([],"전남:담양군",visit),undefined);
 const own={id:"mine",name:"봄 여행",province:"전남",municipality:"담양군",basic:{travelDate:"2026-05-03"}};
 assert.equal(findVisitTrip([own],"전남:담양군",visit),own);
 assert.deepEqual([createVisitTrip("서울:서울",{id:"x",note:"m"})].map(x=>[x.name,x.days.length,x.basic.travelDate]),[["서울",1,""]]);
});

test("missing local photo bytes preserve the upload job and report an error",async()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const source=fs.readFileSync(require.resolve('./photoStore.web.js'),'utf8');
 for(const missing of ['full','thumb']){
  let finished=0;
  const context={readFile:async(id,kind)=>kind===missing?null:new ArrayBuffer(1),
   withDb:async()=>[{id:'photo',op:'put'}],nextStep:()=> 'upload',
   finishJob:async()=>{finished++},navigator:{onLine:true},Date,Set};
  vm.createContext(context);
  vm.runInContext(source.slice(source.indexOf('async function upload(id, restore)'),source.indexOf('async function erase('))+
   source.slice(source.indexOf('function uploadMessage(')).replace('export function runUploads','function runUploads'),context);
  const result=await context.runUploads(()=>({shared:true,canUpload:true,settled:true,ids:new Set(['photo'])}),()=>{});
  assert.equal(finished,0);assert.equal(result.pending,1);assert.match(result.error,/사진/);
 }
});

test("daily photos persist independently of trips and merge by calendar date", () => {
 const base=syncStatePlaces(createInitialState());
 const left=copy(base), right=copy(base);
 left.dailyPhotos={"2028-02-29":{id:"first",note:"picnic"}};
 right.dailyPhotos={"2028-02-28":{id:"second",note:"walk"}};
 const both=mergeStates(base,left,right).state;
 const restored=readPayload(syncPayload(repairState(both)),base.selectedId);
 assert.deepEqual(restored.dailyPhotos,{...left.dailyPhotos,...right.dailyPhotos});
 assert.deepEqual([...photoIds(restored)].sort(),["first","second"]);
 const edited=copy(restored), replaced=copy(restored);
 edited.dailyPhotos["2028-02-29"].note="edited";
 replaced.dailyPhotos["2028-02-29"]={id:"new",note:"picnic"};
 assert.deepEqual(mergeStates(restored,replaced,edited).state.dailyPhotos,replaced.dailyPhotos);
 delete edited.dailyPhotos["2028-02-29"];
 assert.deepEqual(mergeStates(restored,edited,restored).state.dailyPhotos,right.dailyPhotos);
 assert.deepEqual(repairState({...base,dailyPhotos:{"2027-02-29":{id:"bad"}}}).dailyPhotos,{});
});


test("daily photo keys parse only real dates and known owners", () => {
 assert.equal(dailyKey("2026-12-27",""),"2026-12-27");
 assert.equal(dailyKey("2026-12-27","세현"),"2026-12-27/세현");
 assert.deepEqual(parseDailyKey("2026-12-27"),{date:"2026-12-27",owner:""});
 assert.deepEqual(parseDailyKey("2026-12-27/장금"),{date:"2026-12-27",owner:"장금"});
 for(const bad of ["2027-02-29","2027-02-29/세현","2026-12-27/","2026-12-27/x","2026-12-27/세현/장금","x"])assert.equal(parseDailyKey(bad),null,bad);
});
test("per-person daily photos and legacy bare dates survive repair and sync", () => {
 const state=syncStatePlaces(createInitialState());
 const good={"2026-12-26":{id:"old",note:"o"},"2026-12-27/세현":{id:"s",note:"a"},"2026-12-27/장금":{id:"j",note:"b"}};
 state.dailyPhotos={...good,"2026-12-27/x":{id:"bad"},"2027-02-29/세현":{id:"bad2"}};
 const restored=readPayload(syncPayload(repairState(state)),state.selectedId);
 assert.deepEqual(restored.dailyPhotos,good);
 assert.deepEqual([...photoIds(restored)].sort(),["j","old","s"]);
});
test("each person's daily photo merges independently across devices", () => {
 const base=syncStatePlaces(createInitialState()),mine={id:"s",note:""},theirs={id:"j",note:""};
 const left={...copy(base),dailyPhotos:{"2026-12-27/세현":mine}},right={...copy(base),dailyPhotos:{"2026-12-27/장금":theirs}};
 const both=mergeStates(base,left,right);
 assert.equal(both.clashes,0);
 assert.deepEqual(both.state.dailyPhotos,{...left.dailyPhotos,...right.dailyPhotos});
 // 한 사람이 지우는 동안 다른 사람이 추가하면 추가한 것만 남는다.
 const removed={...copy(base),dailyPhotos:{}};
 const added={...copy(base),dailyPhotos:{...left.dailyPhotos,...right.dailyPhotos}};
 for(const [l,r] of [[removed,added],[added,removed]]){
  const result=mergeStates(left,l,r);
  assert.equal(result.clashes,0);
  assert.deepEqual(result.state.dailyPhotos,right.dailyPhotos);
 }
});

function exifGps(little, latRef, latDms, lngRef, lngDms) {
 const b = Buffer.alloc(180), t = 16;
 const u16 = (v, o) => little ? b.writeUInt16LE(v, t + o) : b.writeUInt16BE(v, t + o);
 const u32 = (v, o) => little ? b.writeUInt32LE(v, t + o) : b.writeUInt32BE(v, t + o);
 b.write("Exif\0\0", 10, "latin1");
 b.write(little ? "II" : "MM", t, "latin1");
 u16(42, 2); u32(8, 4);
 // IFD0: 1 entry -> GPSInfo (0x8825) at offset 26
 u16(1, 8); u16(0x8825, 10); u16(4, 12); u32(1, 14); u32(26, 18);
 // GPS IFD at 26: 4 entries (4*12 + 2 = 50 -> data starts at 80)
 u16(4, 26);
 // 0x0001 LatRef
 u16(0x0001, 28); u16(2, 30); u32(2, 32); b.write(latRef + "\0", t + 36, "latin1");
 // 0x0002 Lat at 80
 u16(0x0002, 40); u16(5, 42); u32(3, 44); u32(80, 48);
 // 0x0003 LngRef
 u16(0x0003, 52); u16(2, 54); u32(2, 56); b.write(lngRef + "\0", t + 60, "latin1");
 // 0x0004 Lng at 104
 u16(0x0004, 64); u16(5, 66); u32(3, 68); u32(104, 72);
 const writeDms = (off, dms) => dms.forEach(([n, d], i) => { u32(n, off + i * 8); u32(d, off + i * 8 + 4); });
 writeDms(80, latDms);
 writeDms(104, lngDms);
 return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}

test("readExifGps reads coordinates in both byte orders and ignores missing or invalid GPS", () => {
 const { readExifGps } = require("./photos");
 for (const little of [true, false]) {
  // 서울 성수동 (37.54458, 127.05605)
  const seoul = exifGps(little, "N", [[37, 1], [32, 1], [4049, 100]], "E", [[127, 1], [3, 1], [2178, 100]]);
  const pt = readExifGps(seoul);
  assert.ok(pt && Math.abs(pt[0] - 37.54458) < 0.001 && Math.abs(pt[1] - 127.05605) < 0.001);
 }
 // 남반구/서반구 (S, W)
 const sw = exifGps(true, "S", [[33, 1], [52, 1], [0, 1]], "W", [[70, 1], [39, 1], [0, 1]]);
 const swPt = readExifGps(sw);
 assert.ok(swPt && swPt[0] < -33 && swPt[1] < -70);
 assert.equal(readExifGps(new ArrayBuffer(0)), null);
 assert.equal(readExifGps(exif(true, "2026:05:03 10:00:00")), null);
});

test("formatReversePlace and tripPlaceForDate format concise Korean and overseas places", () => {
 const { formatReversePlace, tripPlaceForDate } = require("./photos");
 assert.equal(formatReversePlace({ address: { country_code: "kr", city: "서울특별시", borough: "성동구", suburb: "성수동1가" } }), "서울 성수동1가");
 assert.equal(formatReversePlace({ address: { country_code: "kr", province: "전라남도", county: "구례군", town: "구례읍" } }), "전남 구례읍");
 assert.equal(formatReversePlace({ address: { country_code: "jp", country: "일본", city: "도쿄", suburb: "시부야" } }), "일본 도쿄");
 assert.equal(formatReversePlace({ countryCode: "KR", principalSubdivision: "부산광역시", locality: "해운대구" }), "부산 해운대구");
 assert.equal(formatReversePlace(null), "");
 const trips = [{ name: "구례 봄여행", province: "전남", municipality: "구례군", basic: { travelDate: "2026-05-03" }, days: [{ items: [] }, { items: [] }] }];
 assert.equal(tripPlaceForDate(trips, "2026-05-03"), "전남 구례군");
 assert.equal(tripPlaceForDate(trips, "2026-05-04"), "전남 구례군");
 assert.equal(tripPlaceForDate(trips, "2026-05-05"), "");
});

test("together daily photos and places survive repair, sync, and concurrent merges", () => {
 const { TOGETHER_OWNER } = require("./photos");
 assert.equal(dailyKey("2026-12-28", TOGETHER_OWNER), "2026-12-28/함께");
 assert.deepEqual(parseDailyKey("2026-12-28/함께"), { date: "2026-12-28", owner: "함께" });
 const base = syncStatePlaces(createInitialState());
 const withPlace = {
  ...copy(base),
  dailyPhotos: {
   "2026-12-28/함께": { id: "tog1", note: "데이트", place: "서울 성수동" },
   "2026-12-27/세현": { id: "solo1", note: "출근", place: "  판교  " },
  },
 };
 const restored = readPayload(syncPayload(repairState(withPlace)), base.selectedId);
 assert.deepEqual(restored.dailyPhotos["2026-12-28/함께"], { id: "tog1", note: "데이트", place: "서울 성수동" });
 assert.deepEqual(restored.dailyPhotos["2026-12-27/세현"], { id: "solo1", note: "출근", place: "판교" });
 // 메모 수정과 장소 수정이 다른 기기에서 동시에 일어나면 둘 다 보존된다.
 const left = copy(restored), right = copy(restored);
 left.dailyPhotos["2026-12-28/함께"].note = "카페 갔다";
 right.dailyPhotos["2026-12-28/함께"].place = "성수동 어니언";
 const merged = mergeStates(restored, left, right);
 assert.equal(merged.clashes, 0);
 assert.deepEqual(merged.state.dailyPhotos["2026-12-28/함께"], { id: "tog1", note: "카페 갔다", place: "성수동 어니언" });
});

test("readExifGps scans multi-EXIF buffers and validates TIFF type, count, and hemisphere refs", () => {
 const { readExifGps } = require("./photos");
 // 첫 번째 Exif 블록에는 GPS가 없고 두 번째 Exif 블록에 GPS가 있는 멀티-EXIF 파일
 const first = Buffer.from(exif(true, "2026:05:03 10:00:00"));
 const second = Buffer.from(exifGps(true, "N", [[35, 1], [10, 1], [0, 1]], "E", [[129, 1], [4, 1], [0, 1]]));
 const combined = Buffer.concat([first, second]);
 const pt = readExifGps(combined.buffer.slice(combined.byteOffset, combined.byteOffset + combined.length));
 assert.ok(pt && Math.abs(pt[0] - 35.16667) < 0.001 && Math.abs(pt[1] - 129.06667) < 0.001);

 // 잘못된 LatRef(\0) 또는 RATIONAL count < 3, 분모 0은 거부한다.
 const badRef = exifGps(true, "\0", [[37, 1], [30, 1], [0, 1]], "E", [[127, 1], [0, 1], [0, 1]]);
 assert.equal(readExifGps(badRef), null);
 const badDen = exifGps(true, "N", [[37, 0], [30, 1], [0, 1]], "E", [[127, 1], [0, 1], [0, 1]]);
 assert.equal(readExifGps(badDen), null);
 const badCountBuf = Buffer.from(exifGps(true, "N", [[37, 1], [30, 1], [0, 1]], "E", [[127, 1], [0, 1], [0, 1]]));
 badCountBuf.writeUInt32LE(2, 16 + 44); // latEntry count = 2 (< 3)
 assert.equal(readExifGps(badCountBuf.buffer.slice(badCountBuf.byteOffset, badCountBuf.byteOffset + badCountBuf.length)), null);
});

test("formatReversePlace keeps districts and cities that share a prefix with their province or country", () => {
 const { formatReversePlace } = require("./photos");
 assert.equal(formatReversePlace({ countryCode: "KR", principalSubdivision: "부산광역시", locality: "부산진구" }), "부산 부산진구");
 assert.equal(formatReversePlace({ countryCode: "KR", principalSubdivision: "제주특별자치도", locality: "제주시" }), "제주 제주시");
 assert.equal(formatReversePlace({ address: { country_code: "kr", city: "서울특별시", borough: "중구", neighbourhood: "서울역" } }), "서울 서울역");
 assert.equal(formatReversePlace({ address: { country_code: "mx", country: "멕시코", city: "멕시코시티" } }), "멕시코 멕시코시티");
});

test("photoDateOf and planDailyBatch classify by EXIF/file date and detect existing or duplicate slots", () => {
 const { photoDateOf, planDailyBatch } = require("./photos");
 assert.deepEqual(photoDateOf({ takenAt: "2026-12-25T14:20:00", savedAt: "2026-12-28T10:00:00", fallbackDate: "2026-12-28", maxDate: "2026-12-28" }), { date: "2026-12-25", source: "exif" });
 assert.deepEqual(photoDateOf({ takenAt: "", savedAt: "2026-12-26T09:00:00", fallbackDate: "2026-12-28", maxDate: "2026-12-28" }), { date: "2026-12-26", source: "file" });
 assert.deepEqual(photoDateOf({ takenAt: "2099-01-01T00:00:00", fallbackDate: "2026-12-28", maxDate: "2026-12-28" }), { date: "2026-12-28", source: "exif" });

 const existing = { "2026-12-26/함께": { id: "old1", note: "" } };
 const planned = planDailyBatch([
  { uid: "1", date: "2026-12-25", owner: "함께", overwrite: false },
  { uid: "2", date: "2026-12-25", owner: "함께", overwrite: false }, // duplicate
  { uid: "3", date: "2026-12-26", owner: "함께", overwrite: false }, // existing -> skip
  { uid: "4", date: "2026-12-26", owner: "세현", overwrite: false }, // different owner -> ok
  { uid: "5", date: "2026-12-29", owner: "함께", overwrite: false }, // future > maxDate -> invalid
 ], existing, "2026-12-28");
 assert.deepEqual(planned.map(x => [x.uid, x.willUpload, x.duplicate, x.hasExisting, x.validDate]), [
  ["1", true, false, false, true],
  ["2", false, true, false, true],
  ["3", false, false, true, true],
  ["4", true, false, false, true],
  ["5", false, false, false, false],
 ]);
});

test("pickPhotos resolves empty on cancel, empty change after deselect, and filters 0-byte files", async () => {
 const vm = require("node:vm"), fs = require("node:fs");
 const source = fs.readFileSync(require.resolve("./photoStore.web.js"), "utf8");
 const slice = source.slice(source.indexOf("let stopPicking = null;"), source.indexOf("// 사진이 많아 브라우저가"))
   .replace("export const cancelPicking", "const cancelPicking")
   .replace("export function pickPhotos", "function pickPhotos");
 const makeEnv = () => {
  let lastInput;
  const listeners = { win: {}, doc: {} };
  const document = {
   visibilityState: "visible",
   createElement() {
    const el = {
     isConnected: false, files: [], value: "", style: {}, _ev: {},
     setAttribute() {},
     addEventListener(t, fn) { (this._ev[t] ??= []).push(fn); },
     removeEventListener(t, fn) { this._ev[t] = (this._ev[t] || []).filter(f => f !== fn); },
     emit(t) { (this._ev[t] || []).slice().forEach(fn => fn()); },
     click() {},
     remove() { this.isConnected = false; },
    };
    lastInput = el;
    return el;
   },
   body: { appendChild(el) { el.isConnected = true; } },
   addEventListener(t, fn) { (listeners.doc[t] ??= []).push(fn); },
   removeEventListener(t, fn) { listeners.doc[t] = (listeners.doc[t] || []).filter(f => f !== fn); },
  };
  const window = {
   addEventListener(t, fn) { (listeners.win[t] ??= []).push(fn); },
   removeEventListener(t, fn) { listeners.win[t] = (listeners.win[t] || []).filter(f => f !== fn); },
  };
  const ctx = { document, window, clearPicking() {}, markProgress() {}, setInterval, clearInterval, Date, Array };
  vm.createContext(ctx);
  vm.runInContext(slice, ctx);
  return { ctx, getInput: () => lastInput };
 };

 // 1) multiple=true에서도 cancel 이벤트 시 즉시 빈 배열로 종료
 {
  const { ctx, getInput } = makeEnv();
  const p = ctx.pickPhotos(() => {}, true);
  getInput().emit("cancel");
  assert.equal((await p).length, 0);
  assert.equal(getInput().isConnected, false);
 }
 // 2) 선택 해제 후 완료(체크)를 눌러 files=[]로 change가 와도 즉시 빈 배열로 종료
 {
  const { ctx, getInput } = makeEnv();
  const p = ctx.pickPhotos(() => {}, false);
  getInput().files = [];
  getInput().emit("change");
  assert.equal((await p).length, 0);
  assert.equal(getInput().isConnected, false);
 }
 // 3) 0바이트 빈 파일 스텁은 걸러내고 정상 파일만 반환
 {
  const { ctx, getInput } = makeEnv();
  const p = ctx.pickPhotos(() => {}, true);
  getInput().files = [{ name: "empty.jpg", size: 0 }, { name: "ok.jpg", size: 1024 }];
  getInput().emit("change");
  assert.deepEqual([...(await p)].map(f => f.name), ["ok.jpg"]);
 }
});

test("native and web photo stores export the same names", () => {
 const fs = require("node:fs");
 const names = file => [...fs.readFileSync(require.resolve(file), "utf8").matchAll(/^export (?:async )?(?:const|let|function)\s+(\w+)/gm)].map(m => m[1]).sort();
 const web = names("./photoStore.web.js");
 assert.ok(web.includes("addPhoto") && web.includes("createEditedPreview"));
 assert.deepEqual(names("./photoStore.js"), web);
});

test("planDailyBatch overwrites only the exact slot and photo that was agreed to", () => {
 const { planDailyBatch } = require("./photos");
 const existing = { "2026-12-26/함께": { id: "old1", note: "" }, "2026-12-27/함께": { id: "old2", note: "" } };
 const agreed = { uid: "1", date: "2026-12-26", owner: "함께", overwrite: true, overwriteTarget: { key: "2026-12-26/함께", id: "old1" } };
 const plan = (item, entries = existing) => {
  const [x] = planDailyBatch([item], entries, "2026-12-28");
  return [x.willUpload, x.overwrite, x.existingId];
 };
 assert.deepEqual(plan(agreed), [true, true, "old1"]);
 assert.deepEqual(plan({ ...agreed, overwriteTarget: null }), [true, true, "old1"]);
 assert.deepEqual(plan({ ...agreed, overwrite: false }), [false, false, "old1"]);
 // 동의한 뒤 날짜를 옮기거나 상대가 다른 사진으로 바꾸면 동의가 풀린다.
 assert.deepEqual(plan({ ...agreed, date: "2026-12-27" }), [false, false, "old2"]);
 assert.deepEqual(plan(agreed, { "2026-12-26/함께": { id: "partner", note: "" } }), [false, false, "partner"]);
});

test("a damaged Exif IFD still falls back to the file change time", () => {
 const build = (little, exifPointer, exifEntry) => {
  const b = Buffer.alloc(140), t = 16;
  const u16 = (v, o) => little ? b.writeUInt16LE(v, t + o) : b.writeUInt16BE(v, t + o);
  const u32 = (v, o) => little ? b.writeUInt32LE(v, t + o) : b.writeUInt32BE(v, t + o);
  b.write("Exif\0\0", 10, "latin1"); b.write(little ? "II" : "MM", t, "latin1"); u16(42, 2); u32(8, 4);
  u16(2, 8);
  u16(0x0132, 10); u16(2, 12); u32(20, 14); u32(70, 18);
  u16(0x8769, 22); u16(4, 24); u32(1, 26); u32(exifPointer, 30);
  if (exifEntry) { u16(1, 40); u16(0x9003, 42); u16(exifEntry.type, 44); u32(exifEntry.count, 46); u32(exifEntry.at, 50); }
  b.write("2026:05:04 10:11:12\0", t + 70, "latin1");
  b.write("2026:05:03 09:08:07\0", t + 95, "latin1");
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
 };
 const changed = "2026-05-04T10:11:12";
 for (const little of [true, false]) {
  assert.equal(readTakenAt(build(little, 40, { type: 2, count: 20, at: 95 })), "2026-05-03T09:08:07");
  assert.equal(readTakenAt(build(little, 0xfffffff0)), changed);
  assert.equal(readTakenAt(build(little, 40, { type: 2, count: 20, at: 0xfffffff0 })), changed);
  assert.equal(readTakenAt(build(little, 40, { type: 4, count: 20, at: 95 })), changed);
  assert.equal(readTakenAt(build(little, 40, { type: 2, count: 4, at: 95 })), changed);
 }
});

test("planDailyBatch allows picking the second candidate to overwrite an existing slot", () => {
 const { planDailyBatch } = require("./photos");
 const existing = { "2026-12-26/함께": { id: "old1", note: "" } };
 const target = { key: "2026-12-26/함께", id: "old1" };

 // 1) 둘 다 교체 미선택 시 둘 다 duplicate=false이므로 어느 쪽이든 교체 선택이 가능하다.
 const neither = planDailyBatch([
  { uid: "1", date: "2026-12-26", owner: "함께", overwrite: false },
  { uid: "2", date: "2026-12-26", owner: "함께", overwrite: false },
 ], existing, "2026-12-28");
 assert.deepEqual(neither.map(x => [x.uid, x.hasExisting, x.duplicate, x.willUpload]), [
  ["1", true, false, false],
  ["2", true, false, false],
 ]);

 // 2) 1번째를 건너뛰고 2번째로 덮어쓰기를 선택하면 2번째가 정상 업로드 대상이 된다.
 const pickSecond = planDailyBatch([
  { uid: "1", date: "2026-12-26", owner: "함께", overwrite: false },
  { uid: "2", date: "2026-12-26", owner: "함께", overwrite: true, overwriteTarget: target },
 ], existing, "2026-12-28");
 assert.deepEqual(pickSecond.map(x => [x.uid, x.overwrite, x.duplicate, x.willUpload]), [
  ["1", false, false, false],
  ["2", true, false, true],
 ]);

 // 3) 둘 다 교체 선택 시 1번째만 업로드 대상, 2번째는 중복 처리된다.
 const pickBoth = planDailyBatch([
  { uid: "1", date: "2026-12-26", owner: "함께", overwrite: true, overwriteTarget: target },
  { uid: "2", date: "2026-12-26", owner: "함께", overwrite: true, overwriteTarget: target },
 ], existing, "2026-12-28");
 assert.deepEqual(pickBoth.map(x => [x.uid, x.duplicate, x.willUpload]), [
  ["1", false, true],
  ["2", true, false],
 ]);
});

test("planDailyBatch distinguishes future dates from invalid formats and preserves note, place, and edit", () => {
 const { planDailyBatch } = require("./photos");
 const edit = { rotation: 90, aspect: "1:1", crop: { x: 0.1, y: 0.1, w: 0.8, h: 0.8 } };
 const planned = planDailyBatch([
  { uid: "ok", date: "2026-12-28", owner: "함께", note: "첫 줄\n둘째 줄", place: "서울 성수동", edit },
  { uid: "future", date: "2026-12-29", owner: "함께", note: "내일", place: "제주", edit: null },
  { uid: "badFmt", date: "2026-13-40", owner: "함께", note: "", place: "", edit: null },
  { uid: "text", date: "invalid", owner: "함께", note: "", place: "", edit: null },
 ], {}, "2026-12-28");
 assert.deepEqual(planned.map(x => [x.uid, x.validDate, x.isFuture, x.willUpload]), [
  ["ok", true, false, true],
  ["future", false, true, false],
  ["badFmt", false, false, false],
  ["text", false, false, false],
 ]);
 assert.equal(planned[0].note, "첫 줄\n둘째 줄");
 assert.equal(planned[0].place, "서울 성수동");
 assert.deepEqual(planned[0].edit, edit);

 // maxDate가 비어 있으면 미래 날짜로 판정하지 않는다.
 const noMax = planDailyBatch([{ uid: "open", date: "2099-01-01", owner: "함께" }], {}, "");
 assert.deepEqual([noMax[0].validDate, noMax[0].isFuture, noMax[0].willUpload], [true, false, true]);
});

test("repairState truncates daily photo notes to 100 chars while preserving multiline breaks", () => {
 const state = syncStatePlaces(createInitialState());
 const longNote = "가".repeat(120);
 const multiNote = "첫 줄 기록\n둘째 줄 기록\n셋째 줄 기록";
 const longPlace = "  " + "장".repeat(70) + "  ";
 state.dailyPhotos = {
  "2026-12-27/함께": { id: "long1", note: longNote, place: longPlace },
  "2026-12-28/세현": { id: "multi1", note: multiNote, place: "서울 성수동" },
 };
 const fixed = repairState(state);
 assert.equal(fixed.dailyPhotos["2026-12-27/함께"].note.length, 100);
 assert.equal(fixed.dailyPhotos["2026-12-27/함께"].note, "가".repeat(100));
 assert.equal(fixed.dailyPhotos["2026-12-27/함께"].place, "장".repeat(60));
 assert.equal(fixed.dailyPhotos["2026-12-28/세현"].note, multiNote);
});

test("shrink releases canvas dimensions when 2d context is unavailable", async () => {
 const vm = require("node:vm"), fs = require("node:fs");
 const source = fs.readFileSync(require.resolve("./photoStore.web.js"), "utf8");
 const slice = source.slice(source.indexOf("async function shrink("), source.indexOf("// 촬영 시각과 같은 형식의"));
 const canvases = [];
 const ctx = {
  fitSize,
  encodeJpeg() { return new ArrayBuffer(10); },
  document: {
   createElement() {
    const c = { width: 0, height: 0, getContext() { return null; } };
    canvases.push(c);
    return c;
   },
  },
  Math,
  Error,
 };
 vm.createContext(ctx);
 vm.runInContext(slice, ctx);
 await assert.rejects(() => ctx.shrink({}, 1000, 800, 800, 100000), /canvas unavailable/);
 assert.equal(canvases.length, 1);
 assert.deepEqual([canvases[0].width, canvases[0].height], [0, 0]);
});

test("repairState keeps a valid editOf and drops a broken one", () => {
 const state = syncStatePlaces(createInitialState());
 state.dailyPhotos = {
  "2026-12-27/함께": { id: "new1", note: "", editOf: "old1" },
  "2026-12-28/세현": { id: "same", note: "", editOf: "same" },
  "2026-12-28/장금": { id: "new2", note: "", editOf: "../bad" },
  "2026-12-29/함께": { id: "new3", note: "", editOf: 7 },
 };
 const fixed = repairState(state).dailyPhotos;
 assert.equal(fixed["2026-12-27/함께"].editOf, "old1");
 for (const key of ["2026-12-28/세현", "2026-12-28/장금", "2026-12-29/함께"]) assert.equal("editOf" in fixed[key], false);
});

test("resolvePhotoPlace reports whether the place came from GPS or the trip", async () => {
 const vm = require("node:vm"), fs = require("node:fs");
 const source = fs.readFileSync(require.resolve("./photoStore.web.js"), "utf8");
 const slice = source.slice(source.indexOf("export async function resolvePhotoPlace"), source.indexOf("export async function removePhotos"))
  .replace("export async function", "async function");
 let geocoded = "서울 성수동";
 const ctx = { reverseGeocode: async () => geocoded, tripPlaceForDate: (trips, date) => date === "2026-05-01" ? "부산" : "" };
 vm.createContext(ctx);
 vm.runInContext(slice, ctx);
 const found = async (gps, date) => { const x = await ctx.resolvePhotoPlace({ gps, date, trips: [] }); return [x.place, x.source]; };
 assert.deepEqual(await found([37, 127], "2026-05-01"), ["서울 성수동", "gps"]);
 geocoded = "";
 assert.deepEqual(await found([37, 127], "2026-05-01"), ["부산", "trip"]);
 assert.deepEqual(await found(null, "2026-05-02"), ["", ""]);
});

test("a failed photo edit releases its canvas", () => {
 const vm = require("node:vm"), fs = require("node:fs");
 const source = fs.readFileSync(require.resolve("./photoStore.web.js"), "utf8");
 const slice = source.slice(source.indexOf("function applyPhotoEditToCanvas("), source.indexOf("// 편집된 사진의 미리보기"));
 const { fitSize: fit } = require("./photos");
 const edit = require("./photoEdit");
 for (const pen of [null, { fillRect() { throw Error("draw failed"); } }]) {
  const canvas = { width: 0, height: 0, getContext: () => pen };
  const ctx = { ...edit, fitSize: fit, EDIT_EDGE: 3200, document: { createElement: () => canvas }, Math, Error };
  vm.createContext(ctx);
  vm.runInContext(slice, ctx);
  assert.throws(() => ctx.applyPhotoEditToCanvas({ naturalWidth: 100, naturalHeight: 80 }, { rotation: 90, aspect: "free", crop: { x: 0, y: 0, w: 1, h: 1 } }), /canvas unavailable|draw failed/);
  assert.deepEqual([canvas.width, canvas.height], [0, 0]);
 }
});

function uploadHarness({ files = {}, cloud = {}, job, ids = [], sharedIds = [], latestJob = job }) {
  const vm = require("node:vm"), source = require("node:fs").readFileSync(require.resolve("./photoStore.web.js"), "utf8");
  const log = { uploaded: {}, cloudErased: [], erased: 0, finished: 0, reads: 0 };
  const context = {
    readFile: async (id, kind) => files[kind] || null,
    withDb: async (mode, work) => {
      if (mode === "readonly") return [job];
      const request = { result: latestJob };
      work({ delete: () => { log.erased++; } }, { get: () => request });
      request.onsuccess();
      return latestJob;
    },
    nextStep, finishJob: async () => { log.finished++; }, navigator: { onLine: true }, Date, Set, Uint8Array,
    cloudDb: () => ({}), COLLECTIONS: { full: "full", thumb: "thumb" }, withTimeout: (s, work) => work(),
    doc: (db, name) => name, serverTimestamp: () => 0, Bytes: { fromUint8Array: x => x },
    getDocFromServer: async name => ({ exists: () => !!cloud[name], data: () => ({ data: { toUint8Array: () => cloud[name] } }) }),
    runTransaction: async (db, work) => { const removed = []; const done = await work({ delete: name => removed.push(name) }); log.cloudErased.push(...removed); return done; },
    writeBatch: () => ({ set: (name, value) => { log.uploaded[name] = [...value.data]; }, delete() {}, commit: async () => {} }),
    makeThumb: async () => new Uint8Array([7]).buffer,
  };
  vm.createContext(context);
  vm.runInContext((source.match(/const sameJob = .*/)[0] + "\n" + source.slice(source.indexOf("async function readCloudFile("), source.indexOf("async function erase(")) +
    source.slice(source.indexOf("async function erase("))).replace("export function runUploads", "function runUploads"), context);
  const run = () => context.runUploads(() => ({ shared: true, canUpload: true, settled: true, ids: new Set(ids),
    readSharedIds: async () => { log.reads++; return new Set(sharedIds); } }), () => {});
  return { log, run };
}
const bytes = (...x) => new Uint8Array(x).buffer;

test("a photo revived by an offline note edit is uploaded again from whatever file is left", async () => {
  const { mergeStates } = require("./mergeState");
  const { revivedPhotoIds } = require("./photos");
  const base = syncStatePlaces(createInitialState());
  base.dailyPhotos = { "2026-05-01/세현": { id: "p1", note: "old" } };
  const offline = copy(base), deleted = copy(base);
  offline.dailyPhotos["2026-05-01/세현"].note = "new";
  deleted.dailyPhotos = {};
  const merged = mergeStates(base, offline, deleted).state;
  assert.equal(merged.dailyPhotos["2026-05-01/세현"].note, "new");
  assert.deepEqual(revivedPhotoIds(base, deleted, merged), ["p1"]);
  // 지운 채로 끝났거나 새로 올린 사진은 대상이 아니다.
  assert.deepEqual(revivedPhotoIds(base, deleted, deleted), []);
  assert.deepEqual(revivedPhotoIds(deleted, deleted, base), []);

  const job = { id: "p1", op: "put", at: 1, restore: true };
  const cases = [
    [{ files: { full: bytes(1), thumb: bytes(2) } }, { full: [1], thumb: [2] }],
    [{ files: { full: bytes(1) } }, { full: [1], thumb: [7] }],
    [{ files: { thumb: bytes(2) } }, { full: [2], thumb: [2] }],
    [{ files: { thumb: bytes(2) }, cloud: { full: new Uint8Array([9]) } }, { full: [9], thumb: [2] }],
  ];
  for (const [input, expected] of cases) {
    const { log, run } = uploadHarness({ ...input, job, ids: ["p1"], sharedIds: ["p1"] });
    await run();
    assert.deepEqual(JSON.parse(JSON.stringify(log.uploaded)), expected);
    assert.equal(log.finished, 1);
  }
  // 되살아난 기록이 서버에 올라가기 전에는 파일을 올리지 않고 기다린다.
  const early = uploadHarness({ files: { full: bytes(1), thumb: bytes(2) }, job, ids: ["p1"] });
  await early.run();
  assert.deepEqual([early.log.uploaded, early.log.finished], [{}, 0]);
  // 복구를 기다리다 다시 지워도 복구 표시는 남는다.
  assert.deepEqual(removalJob("p1", job, 9), { ...job, at: 9 });
  const none = uploadHarness({ job, ids: ["p1"], sharedIds: ["p1"] });
  assert.match((await none.run()).error, /사진/);
  assert.equal(none.log.finished, 0);
});

test("an expired delete keeps the file while the shared record still uses the photo", async () => {
  const job = { id: "p1", op: "delete", at: 0 };
  const used = uploadHarness({ job, sharedIds: ["p1"] });
  await used.run();
  assert.deepEqual([used.log.cloudErased, used.log.erased, used.log.finished], [[], 0, 0]);
  const unused = uploadHarness({ job });
  await unused.run();
  assert.deepEqual([unused.log.cloudErased, unused.log.erased, unused.log.finished], [["full", "thumb"], 2, 1]);
  // 지우는 사이 다른 탭이 복구를 예약했으면 기기의 원본은 남긴다.
  const revived = uploadHarness({ job, latestJob: { id: "p1", op: "put", at: 5, restore: true } });
  await revived.run();
  assert.deepEqual([revived.log.erased, revived.log.finished], [0, 0]);
});

test("groupDaily lists both photos of a shared slot and ignores malformed keys", () => {
  const { groupDaily, extraDailyKey } = require("./photos");
  const day = "2026-05-01", slot = day + "/세현", e = id => ({ id, note: "" });
  const slots = groupDaily({ [slot + "/y1"]: e("y1"), [slot]: e("x1"), [day]: e("u1"), [slot + "/../bad"]: e("z"), [day + "/누구/a"]: e("w") });
  assert.deepEqual([...slots].map(([k, list]) => [k, list.map(p => p.entry.id)]), [[day, ["u1"]], [slot, ["x1", "y1"]]]);
  assert.equal(extraDailyKey(slot + "/y1", "z1"), slot + "/z1");
  assert.deepEqual(parseDailyKey(extraDailyKey(day, "z1")), { date: day, owner: "", extra: "z1" });
});

test("planDailyBatch treats a slot holding only its second photo as occupied", () => {
  const { planDailyBatch } = require("./photos");
  const slot = "2026-05-01/세현", entries = { [slot + "/y1"]: { id: "y1", note: "" } };
  const item = { uid: "a", date: "2026-05-01", owner: "세현" };
  const [asked] = planDailyBatch([item], entries, "2026-12-28");
  assert.deepEqual([asked.key, asked.slot, asked.existingId, asked.willUpload], [slot + "/y1", slot, "y1", false]);
  const agreed = { ...item, overwrite: true, overwriteTarget: { key: asked.key, id: asked.existingId } };
  const [first, second] = planDailyBatch([agreed, { ...agreed, uid: "b" }], entries, "2026-12-28");
  assert.equal(first.willUpload, true);
  assert.equal(second.duplicate, true);
});

const said=(id,at=1,text="댓글 "+id,by="세현")=>({id,by,text,at});
const commented=()=>({...syncStatePlaces(createInitialState()),dailyPhotos:{"2026-12-27/세현":{id:"p2",note:"",editOf:"p1"}}});

test("comments attach to the logical photo, respect the cap, and go away with the photo",()=>{
 const {addComment,removeComment,pruneComments,MAX_COMMENTS}=require("./photos");
 const state=commented(),one=addComment(state,"p1",said("c1",1,"  좋다  "));
 assert.deepEqual(one.photoComments,{p1:[said("c1",1,"좋다")]});
 for(const [photo,comment] of [["p2",said("c2")],["p1",said("c2",1,"   ")],["p1",said("c2",1,"x","함께")],["p1",said("c1")]])assert.equal(addComment(one,photo,comment),one);
 assert.equal(addComment(one,"p1",said("c2",2,"가".repeat(300))).photoComments.p1[1].text.length,200);
 let full=state;
 for(let i=0;i<MAX_COMMENTS;i++)full=addComment(full,"p1",said("n"+i,i));
 assert.equal(full.photoComments.p1.length,100);
 // 상한은 화면에서 막는다. 다른 탭의 삭제가 보류된 사이 새로 단 댓글을 조용히 버리지 않는다.
 assert.equal(addComment(full,"p1",said("over")).photoComments.p1.length,MAX_COMMENTS+1);
 assert.equal(removeComment(one,"p1","none"),one);
 assert.equal("photoComments" in removeComment(one,"p1","c1"),false);
 assert.equal(pruneComments(one),one);
 assert.equal(pruneComments(state),state);
 assert.equal("photoComments" in pruneComments({...one,dailyPhotos:{}}),false);
});

test("repairState keeps only valid comments without pruning orphans",()=>{
 const state=commented(),good={...state,photoComments:{p1:[said("c1")],gone:[said("c2")]}};
 assert.equal(repairState(good),good);
 const bad={...state,photoComments:{p1:[said("c1"),said("c1",2),said("c/2"),said("c3",1," "),said("c4",1,"x","누구"),{...said("c5"),at:"1"},null],"a/b":[said("c6")],p3:[],p4:"x"}};
 assert.deepEqual(repairState(bad).photoComments,{p1:[said("c1")]});
 for(const photoComments of [{},[],"x",null])assert.equal("photoComments" in repairState({...state,photoComments}),false);
});

test("comments are written as v12 so that older apps refuse them",()=>{
 const state=commented(),withOne={...state,photoComments:{p1:[said("c1")]}};
 assert.equal(JSON.parse(syncPayload(state)).version,10);
 assert.equal(JSON.parse(syncPayload({...state,photoComments:{}})).version,10);
 const payload=syncPayload(withOne);
 assert.equal(JSON.parse(payload).version,12);
 assert.deepEqual(readPayload(payload,state.selectedId).photoComments,withOne.photoComments);
 // 옛 버전으로 맞춰 비교할 때도 댓글을 단 것은 이 기기의 변경이다.
 for(const version of [9,10,11])assert.deepEqual(JSON.parse(syncPayload(withOne,version)).photoComments,withOne.photoComments);
});

test("a saved photo carries the original taken time, whatever day it is downloaded", () => {
  const { withTakenAt, readTakenAt, readExifGps } = require("./photos");
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xd9]).buffer;
  const out = withTakenAt(jpeg, "2026-05-01T18:30:05"), bytes = new Uint8Array(out);
  assert.equal(readTakenAt(out), "2026-05-01T18:30:05");
  assert.equal(readExifGps(out), null);
  // 길이가 맞아야 다음 구간(원래 사진)이 이어진다.
  const next = 4 + bytes[4] * 256 + bytes[5];
  assert.deepEqual([...bytes.slice(next)], [...new Uint8Array(jpeg).slice(2)]);
  assert.equal(withTakenAt(out, "2020-01-01T00:00:00"), out);
  for (const bad of ["", undefined, "2026-13-01T00:00:00", "어제"]) assert.equal(withTakenAt(jpeg, bad), jpeg);
});

test("a saved photo carries its place too, including photos uploaded with only a time", () => {
  const { withTakenAt, readTakenAt, readExifGps } = require("./photos");
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xd9]).buffer;
  const rest = out => { const b = new Uint8Array(out); return [...b.slice(4 + b[4] * 256 + b[5])]; };
  const body = [...new Uint8Array(jpeg).slice(2)], taken = "2026-05-01T18:30:05";
  const stored = withTakenAt(jpeg, taken);
  // 올려 둔 파일의 시각을 지키고 위치만 더한다.
  for (const gps of [[35.2025, 127.4631], [-33.8568, 151.2153], [40.6892, -74.0445], [37, 127], [0, 109.3333]]) {
    const out = withTakenAt(stored, "2020-01-01T00:00:00", gps);
    assert.equal(readTakenAt(out), taken);
    assert.deepEqual(readExifGps(out), gps);
    assert.deepEqual(rest(out), body);
  }
  // 시각을 모르는 사진은 위치만 넣는다.
  const placeOnly = withTakenAt(jpeg, "", [35.2025, 127.4631]);
  assert.equal(readTakenAt(placeOnly), "");
  assert.deepEqual(readExifGps(placeOnly), [35.2025, 127.4631]);
  assert.deepEqual(rest(placeOnly), body);
  // 잘못된 위치는 무시하고, 위치까지 든 파일이나 다른 EXIF는 건드리지 않는다.
  for (const bad of [null, undefined, [0, 0], [91, 0], [NaN, 1], [1]]) assert.equal(withTakenAt(stored, taken, bad), stored);
  assert.equal(withTakenAt(placeOnly, taken, [1, 1]), placeOnly);
});

test("replies stay under their comment, even when it is deleted or merged", () => {
  const { replyId, groupComments, addComment, removeComment } = require("./photos");
  const { makeId } = require("./seed"), { mergeStates } = require("./mergeState");
  const say = (id, at, by = "세현") => ({ id, by, text: "t" + at, at });
  const ids = list => groupComments(list).map(t => [t.root?.id || null, t.replies.map(x => x.id)]);
  assert.match(makeId(), /^[a-z0-9]+$/);
  const r1 = replyId("a", "x"), r2 = replyId(r1, "y");
  assert.deepEqual([r1, r2], ["aRx", "aRy"]);
  // 나중에 단 답글도 원댓글 아래에 모인다.
  assert.deepEqual(ids([say("a", 1), say("b", 2), say(r2, 4), say(r1, 3)]), [["a", [r1, r2]], ["b", []]]);
  const base = addComment({ ...require("./seed").createInitialState(), dailyPhotos: { "2026-05-01/세현": { id: "p1", note: "" } } }, "p1", say("a", 1));
  // 한 명이 원댓글을 지우는 동안 다른 한 명이 답글을 달아도 답글은 남는다.
  const { state } = mergeStates(base, removeComment(base, "p1", "a"), addComment(base, "p1", say(r1, 2, "장금")));
  assert.deepEqual(ids(state.photoComments.p1), [[null, [r1]]]);
  // 답글을 모르는 앱과 저장본도 번호를 그대로 지킨다.
  assert.deepEqual(require("./backup").repairState(state).photoComments, state.photoComments);
});

test("an old daily photo is saved with its upload time, or noon when uploaded on another day", () => {
  const { dailyTakenAt } = require("./photos");
  const id = new Date(2026, 4, 1, 18, 30, 5).getTime().toString(36) + "abc123";
  assert.equal(dailyTakenAt("2026-05-01", { id }), "2026-05-01T18:30:05");
  assert.equal(dailyTakenAt("2026-04-20", { id }), "2026-04-20T12:00:00");
  // 나중에 편집했어도 처음 올린 시각을 쓴다.
  assert.equal(dailyTakenAt("2026-05-01", { id: "zzzzzzzz1", editOf: id }), "2026-05-01T18:30:05");
  assert.equal(dailyTakenAt("2026-05-01", { id: "p" }), "2026-05-01T12:00:00");
});

test("앨범 미리보기는 최신 두 글을 골라 숨긴 원댓글과 삭제된 원댓글을 구분한다", () => {
  const { previewThreads } = require("./photos");
  const root = { id: "a", at: 1, by: "세현" };
  const other = { id: "b", at: 2, by: "장금" };
  const reply = { id: "aRc", at: 3, by: "장금" };
  const list = [reply, root, other];
  const preview = previewThreads(list);
  assert.equal(preview.length, 2);
  assert.equal(preview[0].root, other);
  assert.equal(preview[1].hiddenBy, "세현");
  assert.deepEqual(preview[1].replies, [reply]);
  assert.equal(previewThreads([other, reply])[1].hiddenBy, undefined);
  assert.equal(previewThreads([root, reply])[0].root, root);
  assert.deepEqual(previewThreads([]), []);
  assert.deepEqual(list, [reply, root, other]);
});

const { importTripPhotos } = require("./photos");
test("여행 사진 18장 중 첫 장은 즉시, 다음은 세 장씩 순서대로 반영", async () => {
  const files = Array.from({ length: 18 }, (_, i) => ({ id: i }));
  const batches = [];
  const result = await importTripPhotos(files, {
    active: () => true, processFile: async file => file, progress() {}, commit: group => batches.push(group),
  });
  assert.deepEqual(batches.map(b => b.length), [1,3,3,3,3,3,2]);
  assert.deepEqual(batches.flat(), files);
  assert.deepEqual(result.added, files);
});
test("일부 실패와 용량 초과 후에는 실패 및 미처리 사진만 재시도", async () => {
  const saved = [];
  const result = await importTripPhotos([1,2,3,4,5], {
    active: () => true, progress() {}, commit: batch => saved.push(...batch),
    processFile: async file => {
      if (file === 2) throw { step: "open" };
      if (file === 4) throw { name: "QuotaExceededError" };
      return file;
    },
  });
  assert.deepEqual(saved, [1,3]);
  assert.deepEqual(result.failed, [2,4,5]);
  assert.deepEqual(result.failures, ["open","full","full"]);
});
test("화면을 떠나면 준비한 사진만 반영하고 사라진 여행은 건드리지 않는다", async () => {
  let flush, alive = true;
  const batches = [];
  await importTripPhotos([1,2,3,4,5], {
    active: () => alive, progress() {}, commit: group => batches.push(group),
    listen: fn => { flush = fn; return () => { flush = null; }; },
    processFile: async file => {
      if (file === 3) flush();
      if (file === 4) alive = false;
      return file;
    },
  });
  assert.equal(flush, null);
  assert.deepEqual(batches, [[1],[2]]);
});

test("카드 전용 파일만 사진 번호에 넣고 사진첩을 가리키는 값은 넣지 않는다", () => {
  const state = { destinations: [{ photos: [{ id: "a" }], candidates: {
    places: [{ id: "1", cover: "file:own" }, { id: "2", cover: "album:deleted" }, { id: "3", cover: "file:../x" }, { id: "4" }],
    cafes: [{ id: "5", cover: "file:cafe" }],
  } }] };
  assert.deepEqual([...photoIds(state)].sort(), ["a", "cafe", "own"]);
});
