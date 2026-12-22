const test=require("node:test"),assert=require("node:assert/strict");
const {createInitialState}=require("./seed");
const {syncStatePlaces}=require("./model");
const {encodeBackup,decodeBackup,validateState,backupSummary}=require("./backup");
test("backup preserves every itinerary, candidate, ledger, and checklist exactly",()=>{
 const state=syncStatePlaces(createInitialState());
 state.destinations[0].notes="휴대폰에서도 보일 메모";
 state.destinations[0].ledger.day1.push({id:"cost",title:"식사",amount:30000});
 const restored=decodeBackup(encodeBackup(state));
 assert.deepEqual(restored,state);
 assert.equal(backupSummary(restored).trips,state.destinations.length);
 assert(backupSummary(restored).schedules>0);
});
test("reject malformed backup before replacing local state and restore valid selection",()=>{
 const state=createInitialState();
 assert.throws(()=>decodeBackup("not json"));
 assert.throws(()=>decodeBackup(JSON.stringify(state)));
 assert.throws(()=>validateState({...state,destinations:[]}));
 assert.throws(()=>validateState({...state,destinations:[state.destinations[0],state.destinations[0]]}));
 const invalid=JSON.parse(JSON.stringify(state));
 invalid.destinations[0].days[0].items=[null];
 assert.throws(()=>validateState(invalid));
 assert.equal(validateState({...state,selectedId:"missing"}).selectedId,state.destinations[0].id);
});