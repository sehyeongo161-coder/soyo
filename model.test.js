const test = require("node:test"),
  assert = require("node:assert/strict");
const { dated, offset, create, total, merge, reorderDay } = require("./model");
const { routeFor } = require("./route");
const { createInitialState } = require("./seed");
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
