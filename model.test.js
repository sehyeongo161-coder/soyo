const test = require("node:test"),
  assert = require("node:assert/strict");
const { dated, offset, create, total, merge } = require("./model");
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
