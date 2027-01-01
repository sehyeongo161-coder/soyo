const test = require("node:test"),
  assert = require("node:assert/strict");
const { dated, offset, create, total, merge, reorderDay } = require("./model");
const { routeFor } = require("./route");
const { createInitialState } = require("./seed");
test("tickets use the first active flight, not stale transfers or the return leg", () => {
  const {ticketRoute} = require("./model");
  const items = ["집","청주국제공항","히로시마공항","청주국제공항"].map((place,id)=>({place,id}));
  const transfers = [[2,3],[0,2],[1,2]].map(([fromId,toId])=>({fromId,toId,mode:"항공"}));
  const trip = {province:"일본",municipality:"히로시마",basic:{departure:"전주"},days:[{items,transfers}]};
  assert.deepEqual(ticketRoute(trip),{from:"청주",to:"히로시마"});
  assert.deepEqual(ticketRoute({...trip,days:[{items}]}),{from:"전주",to:"히로시마"});
  assert.deepEqual(ticketRoute({...trip,province:"전남",municipality:"구례군"}),{from:"전주",to:"구례"});
});
test("ferry tickets use paired ports and otherwise keep the trip departure", () => {
  const {ticketRoute} = require("./model");
  const ferry = (...places)=>ticketRoute({province:"제주",basic:{departure:"전주"},days:[{items:places.map((place,id)=>({place,id}))}]});
  assert.deepEqual(ferry("목포항 연안여객선터미널","제주항"),{from:"목포",to:"제주"});
  assert.deepEqual(ferry("포항항","도동항"),{from:"포항",to:"도동"});
  assert.deepEqual(ferry("청주국제공항","제주공항"),{from:"전주",to:"제주"});
});
test("expense places fill empty titles and preserve custom details when changed or cleared", () => {
  const { expenseWithPlace } = require("./model");
  const values = {title:"", amount:"500", inputCurrency:"JPY", category:"식비", memo:"야식"};
  const first = expenseWithPlace(values, "로손");
  assert.equal(first.title, "로손");
  assert.equal(expenseWithPlace(first, "세븐일레븐").title, "세븐일레븐");
  const custom = {...first, title:"주먹밥"};
  assert.deepEqual(expenseWithPlace(custom, "CU"), {...custom, expensePlace:"CU"});
  assert.deepEqual(expenseWithPlace(custom, ""), {...custom, expensePlace:""});
});
test("home and lodging stay distinct without reclassifying legacy travel records", () => {
  const { savedPlaces, candidateFields, saveCandidate } = require("./model");
  const trip = { candidates: {} };
  for (const [place, type] of [["집 출발","집"],["호텔","숙소"],["기존 출발","이동"]])
    trip.candidates = saveCandidate(trip, { place, type });
  assert.deepEqual(savedPlaces(trip).map(p => candidateFields(p).type), ["집","숙소","이동"]);
});
test("transfer labels show hours and minutes for single values and ranges", () => {
  const { formatTransferMinutes } = require("./model");
  for (const [value, expected] of [
    [59, "59분"], [60, "1시간"], [70, "1시간 10분"], ["80", "1시간 20분"],
    [1440, "24시간"], ["10~20", "10~20분"], ["55~70", "55분~1시간 10분"],
    ["80-120", "1시간 20분~2시간"],
  ]) assert.equal(formatTransferMinutes(value), expected);
});
test("Japan lists all prefectures, searches by area, and accepts both Kitakyushu spellings", () => {
  const { destinations, cities, popular } = require("./japan");
  const { filterMunicipalities, resolveTripMunicipality } = require("./model");
  const find = q => filterMunicipalities("일본", "overseas", q);
  assert.equal(new Set(destinations.map(d => d.prefecture)).size, 47);
  assert.equal(new Set(cities).size, cities.length);
  for (const city of popular) assert.ok(find(city).includes(city));
  assert.deepEqual(find("기타큐슈"), ["기타규슈"]);
  assert.ok(find("아이치현").includes("나고야"));
  assert.ok(find("규슈 후쿠오카현").includes("기타규슈"));
  assert.equal(resolveTripMunicipality({province:"일본", name:"기타큐슈"}), "기타규슈");
  assert.equal(resolveTripMunicipality({province:"일본", name:"도쿄 오사카"}), "");
});
test("Japan destination survives a custom title and drives flight and place search", () => {
  const { changeTripMunicipality, changeTripRegion, roadScene, placeSearchPath, tripCurrency } = require("./model");
  const base = {province:"일본",scope:"overseas",name:""};
  const auto = {...base,...changeTripMunicipality(base, "마에바시")};
  assert.equal(auto.name, "마에바시");
  assert.equal(changeTripMunicipality(auto,"오사카").name,"오사카");
  const next = {...base,...changeTripMunicipality({...base, name:"둘이서"}, "히로시마")};
  assert.equal(next.name, "둘이서");
  assert.deepEqual(roadScene(next), {kind:"flight", sign:"히로시마"});
  assert.equal(tripCurrency(next).code, "JPY");
  const params = new URL(placeSearchPath(next, "카페"),"https://example.org").searchParams;
  assert.equal(params.get("region"),"JP");
  assert.equal(params.get("area"), "히로시마 일본");
  assert.equal(changeTripRegion(next,"대만").municipality, "");
});
test("calendar", () => {
  assert.equal(dated("2027-02-29"), false);
  assert.equal(offset("2028-03-01", new Date(2028, 1, 28, 23)), 2);
  assert.equal(offset(""), null);
});
test("separate days and ledger", () => {
  const t = create("부산", "부산", 14);
  t.days[0].items.push({});
  assert.equal(t.days[1].items.length, 0);
  t.ledger.day1.push({ amount: 2000 });
  t.ledger.day14.push({ amount: 1300 });
  assert.equal(total(t), 3300);
});
test("copy once and retain local edits", () => {
  const t = createInitialState(),
    old = createInitialState();
  assert.equal(t.destinations.length, 7);
  assert.equal(t.destinations[0].days[0].items[1].place, "사성암");
  const next = merge(t, old);
  assert.equal(next.destinations.length, 14);
  next.destinations[0].notes = "내 기록";
  const again = merge(next, old);
  assert.equal(again.destinations.length, 14);
  assert.equal(again.destinations[0].notes, "내 기록");
  assert.throws(() => merge(next, {}));
});

test("manual order persists with original times and updates map numbering and path", () => {
  const trip = createInitialState().destinations[0];
  const original = trip.days[0];
  const firstPin = original.items[1];
  const otherDay = trip.days[1];
  const changed = reorderDay(original, firstPin.id, 4);
  assert.equal(changed.items[4], firstPin);
  assert.equal(changed.items[4].time, firstPin.time);
  assert.equal(original.items[1], firstPin);
  assert.deepEqual(original.items.map(x=>x.id), trip.days[0].items.map(x=>x.id));
  const saved = JSON.parse(JSON.stringify({ ...trip, days: [changed, otherDay] }));
  assert.deepEqual(saved.days[0].items.map(x=>x.id), changed.items.map(x=>x.id));
  assert.deepEqual(routeFor(saved,0).map(x=>x.n), [3,4,5]);
  assert.deepEqual(routeFor(saved,0).map(x=>x.p), [routeFor(trip,0)[1].p,routeFor(trip,0)[2].p,routeFor(trip,0)[0].p]);
  assert.deepEqual(saved.days[1], otherDay);
});

