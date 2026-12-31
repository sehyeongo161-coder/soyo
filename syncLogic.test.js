const test=require("node:test"),assert=require("node:assert/strict");
const {createInitialState}=require("./seed");
const {syncPayload,packLocal,packExtras,unpackLocal,readPayload,recordValue,decideSync}=require("./syncLogic");
test("sync payload ignores local active trip and keeps all travel records",()=>{
 const state=createInitialState();
 const payload=syncPayload(state);
 assert.equal(syncPayload({...state,selectedId:state.destinations[1].id}),payload);
 assert.deepEqual(readPayload(payload,state.selectedId),state);
 assert.deepEqual(recordValue({schema:1,revision:1,payload}),{revision:1,payload});
});
test("Jeju transport stays separate for each trip through local and shared storage",()=>{
 const state=createInitialState();
 const [first,second]=state.destinations;
 first.province=second.province="제주";
 first.basic.jejuTransport="flight";
 second.basic.jejuTransport="ferry";
 const local=unpackLocal(packLocal(state)).state;
 const shared=readPayload(syncPayload(local),state.selectedId);
 for(const value of [local,shared]){
   assert.deepEqual(value.destinations.slice(0,2).map(t=>require("./model").roadScene(t).kind),["flight","ferry"]);
 }
});
test("featured trip is shared without changing the trip open on either device",()=>{
 const {isPristine,decideSharedSync}=require("./syncLogic");
 const original=require("./model").syncStatePlaces(createInitialState());
 const [first,second,third]=original.destinations;
 const baseline={revision:1,payload:syncPayload(original)};
 assert.equal(Object.hasOwn(JSON.parse(baseline.payload),"featuredTripId"),false);
 const pinned={...original,featuredTripId:second.id};
 assert.equal(pinned.selectedId,first.id);
 assert.equal(decideSharedSync(syncPayload(pinned),baseline,baseline,isPristine(pinned)),"push");
 const remote={revision:2,payload:syncPayload(pinned)};
 const restored=readPayload(remote.payload,third.id);
 assert.equal(restored.selectedId,third.id);
 assert.equal(restored.featuredTripId,second.id);
 assert.equal(syncPayload(restored),remote.payload);
 const unpinned={...restored,featuredTripId:null};
 assert.equal(decideSharedSync(syncPayload(unpinned),remote,remote,isPristine(unpinned)),"push");
 assert.equal(syncPayload(unpinned),baseline.payload);
 assert.equal(readPayload(syncPayload(unpinned),first.id).featuredTripId,undefined);
});
test("a v10 client that only rewrites known fields preserves the featured trip",()=>{
 const state=createInitialState(),target=state.destinations[1].id;
 const {version,destinations}=JSON.parse(syncPayload({...state,featuredTripId:target}));
 assert.equal(version,10);
 assert.equal(destinations.filter(t=>t.isFeaturedTrip).length,1);
 assert.equal(state.destinations[1].isFeaturedTrip,undefined);
 destinations[1].name="변경한 여행";
 const restored=readPayload(JSON.stringify({version,destinations}),state.selectedId);
 assert.equal(restored.featuredTripId,target);
 assert.equal(restored.destinations[1].name,"변경한 여행");
 assert.equal(restored.destinations[1].isFeaturedTrip,undefined);
 destinations[0].isFeaturedTrip=true;
 const repaired=readPayload(JSON.stringify({version,destinations}),state.selectedId);
 assert.equal(JSON.parse(syncPayload(repaired)).destinations.filter(t=>t.isFeaturedTrip).length,1);
});
test("missing and malformed featured trips fall back to automatic selection",()=>{
 const {repairState}=require("./backup");
 const state=createInitialState();
 for(const invalid of ["deleted",{},[state.selectedId],false]){
  const fixed=repairState({...state,featuredTripId:invalid});
  assert.equal(fixed.featuredTripId,null);
  assert.equal(fixed.selectedId,state.selectedId);
  assert.deepEqual(fixed.destinations,state.destinations);
 }
});
test("first link requires a choice and later updates never silently overwrite simultaneous changes",()=>{
 const base={revision:1,payload:"old"},changed={revision:2,payload:"remote"};
 assert.equal(decideSync("local",null,null),"start");
 assert.equal(decideSync("local",changed,null),"choose");
 assert.equal(decideSync("remote",changed,null),"same");
 assert.equal(decideSync("old",changed,base),"pull");
 assert.equal(decideSync("local",base,base),"push");
 assert.equal(decideSync("local",changed,base),"conflict");
 assert.equal(decideSync("old",null,base),"missing");
 assert.equal(decideSync("remote",changed,base),"same");
});

