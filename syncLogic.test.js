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
