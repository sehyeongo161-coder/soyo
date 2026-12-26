const test=require("node:test"),assert=require("node:assert/strict");
const {createInitialState}=require("./seed");
const {syncStatePlaces}=require("./model");
const {validateState,repairState}=require("./backup");
test("a healthy itinerary survives repair and a saved round trip unchanged",()=>{
 const state=syncStatePlaces(createInitialState());
 state.destinations[0].notes="휴대폰에서도 보일 메모";
 state.destinations[0].ledger.day1.push({id:"cost",title:"식사",amount:30000});
 assert.deepEqual(validateState(repairState(JSON.parse(JSON.stringify(state)))),state);
});
test("reject malformed data before replacing local state and restore valid selection",()=>{
 const state=createInitialState();
 assert.throws(()=>validateState({...state,destinations:[]}));
 assert.throws(()=>validateState({...state,destinations:[state.destinations[0],state.destinations[0]]}));
 const invalid=JSON.parse(JSON.stringify(state));
 invalid.destinations[0].days[0].items=[null];
 assert.throws(()=>validateState(invalid));
 assert.equal(validateState({...state,selectedId:"missing"}).selectedId,state.destinations[0].id);
});

test("recovery accepts full snapshots and footprints but rejects corrupt backups",()=>{
 const {recoveryState}=require('./backup');
 const initial=require('./seed').createInitialState();
 assert.deepEqual(recoveryState(JSON.stringify(initial),initial),initial);
 const restored=recoveryState(JSON.stringify({visitedCities:['서울']}),initial);
 assert.deepEqual(restored.visitedCities,['서울']);
 for(const raw of ['null','{}','broken','{"destinations":[]}', '{"visitedCities":[]}'])assert.throws(()=>recoveryState(raw,initial));
});