test("public workspace never uses an account ID; new default device automatically pulls, modified device requires choice",()=>{
 const {SHARED_COLLECTION,SHARED_DOCUMENT,isPristine,decideSharedSync}=require("./syncLogic");
 const {syncStatePlaces}=require("./model");
 const first=syncStatePlaces(createInitialState()),second=syncStatePlaces(createInitialState());
 assert.equal(SHARED_COLLECTION,"soyo_shared_v1");assert.equal(SHARED_DOCUMENT,"workspace");
 assert.ok(isPristine(first));assert.ok(isPristine(second));
 second.destinations[0].basic.memo="existing local itinerary";
 assert.equal(isPristine(second),false);
 const remote={revision:1,payload:"cloud"};
 assert.equal(decideSharedSync("local",remote,null,true),"pull");
 assert.equal(decideSharedSync("local",remote,null,false),"choose");
 assert.equal(decideSharedSync("local",null,null,true),"start");
 assert.equal(decideSharedSync("local",remote,{revision:1,payload:"other"},false),"conflict");
 // 초기화된 기기는 샘플 여행으로 공동 저장본을 덮어쓰지 않는다
 assert.equal(decideSharedSync("local",remote,remote,true),"pull");
 assert.equal(decideSharedSync("local",{revision:2,payload:"new"},remote,true),"pull");
 const withFootprints={...first,visitedCities:["서울:서울"]};
 assert.equal(isPristine(withFootprints),false);
 const metaOnly={...first,visitedCityMeta:{"서울:서울":{visits:[{id:"v1",date:"2026-05-01",spots:["롯데월드"]}]}}};
 const payload=JSON.parse(syncPayload(metaOnly));
 assert.equal(payload.version,10);
 assert.deepEqual(payload.visitedCities,["서울:서울"]);
 assert.deepEqual(payload.visitedCityMeta["서울:서울"].visits[0].spots,["롯데월드"]);
 assert.equal(readPayload(syncPayload(metaOnly),metaOnly.selectedId).version,7);
});

test("sign-in errors explain what to do and never leak details",()=>{
 const {signInMessage}=require("./syncLogic");
 assert.match(signInMessage({code:"auth/invalid-credential"}),/맞지 않아요/);
 assert.match(signInMessage({code:"auth/too-many-requests"}),/잠시 막혔어요/);
 assert.equal(signInMessage({code:"x",message:"secret"}).includes("secret"),false);
});