test("reordering retains endpoint-specific transfer settings without retargeting them", () => {
  const items = ['a','b','c','d'].map(id=>({id,time:'09:00',memo:id}));
  const ab={fromId:'a',toId:'b',mode:'도보',minutes:10},cd={fromId:'c',toId:'d',mode:'자동차',minutes:20};
  const day={items,transfers:[ab,cd],notes:'keep'};
  const moved=reorderDay(day,'a',1);
  assert.deepEqual(moved.items.map(x=>x.id),['b','a','c','d']);
  assert.deepEqual(moved.transfers,[ab,cd]);
  assert.equal(moved.transfers.find(leg=>leg.fromId===moved.items[0].id&&leg.toId===moved.items[1].id),undefined);
  assert.deepEqual(reorderDay(moved,'a',0).transfers,[ab,cd]);
  assert.equal(moved.notes,'keep');
  assert.equal(day.transfers.length,2);
  assert.equal(reorderDay(day,'missing',1),day);
  assert.equal(reorderDay(day,'a',NaN),day);
  assert.equal(reorderDay(day,'a',-1),day);
  assert.deepEqual(reorderDay(day,'a',99).items.map(x=>x.id),['b','c','d','a']);
});


test("province and municipality choices cover all nine provinces", () => {
  const { municipalityOptions } = require("./model");
  for (const [province, count] of Object.entries({ 경기: 31, 강원: 18, 충북: 11, 충남: 15, 전북: 14, 전남: 22, 경북: 22, 경남: 18, 제주: 2 })) {
    const choices = municipalityOptions(province);
    assert.equal(choices.length, count, province);
    assert.equal(new Set(choices).size, count, province);
  }
  assert.deepEqual(municipalityOptions("경기", "overseas"), []);
  assert.deepEqual(municipalityOptions("기타"), []);
});

test("municipality selection fills the name, resets on region change, and preserves custom names", () => {
  const { changeTripRegion, changeTripMunicipality, resolveTripMunicipality } = require("./model");
  let form = { province: "경기", scope: "domestic", municipality: "", name: "" };
  form = { ...form, ...changeTripMunicipality(form, "수원시") };
  assert.equal(form.name, "수원");
  assert.equal(resolveTripMunicipality(form), "수원시");
  form = { ...form, ...changeTripMunicipality(form, "성남시") };
  assert.equal(form.name, "성남");
  form = { ...form, ...changeTripRegion(form, "전북") };
  assert.equal(form.municipality, "");
  assert.equal(form.name, "");
  form = { ...form, ...changeTripMunicipality(form, "전주시"), name: "가족 여행" };
  form = { ...form, ...changeTripMunicipality(form, "군산시") };
  assert.equal(form.name, "가족 여행");
  assert.equal(resolveTripMunicipality(form), "군산시");
  const domestic = { ...form };
  form = { ...form, ...changeTripRegion(form, "일본", "overseas") };
  assert.equal(form.municipality, "");
  assert.equal(resolveTripMunicipality(form), "");
  assert.equal(resolveTripMunicipality({ name: "구례", province: "전남" }), "구례군");
  const { create } = require("./model");
  const trip = create(domestic.name, domestic.province, 2, resolveTripMunicipality(domestic));
  assert.equal(trip.name, "가족 여행");
  assert.equal(trip.municipality, "군산시");
  assert.equal(trip.days.length, 2);
});


test("municipality search is local, whitespace tolerant and restricted to the selected province", () => {
  const { filterMunicipalities, municipalityOptions } = require("./model");
  assert.deepEqual(filterMunicipalities("경기", "domestic", ""), municipalityOptions("경기"));
  assert.deepEqual(filterMunicipalities("경기", "domestic", "수원"), ["수원시"]);
  assert.deepEqual(filterMunicipalities("경기", "domestic", "수원 시"), ["수원시"]);
  assert.deepEqual(filterMunicipalities("경기", "domestic", "경기 수원"), ["수원시"]);
  assert.deepEqual(filterMunicipalities("전남", "domestic", "수원"), []);
  assert.deepEqual(filterMunicipalities("전남", "domestic", "여수"), ["여수시"]);
  assert.deepEqual(filterMunicipalities("대만", "overseas", "타이베이"), []);
});

const { savedPlaces, candidateFields, saveCandidate, removeCandidate, savedPlaceDays, appendItineraryItem } = require("./model");
test("일정 여러 개 삭제는 해당 일차에만 적용하고 저장 장소와 다른 기록을 유지한다", () => {
  const { removeSelectedItems, syncScheduledPlaces } = require("./model");
  const trip = syncScheduledPlaces({ ...create("구례", "구례", 2), candidates: {}, days: [
    { memo: "유지", items: ["a", "b", "c", "d"].map(id => ({ id, place: id })) },
    { items: [{ id: "other", place: "다음 날" }] },
  ] });
  const result = syncScheduledPlaces({ ...trip, ...removeSelectedItems(trip, 0, ["a", "c", "other", "gone"]) });
  assert.deepEqual(result.days[0].items.map(x => x.id), ["b", "d"]);
  assert.equal(result.days[0].memo, "유지");
  assert.equal(result.days[1], trip.days[1]);
  assert.deepEqual(savedPlaces(result), savedPlaces(trip));
  assert.equal(trip.days[0].items.length, 4);
});
test("장소 여러 곳 삭제는 분류별 키를 구분하고 새로 일정에 연결된 장소를 보호한다", () => {
  const { removeSelectedPlaces } = require("./model");
  const trip = { days: [{ items: [] }, { items: [{ savedPlaceKey: "places:b" }] }],
    candidates: { places: [{ id: "a" }, { id: "b" }], cafes: [{ id: "a" }, { id: "c" }], note: "유지" } };
  const { candidates } = removeSelectedPlaces(trip, ["places:a", "places:b", "cafes:c", "places:gone"]);
  assert.deepEqual(candidates, { places: [{ id: "b" }], cafes: [{ id: "a" }], note: "유지" });
  assert.equal(trip.candidates.places.length, 2);
});
test("save a place without selecting a day, persist it, then add to a chosen day", () => {
  const trip = create("도쿄", "일본", 3);
  const first = { place: "도쿄 타워", type: "관광", memo: "야경", address: "Tokyo", position: [35.6586,139.7454], source: "google", sourceLink: "https://maps.google.com/", manualPlace: false };
  const updated = {...trip, candidates: saveCandidate(trip, first)};
  assert.equal(trip.candidates.places.length, 0);
  assert.deepEqual(updated.days, trip.days);
  const restored = JSON.parse(JSON.stringify(updated));
  const saved = savedPlaces(restored)[0];
  assert.equal(saved.name, first.place);
  assert.equal(saved.memo, first.memo);
  assert.deepEqual(savedPlaceDays(restored, saved), []);
  const fields = candidateFields(saved);
  assert.deepEqual(fields.position, first.position);
  assert.equal(fields.sourceLink, first.sourceLink);
  assert.equal(fields.address, first.address);
  assert.equal(fields.type, first.type);
  assert.equal(fields.source, first.source);
  assert.equal(fields.memo, first.memo);
  const scheduled = {...restored, days: appendItineraryItem(restored.days, 2, {...fields, id:"schedule", time:"19:30"})};
  assert.deepEqual(savedPlaceDays(scheduled, saved), [3]);
  assert.equal(scheduled.days[0], restored.days[0]);
  assert.equal(scheduled.days[1], restored.days[1]);
  assert.equal(scheduled.days[2].items[0].place, first.place);
  assert.deepEqual(routeFor(scheduled,2)[0].p, first.position);
  assert.equal(savedPlaces(scheduled).length, 1);
  assert.equal(appendItineraryItem(scheduled.days, 3, fields), scheduled.days);
});
test("legacy candidate categories survive edits and deleting a candidate doesn't delete schedules", () => {
  const trip = create("구례", "전남", 2);
  trip.candidates.restaurants = [{ id:"old", name:"식당", memo:"점심" }];
  trip.candidates.cafes = [{ id:"old", name:"카페" }];
  const [restaurant,cafe] = savedPlaces(trip);
  assert.equal(restaurant.type, "식사");
  assert.equal(cafe.type, "카페");
  assert.notEqual(restaurant.savedPlaceKey,cafe.savedPlaceKey);
  assert.equal(candidateFields(restaurant).manualPlace,true);
  const changed = {...trip, candidates: saveCandidate(trip,{...candidateFields(restaurant),memo:"저녁"},restaurant)};
  assert.equal(changed.candidates.restaurants[0].id,"old");
  assert.equal(changed.candidates.restaurants[0].memo,"저녁");
  assert.equal(changed.candidates.cafes,trip.candidates.cafes);
  const scheduled = {...changed,days:appendItineraryItem(changed.days,0,{...candidateFields(restaurant),id:"scheduled"})};
  const deleted = {...scheduled,candidates:removeCandidate(scheduled,restaurant)};
  assert.deepEqual(savedPlaces(deleted).map(x=>x.name),["카페"]);
  assert.equal(deleted.days,scheduled.days);
  assert.equal(deleted.days[0].items[0].place,"식당");
});
test("manual saved places keep category and memo without map coordinates", () => {
  const trip = create("부산","부산",1);
  const changed = {...trip,candidates:saveCandidate(trip,{place:"  시장  ",type:"쇼핑",memo:"기념품",manualPlace:true})};
  const fields = candidateFields(savedPlaces(changed)[0]);
  assert.equal(fields.place,"시장");
  assert.equal(fields.type,"쇼핑");
  assert.equal(fields.memo,"기념품");
  assert.equal(fields.manualPlace,true);
  assert.equal(fields.position,null);
});

