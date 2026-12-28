const test = require("node:test");
const assert = require("node:assert/strict");
const { footprintIndex, provinces, citiesById, regionGroupOf } = require("./footprints");
const { createVisitTrip, create, isOverseasTrip } = require("./model");

test("the sticker book covers every map province once in regional order", () => {
  assert.equal(provinces.length, 17);
  assert.deepEqual(new Set(provinces), new Set([...citiesById.values()].map(c => c.province)));
  assert.equal(regionGroupOf("대구"), "경상권");
  assert.equal(regionGroupOf("서울"), "수도권");
});

test("the city and province share history without counting a converted visit twice", () => {
  const city = "전남:구례군";
  const visits = [{ id: "one", date: "2024-11-01" }, { id: "two", note: "시장" }];
  const trip = createVisitTrip(city, visits[0]);
  const planned = create("구례", "전남", 1, "구례군");
  const { areas, cities } = footprintIndex([trip, planned], [city], { [city]: { visits } });
  assert.equal(areas.전남.visited, 2);
  assert.equal(areas.전남.planned, 1);
  assert.deepEqual(areas.전남, cities[city]);
  assert.equal(cities[city].visits[0].id, "two");
  assert.equal(cities[city].trips[0], trip);
});

test("legacy checks, multiple cities and province-only trips retain their scope", () => {
  const { areas, cities } = footprintIndex([create("봄 나들이", "경기", 1)],
    ["경기:수원시", "경기:수원시", "경기:양평군"], { "경기:양평군": { date: "2024-03-07" } });
  assert.equal(areas.경기.visited, 2);
  assert.equal(areas.경기.planned, 1);
  assert.equal(cities["경기:수원시"].visits[0].legacyCheck, true);
  assert.equal(cities["경기:양평군"].planned, 0);
  assert.equal(footprintIndex([], [], {}).areas.경기, undefined);
});

test("metro and overseas visits share the same counters and keep the right scope", () => {
  const trip = createVisitTrip("일본:일본", { id: "jp", date: "2024-12-03" });
  assert.equal(trip.scope, "overseas");
  assert.ok(isOverseasTrip(trip));
  const data = footprintIndex([trip, create("주말", "대구", 1)], ["대구:대구"], {});
  assert.equal(data.areas.일본.visited, 1);
  assert.equal(data.cities["대구:대구"].planned, 1);
  assert.equal(data.areas.대구.visited, 1);
  assert.ok(data.overseas.includes("일본"));
});