// Planner.js의 실제 mergeTab을 꺼내, 되살아난 사진의 복구 예약만 기록한다.
function tabMerger(restored=[],storage={ok:true}) {
 const source=require('node:fs').readFileSync(require.resolve('./Planner.js'),'utf8');
 return new Function('mergeStates','revivedPhotoIds','restorePhotos',source.slice(source.indexOf('const failedRestores'),source.indexOf('const key = "soyo.local.v2"'))+';return Object.assign(mergeTab,{retryRestores})')(
  require('./mergeState').mergeStates,require('./photos').revivedPhotoIds,async ids=>{if(!storage.ok)throw Error('db');restored.push(...ids);});
}
test("a tab merge that revives a deleted photo schedules its file for upload",async()=>{
 const base=require('./model').syncStatePlaces(require('./seed').createInitialState());
 base.dailyPhotos={'2026-05-01/세현':{id:'p1',note:'old'}};
 const edited=structuredClone(base),deleted=structuredClone(base),restored=[];
 edited.dailyPhotos['2026-05-01/세현'].note='new';deleted.dailyPhotos={};
 assert.equal(tabMerger(restored)(base,edited,deleted).dailyPhotos['2026-05-01/세현'].note,'new');
 assert.deepEqual(restored,['p1']);
 // 예약에 실패하면 다음 사진 작업 때 한 번 다시 예약한다.
 const storage={ok:false},later=[],merge=tabMerger(later,storage);
 merge(base,edited,deleted);await new Promise(setImmediate);await merge.retryRestores();
 assert.deepEqual(later,[]);
 storage.ok=true;await merge.retryRestores();await merge.retryRestores();
 assert.deepEqual(later,['p1']);
});
test("storage events merge behind pending writes without changing the active trip",async()=>{
 const source=require('node:fs').readFileSync(require.resolve('./Planner.js'),'utf8');
 const {validateState,repairState}=require('./backup'),mergeTab=tabMerger();
 const {syncStatePlaces}=require('./model');
 const base=syncStatePlaces(require('./seed').createInitialState());
 const local=structuredClone(base),remote=structuredClone(base);
 local.destinations[0].photos=[{id:'async-photo'}];remote.destinations[0].name='remote name';
 remote.selectedId=remote.destinations[1].id;
 let release,saved;
 const queue={current:new Promise(resolve=>{release=resolve})},latestData={current:local};
 const build=new Function('key','queue','commonStored','latestData','formRef','visitEditingRef','dailyEditingRef','pendingExternal','setData','AsyncStorage','N','syncStatePlaces','validateState','repairState','mergeTab','externalRef','syncPayload','saveLocal','unpackLocal',
 source.slice(source.indexOf('    const onStorage ='),source.indexOf('    window.addEventListener("storage"'))+';return onStorage');
 const dailyEditingRef={current:false},pendingExternal={current:null};
 const handler=build('key',queue,{current:base},latestData,{current:null},{current:false},dailyEditingRef,pendingExternal,()=>{},
 null,()=>{},syncStatePlaces,validateState,repairState,mergeTab,{current:null},syncPayload,async s=>{saved=JSON.parse(packLocal(s))},unpackLocal);
 handler({key:'key',newValue:JSON.stringify(remote)});
 assert.equal(saved,undefined);release();await queue.current;
 assert.equal(saved.selectedId,local.selectedId);
 assert.equal(saved.destinations[0].name,'remote name');
 assert.deepEqual(saved.destinations[0].photos,[{id:'async-photo'}]);
 // 하루 사진을 미리 보는 동안에는 합치지 않고 미뤄 둔다.
 saved=undefined;dailyEditingRef.current=true;
 handler({key:'key',newValue:JSON.stringify(remote)});await queue.current;
 assert.equal(saved,undefined);assert.equal(pendingExternal.current.value.destinations[0].name,'remote name');
});
test("cloud restore rolls storage back if a form opens during the write",async()=>{
 const source=require('node:fs').readFileSync(require.resolve('./Planner.js'),'utf8');
 const {validateState}=require('./backup'),{syncStatePlaces}=require('./model');
 const local=syncStatePlaces(require('./seed').createInitialState()),remote=structuredClone(local);
 remote.destinations[0].name='cloud';
 const formRef={current:null},writes=[];
 const storage={setItem:async(k,v)=>{writes.push([k,JSON.parse(v)]);if(k==='key'&&writes.length===2)formRef.current={};}};
 const body=source.slice(source.indexOf('  async function restoreCloud('),source.indexOf('  if (loadFailed)'));
 const restore=new Function('queue','formRef','visitEditingRef','dailyEditingRef','latestData','syncPayload','AsyncStorage','previousKey','key','syncStatePlaces','validateState','set','D','focusOn','setMobileMap','N','saveLocal',body+';return restoreCloud')(
 {current:Promise.resolve()},formRef,{current:false},{current:false},{current:local},syncPayload,storage,'previous','key',syncStatePlaces,validateState,()=>assert.fail('must not apply cloud'),()=>{},()=>{},()=>{},()=>{},s=>storage.setItem('key',packLocal(s)));
 await assert.rejects(restore(remote,syncPayload(local)),/local-changed/);
 assert.deepEqual(writes.at(-1),['key',local]);
});