const { syncScheduledPlaces, syncStatePlaces, candidatePins } = require("./model");
test("a linked blank place keeps its key and metadata when enriched from the itinerary", () => {
  for (const extra of [{position:[35.1,127.5]}, {address:"구례군"}, {}]) {
    const item = {id:"a", place:"구례 산책", savedPlaceKey:"places:p", ...extra};
    const trip = {days:[{items:[item]}], candidates:{places:[{id:"p",name:"   ",memo:"기록"}]}};
    const next = syncScheduledPlaces(trip);
    const [saved] = savedPlaces(next);
    assert.equal(saved.name, item.place);
    assert.equal(saved.savedPlaceKey, item.savedPlaceKey);
    assert.equal(saved.memo, "기록");
    assert.deepEqual(saved.position, extra.position || null);
    assert.equal(saved.address, extra.address || "");
    assert.equal(syncScheduledPlaces(next), next);
  }
});
test("existing and newly scheduled places are automatically saved, linked, and retained after removing an itinerary item",()=>{
 const trip=create("부산","부산",2);
 const a={id:"first",place:"카페 A",type:"카페",position:[35.1,129.1],address:"부산 A",memo:"테라스"};
 const b={id:"second",place:"카페 A",type:"카페",position:[35.1,129.1],address:"부산 A",time:"11:00"};
 trip.days[0].items.push(a);
 trip.days[1].items.push(b);
 const synced=syncScheduledPlaces(trip);
 assert.equal(savedPlaces(synced).length,1);
 const candidate=savedPlaces(synced)[0];
 assert.equal(candidate.name,a.place);
 assert.equal(candidate.memo,a.memo);
 assert.deepEqual(candidate.position,a.position);
 assert.deepEqual(savedPlaceDays(synced,candidate),[1,2]);
 assert.deepEqual(candidatePins(synced),[]);
 assert.equal(syncScheduledPlaces(synced),synced);
 assert.equal(trip.candidates.places.length,0);
 const removed=syncScheduledPlaces({...synced,days:synced.days.map(d=>({...d,items:[]}))});
 assert.equal(savedPlaces(removed).length,1);
 assert.deepEqual(candidatePins(removed),[{id:candidate.savedPlaceKey,p:a.position,title:a.place,type:a.type}]);
 const state={destinations:[trip,synced]};
 const updated=syncStatePlaces(state);
 assert.equal(updated.destinations[1],synced);
 assert.equal(syncStatePlaces(updated),updated);
});
test("matching a saved place avoids duplication, but identical names at distinct locations remain separate",()=>{
 let trip=create("부산","부산",2);
 trip={...trip,candidates:saveCandidate(trip,{place:"카페",type:"카페",position:[35.1,129.1],address:"A",memo:"후보 메모"})};
 const saved=savedPlaces(trip)[0];
 trip.days[0].items=[{id:"a",place:"카페",type:"카페",position:[35.1,129.1],address:"A"},{id:"b",place:"카페",type:"카페",position:[35.2,129.2],address:"B"}];
 trip=syncScheduledPlaces(trip);
 assert.equal(savedPlaces(trip).length,2);
 assert.equal(trip.days[0].items[0].savedPlaceKey,saved.savedPlaceKey);
 assert.equal(savedPlaces(trip)[0].memo,"후보 메모");
 assert.deepEqual(candidatePins(trip),[]);
});
test("candidate pins are unassigned only and never include places without coordinates",()=>{
 let trip=create("부산","부산",2);
 trip={...trip,candidates:saveCandidate(trip,{place:"후보",type:"카페",position:[35.2,129.2]})};
 trip={...trip,candidates:saveCandidate(trip,{place:"메모",type:"기타",manualPlace:true})};
 trip.days[1].items=[{id:"fixed",place:"확정",type:"관광",position:[35.1,129.1]}];
 trip=syncScheduledPlaces(trip);
 assert.equal(savedPlaces(trip).length,3);
 assert.deepEqual(candidatePins(trip).map(c=>c.title),["후보"]);
 assert.equal(routeFor(trip,0).length,0);
 assert.equal(routeFor(trip,1).length,1);
});
test("overseas trips resolve local currency, convert both directions, and support custom exchange rates",()=>{
 const { tripCurrency, krwToForeign, foreignToKrw, formatForeignMoney, formatRateLabel } = require("./model");
 assert.equal(tripCurrency({scope:"domestic",province:"전남",name:"구례"}),null);
 const tw=tripCurrency({scope:"overseas",province:"대만",name:"타이베이",basic:{}});
 assert.equal(tw.code,"TWD");
 assert.equal(tw.symbol,"NT$");
 assert.equal(foreignToKrw(100,tw),4400);
 assert.equal(Math.round(krwToForeign(4400,tw)),100);
 assert.equal(formatForeignMoney(1250,tw),"NT$1,250");
 const customJp=tripCurrency({scope:"overseas",province:"일본",name:"도쿄",basic:{exchangeRate:9.5}});
 assert.equal(customJp.code,"JPY");
 assert.equal(foreignToKrw(1000,customJp),9500);
 assert.equal(formatRateLabel(customJp),"100 JPY = 950원");
});
test("sortItemsByTime and appendItineraryItem keep timed items in chronological order while preserving untimed items at the end",()=>{
 const { sortItemsByTime, appendItineraryItem } = require("./model");
 const list=[
  {id:"a",place:"청주국제공항",time:"07:15"},
  {id:"b",place:"시간미정"},
  {id:"c",place:"타오위안 공항",time:"03:20"},
 ];
 assert.deepEqual(sortItemsByTime(list).map(x=>x.id),["c","a","b"]);
 const days=[{items:[{id:"a",place:"청주국제공항",time:"07:15"}]}];
 const next=appendItineraryItem(days,0,{id:"c",place:"타오위안 공항",time:"03:20"});
 assert.deepEqual(next[0].items.map(x=>x.id),["c","a"]);
});

