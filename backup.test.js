const test=require("node:test"),assert=require("node:assert/strict");
const {createInitialState}=require("./seed");
const {syncStatePlaces}=require("./model");
const {validateState,repairState}=require("./backup");

test("undated footprint trips remain readable after repairing invalid detail fields", () => {
  const state = createInitialState();
  const trip = state.destinations[0];
  trip.basic.travelDate = true;
  trip.days[0].transfers = [null, {fromId:"a",toId:"b",minutes:5}];
  trip.ledger.day1 = [null, {id:"fee",amount:3000}];
  trip.candidates.toString = [{id:"p",name:"산책길"}];
  assert.throws(() => validateState(state));
  const fixed = validateState(repairState(state)).destinations[0];
  const {total, savedPlaces} = require("./model");
  assert.equal(fixed.basic.travelDate, "");
  assert.equal(fixed.days[0].transfers[0].minutes, 5);
  assert.equal(total(fixed), 3000);
  assert.equal(savedPlaces(fixed).find(x => x.id === "p").type, "관광");
});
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

test("repairState normalizes numeric visit dates, non-string notes, invalid spots, and duplicate visit ids", () => {
  const initial = createInitialState();
  const damaged = {
    ...initial,
    visitedCities: ["전남:구례군", 123, ""],
    visitedCityMeta: {
      "전남:구례군": {
        visits: [
          { id: "dup", date: 20241101, endDate: { bad: true }, note: 99, spots: ["화엄사", null, 42, { bad: 1 }] },
          { id: "dup", date: "2024-11-02", spots: "not-an-array" },
        ],
      },
    },
  };
  const fixed = repairState(damaged);
  assert.deepEqual(fixed.visitedCities, ["전남:구례군"]);
  const visits = fixed.visitedCityMeta["전남:구례군"].visits;
  assert.equal(visits.length, 2);
  assert.equal(typeof visits[0].date, "string");
  assert.equal(visits[0].date, "20241101");
  assert.equal(visits[0].endDate, undefined);
  assert.equal(visits[0].note, "99");
  assert.deepEqual(visits[0].spots, ["화엄사", "42"]);
  assert.notEqual(visits[0].id, visits[1].id);
  assert.equal(visits[1].spots, undefined);
});

test("잘못된 카드 사진 값만 지우고 올바른 값은 그대로 둔다", () => {
  const places = ["album:a1", "file:B2", "file:", "file:../x", "other:a", 5, { id: "x" }, null].map((cover, i) => ({ id: "p" + i, name: "장소", cover }));
  const fixed = repairState({ destinations: [{ id: "t", name: "여행", candidates: { places } }] }).destinations[0].candidates.places;
  assert.deepEqual(fixed.map(x => x.cover), ["album:a1", "file:B2", undefined, undefined, undefined, undefined, undefined, undefined]);
});