test("deleting the final daily photo on a sample itinerary is synced",()=>{
 const {isPristine,decideSharedSync}=require("./syncLogic");
 const state=require("./model").syncStatePlaces(createInitialState());
 const base={revision:1,payload:syncPayload({...state,dailyPhotos:{"2026-12-27":{id:"example",note:""}}})};
 const cleared={...state,dailyPhotos:{}};
 assert.equal(decideSharedSync(syncPayload(cleared),base,base,isPristine(cleared)),"push");
});

test("live updates ignore cache and pending writes, forward server snapshots, and detach",()=>{
 const source=require("node:fs").readFileSync(require.resolve("./CloudSync.js"),"utf8");
 const body=source.slice(source.indexOf("  let stopped=false,unsubscribe"),source.indexOf(" },[connected,sync]"));
 const subscribe=new Function("doc","db","SHARED_COLLECTION","SHARED_DOCUMENT","onSnapshot","sync","window","document","baseline",body);
 let receive,detached=false;
 const calls=[],events={addEventListener(){},removeEventListener(){}};
 const stop=subscribe(()=>({}),{},"collection","id",(_,options,callback)=>{
   assert.equal(options.includeMetadataChanges,true);
   receive=callback;
   return ()=>{detached=true;};
 },(...args)=>calls.push(args),events,events,{current:{revision:2}});
 const snapshot=(revision,metadata={})=>({metadata,exists:()=>true,data:()=>({revision})});
 receive(snapshot(3,{fromCache:true}));
 receive(snapshot(3,{hasPendingWrites:true}));
 receive(snapshot(1));
 assert.equal(calls.length,0);
 const fresh=snapshot(3);
 receive(fresh);
 assert.deepEqual(calls,[["auto",fresh]]);
 stop();
 receive(snapshot(4));
 assert.equal(detached,true);
 assert.equal(calls.length,1);
});


test("old payload versions stay readable while every new write is version 10",()=>{
 const {isLegacyPayload}=require("./syncLogic"),{validateState}=require("./backup");
 const state=require("./model").syncStatePlaces(createInitialState());
 for(const version of [7,8,9,10]){
  const payload=syncPayload(state,version);
  assert.equal(readPayload(payload,state.selectedId).version,7);
  assert.equal(isLegacyPayload(payload),version<10);
 }
 assert.equal(JSON.parse(syncPayload(state)).version,10);
 // 열려 있던 v9 앱은 8·9만 7로 바꿔 읽으므로 10은 거부한다.
 assert.throws(()=>validateState({...state,version:10}));
});
test("legacy cloud copies are compared in their own version",()=>{
 const {comparePayloads,decideSharedSync}=require("./syncLogic");
 const state=require("./model").syncStatePlaces(createInitialState());
 const changed={...state,dailyPhotos:{"2026-12-27/함께":{id:"s",note:"",place:"서울 성수동"}}};
 for(const remoteVersion of [7,8,9,10])for(const baseVersion of [null,7,8,9,10]){
  const remote={revision:2,payload:syncPayload(state,remoteVersion)};
  const base=baseVersion&&{revision:2,payload:syncPayload(state,baseVersion)};
  const compare=local=>{
   const {compareLocal,compareBase}=comparePayloads(local,syncPayload(local),remote,base);
   return decideSharedSync(compareLocal,remote,compareBase);
  };
  assert.equal(compare(state),"same");
  assert.equal(compare(changed),base?"push":"choose");
 }
});

test("both generations of untouched sample itineraries can pull without overwriting shared trips",()=>{
 const {isPristine}=require("./syncLogic");
 const {syncStatePlaces}=require("./model");
 for (const previousSample of [true,false]){
  const state=syncStatePlaces(createInitialState({previousSample}));
  assert.equal(isPristine(state),true);
  state.destinations[0].days[0].items[0].memo="사용자 메모";
  assert.equal(isPristine(state),false);
 }
});