test("rates belong to their currency and legacy rates remain readable", () => {
 const {tripCurrency}=require('./model');
 const trip={scope:'overseas',province:'미국',basic:{exchangeRate:9,exchangeRateCurrency:'JPY'}};
 assert.equal(tripCurrency(trip).rate,1420);
 trip.basic.exchangeRateCurrency='USD';assert.equal(tripCurrency(trip).rate,9);
 delete trip.basic.exchangeRateCurrency;assert.equal(tripCurrency(trip).rate,9);
});
test("duplicate saved places reuse the first candidate repeatedly",()=>{
 const {syncScheduledPlaces,savedPlaces}=require('./model');
 const t=create('test','서울',1);
 t.candidates={places:[{id:'a',name:'장소'},{id:'b',name:'장소'}]};
 t.days[0].items=[{id:'i',place:'장소'}];
 const next=syncScheduledPlaces(t);
 assert.equal(savedPlaces(next).length,2);
 assert.equal(savedPlaces(syncScheduledPlaces(next)).length,2);
});
test("trip form updates preserve asynchronous photos and reset a changed currency",()=>{
 const {tripFormPatch}=require('./model');
 const current={scope:'overseas',province:'일본',basic:{exchangeRate:9,exchangeRateCurrency:'JPY',other:'keep'},photos:[{id:'new'}],days:[{items:[]}]};
 const values={name:'US',province:'미국',scope:'overseas',municipality:'',date:'',budget:'1',people:'2'};
 const result={...current,...tripFormPatch(current,values)};
 const jeju={...values,name:'제주',scope:'domestic',province:'제주',jejuTransport:'flight'};
 const air=tripFormPatch(current,jeju);
 assert.equal(air.basic.jejuTransport,'flight');
 assert.equal(tripFormPatch(air,{...jeju,jejuTransport:'ferry'}).basic.jejuTransport,'ferry');
 assert.equal(tripFormPatch(air,values).basic.jejuTransport,undefined);
 assert.deepEqual(result.photos,current.photos);assert.deepEqual(result.days,current.days);
 assert.equal(result.basic.other,'keep');assert.equal(result.basic.exchangeRate,undefined);
});

test("memo-only foreign expense edits retain the original KRW amount",()=>{
 const source=require('node:fs').readFileSync(require.resolve('./Planner.js'),'utf8');
 const expression=source.match(/amount: (isLocalInput &&[^\n]+),/)[1];
 const compute=new Function('isLocalInput','x','currency','rawAmount','foreignToKrw','return '+expression);
 const x={amount:900,originalAmount:100,originalCurrency:'JPY'},currency={code:'JPY',rate:10};
 assert.equal(compute(true,x,currency,100,require('./model').foreignToKrw),900);
 assert.equal(compute(true,x,currency,200,require('./model').foreignToKrw),2000);
});

