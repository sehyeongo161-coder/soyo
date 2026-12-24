const test=require("node:test"),assert=require("node:assert/strict");
const {createInitialState}=require("./seed");
const {syncPayload,readPayload,recordValue,decideSync}=require("./syncLogic");
test("sync payload ignores local active trip and keeps all travel records",()=>{
 const state=createInitialState();
 const payload=syncPayload(state);
 assert.equal(syncPayload({...state,selectedId:state.destinations[1].id}),payload);
 assert.deepEqual(readPayload(payload,state.selectedId),state);
 assert.deepEqual(recordValue({schema:1,revision:1,payload}),{revision:1,payload});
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
 assert.equal(payload.version,8);
 assert.deepEqual(payload.visitedCities,["서울:서울"]);
 assert.deepEqual(payload.visitedCityMeta["서울:서울"].visits[0].spots,["롯데월드"]);
 assert.equal(readPayload(syncPayload(metaOnly),metaOnly.selectedId).version,7);
});

test("access errors ask for the shared password and sign-in errors never leak details",()=>{
 const {isAccessError,signInMessage}=require("./syncLogic");
 assert.ok(isAccessError({code:"permission-denied"}));assert.ok(isAccessError({code:"unauthenticated"}));assert.ok(isAccessError({code:"auth/user-token-expired"}));
 assert.equal(isAccessError({code:"unavailable"}),false);assert.equal(isAccessError(Error("concurrent-sync")),false);
 assert.match(signInMessage({code:"auth/invalid-credential"}),/맞지 않아요/);
 assert.match(signInMessage({code:"auth/too-many-requests"}),/잠시 막혔어요/);
 assert.equal(signInMessage({code:"x",message:"secret"}).includes("secret"),false);
});