test("queued local writes skip stale snapshots when latestData has already advanced", async () => {
 const source = require("node:fs").readFileSync(require.resolve("./Planner.js"), "utf8").replace(/\r\n/g, "\n");
 const start = source.indexOf("    queue.current = queue.current.then(async () => {\n      if (data !== latestData.current) return;");
 const end = source.indexOf('    }).catch(() => N("기기에 저장하지 못했어요.');
 assert.ok(start > 0 && end > start);
 const body = source.slice(start, end) + "    });";
 const base = require("./model").syncStatePlaces(createInitialState());
 const stale = structuredClone(base);
 const merged = structuredClone(base);
 merged.destinations[0].name = "병합된 최신 상태";
 let release;
 const queue = { current: new Promise(r => { release = r; }) };
 const writes = [];
 const runEffect = new Function(
  "data", "key", "footprintsBackupKey", "queue", "commonStored", "latestData", "externalRef", "setData", "AsyncStorage",
  "syncStatePlaces", "validateState", "repairState", "syncPayload", "mergeTab", "saveLocal", "unpackLocal",
  body
 );
 runEffect(
  stale, "key", "fpKey", queue, { current: merged }, { current: merged }, { current: null }, () => assert.fail("must not setData"),
  { getItem: async () => JSON.stringify(merged), setItem: async (k, v) => writes.push([k, JSON.parse(v)]) },
  require("./model").syncStatePlaces, require("./backup").validateState, require("./backup").repairState,
  syncPayload, tabMerger(), () => assert.fail("must not save"), unpackLocal
 );
 release();
 await queue.current;
 assert.equal(writes.length, 0);
});

test("two photos in one slot survive repair and lock out apps that would drop the second one",()=>{
 const {isLegacyPayload,comparePayloads,decideSharedSync}=require("./syncLogic");
 const base=require('./model').syncStatePlaces(require('./seed').createInitialState()),slot='2026-05-01/세현';
 const one={...base,dailyPhotos:{[slot]:{id:'x1',note:''}}},two={...base,dailyPhotos:{...one.dailyPhotos,[slot+'/y1']:{id:'y1',note:'B'}}};
 assert.equal(JSON.parse(syncPayload(one)).version,10);
 const payload=syncPayload(two);
 assert.equal(JSON.parse(payload).version,11);
 assert.deepEqual(readPayload(payload,base.selectedId).dailyPhotos,two.dailyPhotos);
 assert.equal(isLegacyPayload(payload),false);
 // 버전이 달라져도 내용이 같으면 변경으로 보지 않고, 한 장을 지운 것은 이 기기의 변경으로 본다.
 for(const [state,remote,baseState,expected] of [[two,two,two,'same'],[one,two,two,'push'],[two,two,one,'same'],[two,one,one,'push'],[one,two,one,'pull']]){
  const local=syncPayload(state),r={revision:2,payload:syncPayload(remote)};
  const {compareLocal,compareBase}=comparePayloads(state,local,r,{revision:remote===baseState?2:1,payload:syncPayload(baseState)});
  assert.equal(decideSharedSync(compareLocal,r,compareBase),expected);
 }
});