test("stickers use the destination or municipality and keep the calendar color", () => {
  const { artworkFor } = require("./regionArtwork");
  for (const [trip, motif, label] of [
    [{ name: "전남 구례 여행" }, "flower", "산수유"],
    [{ name: "남원 나들이" }, "pavilion", "광한루"],
    [{ name: "기념일", province: "전북", municipality: "전주시" }, "bowl", "비빔밥"],
    [{ name: "부산 당일치기" }, "bridge", "광안대교"],
    [{ name: "제주도 여행" }, "orange", "감귤"],
    [{ name: "대만 타이베이" }, "taipei", "타이베이101"],
    [{ name: "겨울 여행", province: "일본" }, "fuji", "후지산"],
    [{ name: "다음 여행", scope: "overseas" }, "globe", "지구본"],
    [{ name: "주말" }, "compass", "나침반"],
  ]) {
    const art = artworkFor(trip);
    assert.equal(art.label, label);
    assert.equal(art.motif, motif);
    assert.match(art.color, /^#[0-9a-f]{6}$/i);
    assert.equal(artworkFor({ ...trip }), art);
  }
});

test("manual itinerary order survives adding and retiming an item until explicit sort", () => {
  const { scheduleItem, sortItemsByTime } = require("./model");
  const a = {id:"a",time:"10:00"}, b = {id:"b"}, c = {id:"c",time:"09:00"};
  const manual = [a,b,c];
  const added = appendItineraryItem([{items:manual}],0,{id:"d",time:"18:00"})[0].items;
  assert.deepEqual(added.map(x=>x.id),["a","b","c","d"]);
  const changed = scheduleItem(added,{...c,time:"08:00"},c);
  assert.deepEqual(changed.map(x=>x.id),["a","b","c","d"]);
  assert.deepEqual(sortItemsByTime(changed).map(x=>x.id),["c","a","d","b"]);
  assert.equal(c.time,"09:00");
});
test("editing a saved place updates linked stops without overwriting visit notes", () => {
  const {placeChanges,syncScheduledPlaces} = require("./model");
  const trip = create("test","서울",2);
  trip.candidates = {places:[{id:"p",name:"A",type:"카페",position:[37,127]}]};
  const place = savedPlaces(trip)[0];
  const visit = {...candidateFields(place),id:"visit",memo:"메모",time:"14:00",completed:true};
  trip.days[0].items = [visit];
  trip.days[1].items = [{...visit,id:"visit2",memo:"다른 메모"}];
  const updates = placeChanges(trip,{place:"B",type:"식사",address:"거리",position:[36,128],memo:"별도"},place);
  const next = syncScheduledPlaces({...trip,...updates});
  assert.equal(savedPlaces(next).length,1);
  for (const day of next.days) {
    assert.equal(day.items[0].place,"B");
    assert.deepEqual(day.items[0].position,[36,128]);
    assert.equal(day.items[0].time,"14:00");
    assert.equal(day.items[0].completed,true);
  }
  assert.deepEqual(next.days.map(d=>d.items[0].memo),["메모","다른 메모"]);
  assert.equal(visit.place,"A");
});

test("existing duplicates allow memo edits while new duplicate locations are blocked", () => {
  const {duplicatePlace,placeChanges} = require("./model");
  const trip = create("test","서울",1);
  trip.candidates = {places:["a","b"].map(id=>({id,name:"A",type:"산책",position:[37,127]}))};
  const places = savedPlaces(trip);
  const values = {...candidateFields(places[0]),memo:"새 메모"};
  assert.equal(duplicatePlace(places,values,places[0]),false);
  assert.equal(duplicatePlace(places,values),true);
  assert.equal(duplicatePlace(places,values,{...places[0],name:"B"}),true);
  const changes = placeChanges(trip,values,places[0]);
  assert.equal(changes.days,undefined);
  assert.equal(changes.candidates.places[0].memo,"새 메모");
});

test("대표 여행 장면은 지명 표지판의 톨게이트이고 섬은 뱃길이다", () => {
  const { roadScene } = require("./model");
  const gate = (sign) => ({ kind: "tollgate", sign });
  assert.deepEqual(roadScene({ name: "가족 여행", province: "경기", municipality: "수원시" }), gate("수원"));
  assert.deepEqual(roadScene({ name: "구례", province: "전남" }), gate("구례"));
  assert.deepEqual(roadScene({ name: "가족 여행", province: "전남" }), gate("전남"));
  assert.deepEqual(roadScene({ name: "대구", province: "대구" }), gate("대구"));
  assert.deepEqual(roadScene({ name: "우리 동네", province: "기타" }), gate("우리 동네"));
  assert.deepEqual(roadScene({ name: "우리 동네", province: "" }), gate("우리 동네"));
  assert.deepEqual(roadScene({ name: "서귀포", province: "제주", municipality: "서귀포시" }), { kind: "ferry", sign: "제주" });
  const byAir = { name: "서귀포", province: "제주", municipality: "서귀포시", basic: { jejuTransport: "flight" } };
  assert.deepEqual(roadScene(byAir), { kind: "flight", sign: "제주" });
  assert.equal(require("./model").isOverseasTrip(byAir), false);
  assert.equal(roadScene({ ...byAir, basic: { jejuTransport: "ferry" } }).kind, "ferry");
  assert.equal(roadScene({ ...byAir, province: "경북", municipality: "울릉군" }).kind, "ferry");
  assert.equal(roadScene({ ...byAir, province: "전남", municipality: "구례군" }).kind, "tollgate");
  assert.deepEqual(roadScene({ name: "울릉", province: "경북" }), { kind: "ferry", sign: "울릉" });
  const flight = (sign) => ({ kind: "flight", sign });
  assert.deepEqual(roadScene({ name: "가족 여행", province: "일본" }), flight("일본"));
  assert.deepEqual(roadScene({ name: "발리", province: "기타 해외" }), flight("발리"));
  assert.deepEqual(roadScene({ name: "괌", scope: "overseas", province: "" }), flight("괌"));
});

test("국내 육지 이동 수단은 직접 선택한 값을 우선하고, 완료된 과거 여행은 지역·순서에 맞춰 추천한다", () => {
  const { roadScene, resolveDomesticTransport, tripFormPatch, ticketRoute } = require("./model");
  const past = (id, name, province, municipality, travelDate, extra = {}) => ({
    id, name, province, municipality, days: [{ items: [] }],
    basic: { travelDate, departure: "전주", status: "완료", ...extra },
  });
  const history = [
    past("t1", "보령", "충남", "보령시", "2023-05-01"),
    past("t2", "광주", "광주", "", "2023-06-01"),
    past("t3", "여수 1", "전남", "여수시", "2023-07-01"),
    past("t4", "전주", "전북", "전주시", "2023-08-01"),
    past("t5", "서울 1", "서울", "", "2023-09-01"),
    past("t6", "서울 2", "서울", "", "2023-10-01"),
    past("t7", "창원", "경남", "창원시", "2023-11-01"),
    past("t8", "순천", "전남", "순천시", "2023-12-01"),
    past("t9", "군산", "전북", "군산시", "2024-01-01"),
    past("t10", "대전", "대전", "", "2024-02-01"),
    past("t11", "서울 3", "서울", "", "2024-03-01"),
    past("t12", "여수 2", "전남", "여수시", "2024-04-01"),
    past("t13", "대구", "대구", "", "2024-05-01"),
    past("t14", "서울 4", "서울", "", "2024-06-01"),
    past("t15", "여수 3", "전남", "여수시", "2024-07-01"),
    past("t16", "서울 5", "서울", "", "2025-05-01"),
    past("t17", "여수 4", "전남", "여수시", "2025-06-01"),
  ];
  assert.deepEqual(roadScene(history[0], history), { kind: "bus", sign: "보령" });
  assert.deepEqual(roadScene(history[1], history), { kind: "train", sign: "광주" });
  assert.deepEqual(roadScene(history[2], history), { kind: "train", sign: "여수" });
  assert.deepEqual(roadScene(history[3], history), { kind: "bus", sign: "전주" });
  assert.deepEqual(roadScene(history[4], history), { kind: "bus", sign: "서울" });
  assert.deepEqual(roadScene(history[5], history), { kind: "bus", sign: "서울" });
  assert.deepEqual(roadScene(history[6], history), { kind: "bus", sign: "창원" });
  assert.deepEqual(roadScene(history[7], history), { kind: "train", sign: "순천" });
  assert.deepEqual(roadScene(history[8], history), { kind: "bus", sign: "군산" });
  assert.deepEqual(roadScene(history[9], history), { kind: "bus", sign: "대전" });
  assert.deepEqual(roadScene(history[10], history), { kind: "bus", sign: "서울" });
  assert.deepEqual(roadScene(history[11], history), { kind: "train", sign: "여수" });
  assert.deepEqual(roadScene(history[12], history), { kind: "bus", sign: "대구" });
  assert.deepEqual(roadScene(history[13], history), { kind: "bus", sign: "서울" });
  assert.deepEqual(roadScene(history[14], history), { kind: "tollgate", sign: "여수" });
  // 그 이후 완료 여행과 예정 여행은 LF 쏘나타가 기본이다.
  assert.deepEqual(roadScene(history[15], history), { kind: "tollgate", sign: "서울" });
  const rental = { kind: "tollgate", vehicle: "cn7", sign: "여수" };
  assert.deepEqual(roadScene(history[16], history), rental);
  assert.deepEqual(roadScene(history[16], []), rental);
  assert.equal(require("./model").DOMESTIC_TRANSPORTS.some(item => item.key === "cn7"), false);
  assert.equal(roadScene(past("later", "여수", "전남", "여수시", "2026-07-01"), history).vehicle, undefined);
  assert.equal(roadScene(past("manual", "여수", "전남", "여수시", "2025-06-01", { transport: "bus" }), history).kind, "bus");
  assert.deepEqual(roadScene({ name: "서울", province: "서울", basic: { status: "계획 중" } }, history), { kind: "tollgate", sign: "서울" });
  // 직접 저장한 값은 추천보다 우선한다.
  const forcedLf = past("t1", "보령", "충남", "보령시", "2023-05-01", { transport: "lf" });
  assert.deepEqual(resolveDomesticTransport(forcedLf, history), { value: "lf", auto: false });
  assert.deepEqual(roadScene(forcedLf, history), { kind: "tollgate", sign: "보령" });
  // 폼 저장 시 국내 육지 여행은 transport를 보관하고 제주·해외로 바꾸면 정리한다.
  const base = create("여수", "전남", 2, "여수시");
  const asCn7 = tripFormPatch(base, { name: "여수", province: "전남", municipality: "여수시", scope: "domestic", date: "2025-07-01", departure: "전주", status: "완료", budget: "0", people: "2", transport: "cn7" });
  assert.equal(asCn7.basic.transport, "cn7");
  const moved = tripFormPatch({ ...base, ...asCn7 }, { ...asCn7, date: "2026-03-01", transport: "cn7" });
  assert.equal(moved.basic.transport, undefined);
  const toJeju = tripFormPatch({ ...base, ...asCn7 }, { name: "제주", province: "제주", municipality: "제주시", scope: "domestic", date: "2024-07-01", departure: "전주", status: "완료", budget: "0", people: "2", jejuTransport: "flight", transport: "cn7" });
  assert.equal(toJeju.basic.transport, undefined);
  assert.deepEqual(ticketRoute(history[0], roadScene(history[0], history)), { from: "전주", to: "보령" });
  assert.deepEqual(ticketRoute(history[2], roadScene(history[2], history)), { from: "전주", to: "여수" });
});

test("방문 지명 표기와 주간 달력 연속 막대 배치가 일본 현 이름과 여러 날 일정을 깨지지 않게 처리한다", () => {
  const { formatVisitCityName, layoutCalendarWeek, createVisitTrip } = require("./model");
  assert.equal(formatVisitCityName("후쿠오카현", "일본"), "후쿠오카");
  assert.equal(formatVisitCityName("도쿄도", "일본"), "도쿄");
  assert.equal(formatVisitCityName("오사카부", "일본"), "오사카");
  assert.equal(formatVisitCityName("홋카이도", "일본"), "홋카이도");
  assert.equal(formatVisitCityName("여수시", "전남"), "여수");
  assert.equal(createVisitTrip("일본:후쿠오카현", { id: "fk", date: "2024-03-01", endDate: "2024-03-04" }).name, "후쿠오카");

  const week = ["2026-05-03", "2026-05-04", "2026-05-05", "2026-05-06", "2026-05-07", "2026-05-08", "2026-05-09"];
  const lanes = layoutCalendarWeek(week, [
    { id: "fk", name: "후쿠오카", start: "2026-05-04", end: "2026-05-07" },
    { id: "day", name: "보령", start: "2026-05-08", end: "2026-05-08" },
    { id: "overlap", name: "히로시마", start: "2026-05-02", end: "2026-05-05" },
  ]);
  assert.equal(lanes.length, 2);
  // 앞쪽부터 시작하는 히로시마가 1번 레인(0..2) + 겹치지 않는 보령(5..5)이 같은 레인에 들어가고, 후쿠오카(1..4)가 2번 레인에 들어간다.
  assert.deepEqual(lanes[0].map(s => [s.event.id, s.startCol, s.endCol, s.span, s.continuesLeft, s.continuesRight]), [
    ["overlap", 0, 2, 3, true, false],
    ["day", 5, 5, 1, false, false],
  ]);
  assert.deepEqual(lanes[1].map(s => [s.event.id, s.startCol, s.endCol, s.span, s.continuesLeft, s.continuesRight]), [
    ["fk", 1, 4, 4, false, false],
  ]);
});

const dayIds = days => days.map(d => d.items.map(x => x.id));
test("일정을 다른 날로 옮겨도 번호와 기록, 장소 연결, 두 날의 직접 정한 순서를 유지한다", () => {
  const { updateItineraryItem } = require("./model");
  const trip = create("test", "서울", 3);
  assert.equal(trip.basic.travelDate, "");
  trip.candidates = { places: [{ id: "p", name: "카페", type: "카페", position: [37, 127] }] };
  const b = { id: "b", place: "카페", time: "09:00", memo: "창가", completed: true, savedPlaceKey: "places:p", extra: 1 };
  trip.days[0].items = [{ id: "a", place: "A", time: "18:00" }, b, { id: "c", place: "C" }];
  trip.days[1].items = [{ id: "d", place: "D", time: "20:00" }, { id: "e", place: "E", time: "08:00" }];
  const before = structuredClone(trip.days);
  const days = updateItineraryItem(trip.days, 0, 1, { ...b, memo: "예약함" });
  assert.deepEqual(dayIds(days), [["a", "c"], ["d", "e", "b"], []]);
  assert.deepEqual(days[1].items[2], { ...b, memo: "예약함" });
  assert.equal(days[2], trip.days[2]);
  assert.deepEqual(trip.days, before);
  const synced = syncScheduledPlaces({ ...trip, days });
  assert.equal(savedPlaces(synced).filter(x => x.name === "카페").length, 1);
  assert.deepEqual(savedPlaceDays(synced, savedPlaces(synced).find(x => x.name === "카페")), [2]);
});
test("시간순인 날로 옮기면 시간에 맞는 자리에, 시간이 없으면 끝에 넣는다", () => {
  const { updateItineraryItem } = require("./model");
  const x = { id: "x", time: "10:00" };
  const days = [{ items: [x] }, { items: [{ id: "a", time: "09:00" }, { id: "b", time: "12:00" }] }];
  assert.deepEqual(dayIds(updateItineraryItem(days, 0, 1, x)), [[], ["a", "x", "b"]]);
  assert.deepEqual(dayIds(updateItineraryItem(days, 0, 1, { ...x, time: "" })), [[], ["a", "b", "x"]]);
});
test("이동 정보는 되돌리면 복원되고 양 끝 일정이 같은 날로 모이면 따라간다", () => {
  const { updateItineraryItem } = require("./model");
  const a = { id: "a" }, b = { id: "b" }, c = { id: "c" };
  const ab = { fromId: "a", toId: "b", mode: "도보", minutes: 5 }, bc = { fromId: "b", toId: "c", mode: "택시", minutes: "10~20" };
  const days = [{ items: [a, b, c], transfers: [ab, bc] }, { items: [] }, { items: [] }];
  const once = updateItineraryItem(days, 0, 1, b);
  assert.deepEqual(once[0].transfers, [ab, bc]);
  assert.equal(once[1].transfers, undefined);
  assert.deepEqual(updateItineraryItem(once, 1, 0, b)[0].transfers, [ab, bc]);
  const both = updateItineraryItem(once, 0, 1, a);
  assert.deepEqual(both[0].transfers, [bc]);
  assert.deepEqual(both[1].transfers, [ab]);
  // 서로 다른 날을 거쳐 만나도 처음 날에 남은 정보를 찾는다.
  const apart = updateItineraryItem(once, 0, 2, a);
  const met = updateItineraryItem(apart, 1, 2, b);
  assert.deepEqual(met.map(d => d.transfers || []), [[bc], [], [ab]]);
});
test("같은 일정을 두 번 넣거나 옮겨도 복제되지 않고 잘못된 요청은 기록을 바꾸지 않는다", () => {
  const { updateItineraryItem } = require("./model");
  const a = { id: "a", memo: "old" }, days = [{ items: [a] }, { items: [] }];
  assert.equal(appendItineraryItem(days, 1, a), days);
  const moved = updateItineraryItem(days, 0, 1, a);
  assert.equal(updateItineraryItem(moved, 0, 1, a), moved);
  for (const target of [-1, 2, NaN, undefined]) assert.equal(updateItineraryItem(days, 0, target, a), days);
  assert.equal(updateItineraryItem(days, 0, 1, { id: "none" }), days);
  const duplicated = [{ items: [a] }, { items: [{ id: "a", memo: "other" }, { id: "b" }] }];
  const merged = updateItineraryItem(duplicated, 0, 1, { id: "a", memo: "new" });
  assert.deepEqual(merged.map(d => d.items), [[], [{ id: "a", memo: "new" }, { id: "b" }]]);
  const edited = updateItineraryItem(days, 0, 0, { id: "a", memo: "new" });
  assert.equal(edited[0].items[0].memo, "new");
  assert.equal(edited[1], days[1]);
});

const day = (...items) => ({ items });
const stop = (id, time = "", extra = {}) => ({ id, place: id, time, ...extra });
const clock = (h, m) => new Date(2026, 4, 2, h, m);
test("today index covers only the trip period of an unfinished trip", () => {
  const { tripTodayIndex } = require("./model");
  const trip = { basic: { travelDate: "2026-05-01" }, days: [day(), day(), day()] };
  const at = d => tripTodayIndex(trip, new Date(2026, 4, d, 23, 59));
  assert.equal(tripTodayIndex(trip, new Date(2026, 3, 30, 23, 59)), null);
  assert.ok(Object.is(tripTodayIndex(trip, new Date(2026, 4, 1, 0, 0)), 0));
  assert.deepEqual([at(2), at(3), at(4)], [1, 2, null]);
  assert.equal(tripTodayIndex({ ...trip, basic: { ...trip.basic, status: "여행 완료" } }, clock(9, 0)), null);
  for (const travelDate of ["", "2026-02-30", undefined])
    assert.equal(tripTodayIndex({ ...trip, basic: { travelDate } }, clock(9, 0)), null);
});
test("next stop skips completed and passed items, including untimed ones before a passed time", () => {
  const { nextItineraryItem } = require("./model");
  const next = (items, h = 12, m = 0) => nextItineraryItem(items, clock(h, m))?.id || null;
  assert.equal(next([stop("a", "11:30")]), "a");
  assert.equal(next([stop("a", "11:29")]), null);
  assert.equal(next([stop("a", "13:00", { completed: true }), stop("b", "14:00")]), "b");
  assert.equal(next([stop("u"), stop("a", "09:00"), stop("v"), stop("b", "15:00")]), "v");
  assert.equal(next([stop("u"), stop("a", "13:00")]), "u");
  assert.equal(next([stop("u"), stop("a", "09:00", { completed: true })]), null);
  assert.equal(next([stop("a", "25:00")]), "a");
  assert.equal(next([]), null);
});

const sample = () => ({
  days: [{ items: ["a", "b", "c", "d"].map(id => stop(id)), transfers: [{ fromId: "a", toId: "b", mode: "도보", minutes: 5 }] }, day(stop("z"))],
  candidates: { places: [{ id: "p", name: "P" }, { id: "q", name: "Q" }] },
  ledger: { prep: [{ id: "l1", amount: 1 }], day2: [{ amount: 2 }, { amount: 3 }] },
  checklist: [{ id: "c1" }, { id: "c2" }, { id: "c3" }],
});
const ids = list => list.map(x => x.id);
test("undo restores adjacent removals in order and is idempotent", () => {
  const { removedEntries, restoreEntries } = require("./model");
  const before = sample(), after = sample();
  after.days[0].items = after.days[0].items.filter(x => !["b", "c"].includes(x.id));
  after.days[0].transfers = [];
  after.candidates.places.shift();
  after.ledger.prep = [];
  after.ledger.day2 = [{ amount: 3 }];
  after.checklist = [{ id: "c2" }];
  const removed = removedEntries(before, after);
  assert.equal(removed.length, 8);
  const restored = restoreEntries(after, removed);
  assert.deepEqual(restored, before);
  assert.equal(restoreEntries(restored, removed), restored);
  assert.deepEqual(removedEntries(before, sample()), []);
});
test("undo keeps concurrent edits and additions and never duplicates a moved item", () => {
  const { removedEntries, restoreEntries } = require("./model");
  const after = sample();
  after.days[0].items = after.days[0].items.filter(x => x.id !== "b");
  const removed = removedEntries(sample(), after);
  const current = { ...after, days: [{ ...after.days[0], items: [stop("new"), stop("a", "10:00"), stop("x"), stop("c"), stop("d")] }, after.days[1]] };
  const restored = restoreEntries(current, removed);
  assert.deepEqual(ids(restored.days[0].items), ["new", "a", "b", "x", "c", "d"]);
  assert.equal(restored.days[0].items[1].time, "10:00");
  const moved = { ...after, days: [after.days[0], day(stop("z"), stop("b"))] };
  assert.equal(restoreEntries(moved, removed), moved);
  // 앞 일정이 모두 사라졌으면 맨 앞에 넣는다.
  const gone = { ...after, days: [day(stop("d")), after.days[1]] };
  assert.deepEqual(ids(restoreEntries(gone, removed).days[0].items), ["b", "d"]);
});
test("undo tolerates missing lists and days, repeated legacy ids, and moved transfers", () => {
  const { removedEntries, restoreEntries } = require("./model");
  const twoDays = { days: [day(stop("fixed-1")), day(stop("fixed-1", "09:00"))] };
  const after = { days: [twoDays.days[0], day()] };
  const removed = removedEntries(twoDays, after);
  assert.equal(removed.length, 1);
  assert.equal(removed[0].at, 1);
  assert.deepEqual(restoreEntries(after, removed), twoDays);
  const full = sample();
  full.ledger = { day2: [{ id: "l" }] };
  const empty = { days: [day()] };
  const all = restoreEntries(empty, removedEntries(full, { days: [day(), day()] }));
  assert.deepEqual(ids(all.days[0].items).sort(), ["a", "b", "c", "d", "z"]);
  assert.deepEqual(ids(all.ledger.day2), ["l"]);
  assert.equal(all.checklist.length, 3);
  assert.equal(all.candidates.places.length, 2);
  const noLeg = sample();
  noLeg.days[0].transfers = [];
  const legs = removedEntries(sample(), noLeg);
  const swapped = { ...noLeg, days: [noLeg.days[1], noLeg.days[0]] };
  assert.equal(restoreEntries(swapped, legs).days[1].transfers.length, 1);
});

test("undo skips a deleted place that was saved again under a new id", () => {
  const { removedEntries, restoreEntries } = require("./model");
  const place = id => ({ id, name: "카페", position: [35.8, 127.1] });
  const before = { days: [{ items: [] }], candidates: { places: [place("old"), place("twin")] } };
  const removed = removedEntries(before, { ...before, candidates: { places: [] } });
  const again = { ...before, candidates: { places: [place("new")] } };
  assert.equal(restoreEntries(again, removed), again);
  // 원래 같은 장소가 둘이었다면 둘 다, 하나만 지웠다면 그 하나를 되돌린다.
  assert.deepEqual(restoreEntries({ ...before, candidates: { places: [] } }, removed).candidates, before.candidates);
  const one = { ...before, candidates: { places: [place("twin")] } };
  assert.deepEqual(restoreEntries(one, removedEntries(before, one)).candidates, before.candidates);
});
test("undo before the delete is shared keeps the other device's edit and day move", () => {
  const { removedEntries, restoreEntries } = require("./model");
  const { mergeStates } = require("./mergeState");
  const trip = days => ({ id: "t", name: "전주", basic: {}, candidates: { places: [] }, ledger: {}, checklist: [], days });
  const state = t => ({ version: 2, selectedId: "t", destinations: [t] });
  const item = { id: "a", place: "식당", time: "09:00" };
  const base = trip([{ items: [item] }, { items: [] }]);
  const deleted = trip([{ items: [] }, { items: [] }]);
  const undone = restoreEntries(deleted, removedEntries(base, deleted));
  for (const remote of [trip([{ items: [{ ...item, time: "10:00" }] }, { items: [] }]), trip([{ items: [] }, { items: [item] }])]) {
    const merged = mergeStates(state(base), state(undone), state(remote)).state.destinations[0];
    assert.deepEqual(merged.days.map(d => d.items), remote.days.map(d => d.items));
  }
});
test("undo restores the exact record when legacy ids repeat", () => {
  const { removedEntries, restoreEntries } = require("./model");
  const umbrella = { id: "dup", text: "우산" }, charger = { id: "dup", text: "충전기" };
  const before = { days: [], checklist: [umbrella, charger] };
  for (const kept of [umbrella, charger]) {
    const after = { ...before, checklist: [kept] };
    const texts = restoreEntries(after, removedEntries(before, after)).checklist.map(x => x.text).sort();
    assert.deepEqual(texts, ["우산", "충전기"]);
  }
});
test("past items follow the next stop rule, including untimed ones before a passed time", () => {
  const { pastItems } = require("./model");
  const items = [stop("u"), stop("a", "11:29"), stop("b", "11:30"), stop("v"), stop("c", "15:00", { completed: true })];
  assert.deepEqual(pastItems(items, clock(12, 0)), [true, true, false, false, false]);
  assert.deepEqual(pastItems([stop("u"), stop("v")], clock(23, 0)), [false, false]);
});

test("카드 사진은 장소 수정, 일정 연결, 삭제 되돌리기에도 남고 일정에는 복사하지 않는다", () => {
  const { setPlaceCover, placeChanges, syncScheduledPlaces, savedPlaces, candidateFields, removedEntries, restoreEntries, removeSelectedPlaces, create } = require("./model");
  const base = syncScheduledPlaces({ ...create("구례", "구례", 1), candidates: {}, days: [{ items: [{ id: "i", place: "A", type: "카페" }] }] });
  const key = savedPlaces(base)[0].savedPlaceKey;
  const trip = setPlaceCover(base, key, "file:abc");
  assert.equal(savedPlaces(trip)[0].cover, "file:abc");
  assert.equal(setPlaceCover(trip, "places:none", "file:x"), trip);
  assert.equal(savedPlaces(setPlaceCover(trip, key, ""))[0].cover, "auto");
  assert.equal("cover" in savedPlaces(setPlaceCover(base, key, ""))[0], false);
  const place = savedPlaces(trip)[0];
  assert.equal("cover" in candidateFields(place), false);
  const changed = { ...trip, ...placeChanges(trip, { ...candidateFields(place), place: "B", memo: "새 메모" }, place) };
  const synced = syncScheduledPlaces(changed);
  assert.equal(savedPlaces(synced)[0].cover, "file:abc");
  assert.equal("cover" in synced.days[0].items[0], false);
  const empty = { ...trip, days: [{ items: [] }] };
  const after = { ...empty, ...removeSelectedPlaces(empty, [key]) };
  assert.equal(savedPlaces(after).length, 0);
  assert.equal(savedPlaces(restoreEntries(after, removedEntries(empty, after)))[0].cover, "file:abc");
});
test("place photo path sends only the place's own coordinates", () => {
  const { placePhotoPath } = require("./model");
  const trip = {scope:"overseas", province:"대만", name:"타이베이", days:[{items:[{place:"용산사", position:[25.03,121.49]}]}]};
  const at = new URL(placePhotoPath(trip, {place:"타이베이101", position:[25.034,121.5645]}), "https://example.org").searchParams;
  assert.deepEqual(Object.fromEntries(at), {provider:"google", q:"타이베이101", region:"TW", lat:"25.034", lng:"121.5645", area:"타이베이 대만", photo:"1"});
  const none = new URL(placePhotoPath(trip, {name:"가".repeat(120), position:null}), "https://example.org").searchParams;
  assert.equal(none.has("lat") || none.has("lng"), false);
  assert.equal(none.get("q").length, 100);
  assert.equal(none.get("area"), "타이베이 대만");
});
test("one-letter places add the destination to the photo query",()=>{
 const {placePhotoPath}=require("./model");
 const q=new URL(placePhotoPath({scope:"overseas",province:"대만",name:"타이베이"},{place:"역"}),"http://localhost").searchParams.get("q");
 assert.equal(q,"역 타이베이 대만");
});

test("checklist paste keeps order and ignores blank lines on mobile and Windows", () => {
  const { checklistLines } = require("./model");
  assert.deepEqual(checklistLines("  여권 \r\n\r\n환전\n  충전기  "), ["여권","환전","충전기"]);
  assert.deepEqual(checklistLines("   \n "), []);
});
test("switching to manual input detaches only a renamed place and retains the itinerary", () => {
  const { manualPlaceValues } = require("./model");
  const original = { place:"구례", position:[35,127], address:"전남", source:"naver", sourceLink:"url",
    savedPlaceKey:"places:1", googlePlace:{id:"old"}, time:"12:00", memo:"점심" };
  assert.deepEqual(manualPlaceValues(original,"구례"), { ...original, manualPlace:true });
  assert.deepEqual(manualPlaceValues(original,"남원"), { place:"남원", manualPlace:true, position:null, address:"",
    source:"", sourceLink:"", savedPlaceKey:"", time:"12:00", memo:"점심" });
});

test("planned trips from the footprint card match the new trip form", () => {
  const { createPlannedTrip, tripFormPatch, resolveTripMunicipality, isVisitTrip } = require("./model");
  // 새 여행 폼과 같은 순서로 만든 결과와 비교한다.
  const viaForm = (name, province, scope, count = 2, date = "") => {
    const values = { name, province, scope, date, status: "계획 중", budget: "0", people: "2", departure: "전주", transport: "lf",
      municipality: resolveTripMunicipality({ name, province, scope }) };
    const trip = create(name, province, count, values.municipality);
    return { ...trip, ...tripFormPatch(trip, values) };
  };
  const shape = ({ id, checklist, ...rest }) => ({ ...rest, checklist: checklist.map(x => x.text) });
  for (const [cityId, name, province, scope] of [
    ["전남:구례군", "구례", "전남", "domestic"],
    ["서울:서울", "서울", "서울", "domestic"],
    ["제주:서귀포시", "서귀포", "제주", "domestic"],
    ["경북:울릉군", "울릉", "경북", "domestic"],
    ["일본:오사카", "오사카", "일본", "overseas"],
    ["일본:일본", "일본", "일본", "overseas"],
    ["프랑스:프랑스", "프랑스", "프랑스", "overseas"],
  ]) {
    const trip = createPlannedTrip(cityId, { name });
    assert.deepEqual(shape(trip), shape(viaForm(name, province, scope)), cityId);
    assert.equal(isVisitTrip(trip), false);
    assert.notEqual(trip.id, createPlannedTrip(cityId, { name }).id);
  }
});
test("planned trips keep dates, wanted places and the default name", () => {
  const { createPlannedTrip } = require("./model");
  const range = createPlannedTrip("전남:구례군", { name: "  ", date: "2030-04-30", endDate: "2030-05-02", spots: ["화엄사", "", "산수유마을"], note: "봄" });
  assert.equal(range.name, "구례");
  assert.equal(range.days.length, 3);
  assert.deepEqual(Object.keys(range.ledger), ["day1", "day2", "day3"]);
  assert.equal(range.basic.travelDate, "2030-04-30");
  assert.equal(range.basic.memo, "가고 싶은 곳: 화엄사, 산수유마을\n봄");
  assert.ok(range.checklist.length > 0);
  assert.equal(createPlannedTrip("전남:구례군", { date: "2030-04-30" }).days.length, 1);
  assert.equal(createPlannedTrip("전남:구례군").days.length, 2);
  assert.equal(createPlannedTrip("일본:아이치현").municipality, "아이치현");
});