test("a save from an app that cannot see second photos is not taken as deleting them",()=>{
 const {repairState}=require("./backup");
 const plain=require('./model').syncStatePlaces(createInitialState()),slot='2026-05-01/세현',X={id:'x1',note:''},Y={id:'y1',note:'B'};
 const two={...plain,dailyPhotos:{[slot]:X,[slot+'/y1']:Y}},edited={...plain,dailyPhotos:{[slot]:{...X,note:'수정'}}};
 // 구버전 탭은 두 번째 사진도 표시도 남기지 않는다.
 const old=unpackLocal(JSON.stringify(edited),two);
 assert.equal(old.repaired,true);
 assert.deepEqual(old.state.dailyPhotos,{[slot]:{...X,note:'수정'},[slot+'/y1']:Y});
 // 새 앱이 지웠거나 다른 칸으로 옮긴 것은 그대로 따른다.
 for(const dailyPhotos of [{[slot]:X},{},{[slot]:X,'2026-05-01/장금':Y}]){
  const read=unpackLocal(packLocal({...plain,dailyPhotos}),two);
  assert.deepEqual([read.repaired,read.state.dailyPhotos],[false,dailyPhotos]);
 }
 assert.deepEqual(unpackLocal(packLocal(two),null).state,unpackLocal(JSON.stringify(two),null).state);
 // 새 앱에서 지운 뒤 구버전 탭이 저장했으면, 따로 적어 둔 목록에도 없으므로 되살리지 않는다.
 const reopen=(last,raw)=>unpackLocal(raw,JSON.parse(packExtras(last))).state.dailyPhotos;
 assert.deepEqual(reopen({...plain,dailyPhotos:{[slot]:X}},JSON.stringify(edited)),edited.dailyPhotos);
 assert.deepEqual(reopen(two,JSON.stringify(edited)),old.state.dailyPhotos);
 // 표시는 어떤 버전의 앱이 읽어도 사진으로 남지 않아야 한다.
 assert.deepEqual(repairState(JSON.parse(packLocal(two))).dailyPhotos,two.dailyPhotos);
 assert.equal(packLocal(plain),JSON.stringify(plain));
});
test("a storage event from an old tab puts the second photo back once",async()=>{
 const source=require('node:fs').readFileSync(require.resolve('./Planner.js'),'utf8');
 const plain=require('./model').syncStatePlaces(createInitialState()),slot='2026-05-01/세현',X={id:'x1',note:''},Y={id:'y1',note:'B'};
 const two={...plain,dailyPhotos:{[slot]:X,[slot+'/y1']:Y}},writes=[],off={current:false},queue={current:Promise.resolve()},latestData={current:two};
 const build=new Function('key','queue','commonStored','latestData','formRef','visitEditingRef','dailyEditingRef','pendingExternal','setData','AsyncStorage','N','mergeTab','externalRef','syncPayload','saveLocal','unpackLocal',
 source.slice(source.indexOf('    const onStorage ='),source.indexOf('    window.addEventListener("storage"'))+';return onStorage');
 const handler=build('key',queue,{current:two},latestData,{current:null},off,off,{current:null},()=>{},null,m=>assert.fail(m),tabMerger(),{current:null},syncPayload,async s=>{writes.push(packLocal(s))},unpackLocal);
 handler({key:'key',newValue:JSON.stringify({...plain,dailyPhotos:{[slot]:X}})});await queue.current;
 assert.deepEqual(latestData.current.dailyPhotos,two.dailyPhotos);
 assert.equal(writes.length,1);
 // 되돌려 쓴 저장본을 다른 새 탭이 받아도 다시 쓰지 않는다.
 handler({key:'key',newValue:writes[0]});await queue.current;
 assert.equal(writes.length,1);
 // 새 앱이 지운 것은 지운 대로 둔다.
 handler({key:'key',newValue:packLocal({...plain,dailyPhotos:{[slot]:X}})});await queue.current;
 assert.deepEqual(latestData.current.dailyPhotos,{[slot]:X});
 // 편집 중이라 미뤄 둔 삭제도 뒤이은 구버전 저장 때문에 되살아나지 않는다.
 const pending={current:null},editing={current:true};
 const held=build('key',queue,{current:two},{current:two},{current:null},off,editing,pending,()=>{},null,m=>assert.fail(m),tabMerger(),{current:null},syncPayload,()=>assert.fail('must not save'),unpackLocal);
 held({key:'key',newValue:packLocal({...plain,dailyPhotos:{[slot]:X}})});held({key:'key',newValue:JSON.stringify({...plain,dailyPhotos:{[slot]:X}})});
 assert.deepEqual(pending.current.value.dailyPhotos,{[slot]:X});
});

test("comments written back by an old tab are replaced with the last known ones",()=>{
 const plain=require('./model').syncStatePlaces(createInitialState()),slot='2026-05-01/세현';
 const said=id=>({id,by:'세현',text:id,at:1});
 const last={...plain,dailyPhotos:{[slot]:{id:'x1',note:''},[slot+'/y1']:{id:'y1',note:''}},photoComments:{x1:[said('new')],y1:[said('second')]}};
 // 구버전 탭은 옛 댓글을 그대로 두고 두 번째 사진 표시만 남긴다.
 const old=JSON.stringify({...last,photoComments:{x1:[said('stale')]},dailyPhotos:{...last.dailyPhotos,'extra-slots':{}}});
 const read=unpackLocal(old,last);
 assert.deepEqual([read.repaired,read.state.photoComments],[true,last.photoComments]);
 // 마지막에 댓글이 없었으면 옛 댓글을 되살리지 않는다.
 const none={...last};delete none.photoComments;
 assert.equal('photoComments' in unpackLocal(old,none).state,false);
 // 구버전 탭에서 지운 사진의 댓글은 따라 지운다.
 const dropped=unpackLocal(JSON.stringify({...last,dailyPhotos:{[slot]:{id:'x1',note:''},'extra-slots':{}}}),last);
 assert.deepEqual(dropped.state.photoComments,{x1:[said('new')]});
 // 새 앱의 저장본은 댓글 삭제까지 그대로 따른다.
 const deleted=unpackLocal(packLocal(none),last);
 assert.deepEqual([deleted.repaired,'photoComments' in deleted.state],[false,false]);
 // 다시 열 때는 따로 적어 둔 값을 쓰고, 그것이 없으면 저장본을 둔다.
 const side={dailyPhotos:JSON.parse(packExtras(last)).dailyPhotos,photoComments:JSON.parse(JSON.stringify(last.photoComments))};
 assert.deepEqual(unpackLocal(old,side).state.photoComments,last.photoComments);
 assert.deepEqual(unpackLocal(old,{photoComments:null}).state.photoComments,{x1:[said('stale')]});
 // 두 번째 사진 표시까지 없는 더 옛 저장본도 사진과 댓글을 함께 되돌린다.
 const older=unpackLocal(JSON.stringify({...plain,dailyPhotos:{[slot]:{id:'x1',note:''}}}),side);
 assert.deepEqual(older.state.photoComments,last.photoComments);
});

test("a new comment is not lost when the cloud holds an older format or an old tab drops editOf",()=>{
 const {comparePayloads,decideSharedSync}=require("./syncLogic"),slot='2026-05-01/세현',comments={p1:[{id:'x',by:'세현',text:'hi',at:1}]};
 const plain=require('./model').syncStatePlaces(createInitialState());
 const base={...plain,dailyPhotos:{[slot]:{id:'p1',note:''}}},local={...base,photoComments:comments},remote={...base,dailyPhotos:{[slot]:{id:'p1',note:'B'}}};
 const r={revision:2,payload:syncPayload(remote,9)};
 const {compareLocal,compareBase}=comparePayloads(local,syncPayload(local),r,{revision:1,payload:syncPayload(base,9)});
 assert.equal(decideSharedSync(compareLocal,r,compareBase),'conflict');
 const edited={...plain,dailyPhotos:{[slot]:{id:'e1',editOf:'p1',note:''}},photoComments:comments};
 const raw=JSON.stringify({...plain,dailyPhotos:{[slot]:{id:'e1',note:'수정'}}}),old=unpackLocal(raw,edited).state;
 // 앱을 닫아 둔 사이였다면 따로 적어 둔 것만으로 되찾는다.
 const reopened=unpackLocal(raw,{...JSON.parse(packExtras(edited)),photoComments:comments}).state;
 assert.deepEqual([reopened.photoComments,reopened.dailyPhotos[slot].editOf],[comments,'p1']);
 const {state}=require('./mergeState').mergeStates(edited,edited,old);
 assert.deepEqual([state.photoComments,state.dailyPhotos[slot]],[comments,{id:'e1',note:'수정',editOf:'p1'}]);
});
test("clearing a card photo on the untouched sample is still a change to share", () => {
  const { createInitialState } = require("./seed");
  const { syncStatePlaces, savedPlaces, setPlaceCover } = require("./model");
  const { isPristine, decideSharedSync, syncPayload, readPayload } = require("./syncLogic");
  const start = syncStatePlaces(createInitialState());
  const trip = start.destinations.find(t => savedPlaces(t).length);
  const key = savedPlaces(trip)[0].savedPlaceKey;
  const withCover = (state, cover) => ({ ...state, destinations: state.destinations.map(t => t.id === trip.id ? setPlaceCover(t, key, cover) : t) });
  const cleared = withCover(withCover(start, "file:abc"), "");
  assert.equal(isPristine(start), true);
  assert.equal(isPristine(cleared), false);
  const kept = readPayload(syncPayload(cleared), trip.id).destinations.find(t => t.id === trip.id);
  assert.equal(savedPlaces(kept)[0].cover, "auto");
});
