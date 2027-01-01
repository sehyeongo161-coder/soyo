const test = require("node:test");
const assert = require("node:assert/strict");
const { footprintIndex, provinces, citiesById, regionGroupOf } = require("./footprints");
const { createVisitTrip, create, isOverseasTrip } = require("./model");
test("all Japan prefectures have one map shape and all destinations resolve", () => {
  const { prefectures, prefectureOf, destinations } = require("./japan");
  const shapes = require("./japanPrefectures.json");
  assert.deepEqual(Object.keys(shapes).sort(), [...prefectures].sort());
  assert.equal(prefectures.length, 47);
  for (const name of prefectures) {
    const {d,x,y,bounds:[l,t,r,b]} = shapes[name];
    assert.match(d, /^M[0-9., MZ]+Z$/);
    assert.ok(l<=x && x<=r && t<=y && y<=b && l>=0 && t>=0 && r<=400 && b<=400);
  }
  for (const {city,prefecture} of destinations) assert.equal(prefectureOf(city),prefecture);
});
test("Japan map combines city trips, prefecture marks and dated visits, excluding country-only records", () => {
  const { prefectureStats } = require("./japan");
  const trips = [
    {id:"a", province:"일본",name:"기타큐슈",basic:{travelDate:"2020-01-01"}},
    {id:"b", province:"일본",name:"여름",municipality:"후쿠오카"},
    {id:"c", province:"일본",name:"나고야"},
  ];
  const index = footprintIndex(trips, ["일본:일본","일본:오사카부","일본:대마도"],{
    "일본:후쿠오카":{visits:[{id:"d",date:"2020-01-02"}]},
  });
  const stats = prefectureStats(index.cities);
  assert.equal(stats.후쿠오카현.visited,2);
  assert.equal(stats.후쿠오카현.planned,1);
  assert.equal(stats.아이치현.planned,1);
  assert.equal(stats.오사카부.visits[0].legacyCheck,true);
  assert.equal(stats.나가사키현.visited,1);
  assert.equal(Object.values(stats).filter(s=>s.visited).length,3);
});
test("Japan keeps country visits and separates city trips without counting them twice", () => {
  const trip = {id:"j1", name:"도쿄", province:"일본", scope:"overseas"};
  const custom = {...trip,id:"j2",name:"온천 여행",municipality:"후쿠오카"};
  const index = footprintIndex([trip,custom],["일본:일본","일본:나고야"],{});
  assert.equal(index.areas.일본.trips.length,2);
  assert.equal(index.areas.일본.visits.length,2);
  assert.deepEqual(index.cities["일본:도쿄"].trips,[trip]);
  assert.deepEqual(index.cities["일본:후쿠오카"].trips,[custom]);
  assert.equal(index.cities["일본:나고야"].visited,1);
  assert.equal(createVisitTrip("일본:나고야",{id:"j3"}).municipality,"나고야");
  assert.equal(createVisitTrip("일본:마에바시",{id:"j4"}).name,"마에바시");
});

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

test("deduplicates regular trip matching same date/city, avoids substring false positives, and classifies future visits and non-standard overseas", () => {
  // 1. 일반 여행과 같은 날짜·시군의 수동 방문은 2회로 중복 집계하지 않는다.
  const regular = create("구례", "전남", 2, "구례군");
  regular.basic.travelDate = "2024-11-01";
  regular.basic.status = "여행 완료";
  const sameDay = footprintIndex([regular], ["전남:구례군"], {
    "전남:구례군": { visits: [{ id: "manual-1", date: "2024-11-01" }] },
  });
  assert.equal(sameDay.areas.전남.visited, 1);
  assert.equal(sameDay.cities["전남:구례군"].visited, 1);
  assert.equal(sameDay.cities["전남:구례군"].visits.length, 0);

  // 2. 시군 없는 여행 제목의 부분 문자열("여주인공")을 여주시로 오인하지 않는다.
  const ambig = create("여주인공 테마 여행", "경기", 1);
  const ambigRes = footprintIndex([ambig], [], {});
  assert.equal(ambigRes.areas.경기.planned, 1);
  assert.equal(ambigRes.cities["경기:여주시"], undefined);

  // 3. 미래 날짜 수동 방문은 완료가 아닌 예정으로 집계하고, 기본 인자 없이도 안전하게 동작한다.
  const futureRes = footprintIndex([], ["전남:구례군", "스위스:스위스"], {
    "전남:구례군": { visits: [{ id: "fut", date: "2099-05-01" }] },
    "스위스:스위스": { visits: [{ id: "ch", date: "2024-07-10" }] },
  });
  assert.equal(futureRes.areas.전남.visited, 0);
  assert.equal(futureRes.areas.전남.planned, 1);
  assert.equal(futureRes.areas.전남.visits[0].planned, true);
  assert.ok(futureRes.overseas.includes("스위스"));
  assert.deepEqual(footprintIndex().areas, Object.create(null));
});
test("a trip planned from the footprint card counts as planned, not visited", () => {
  const { createPlannedTrip } = require("./model");
  for (const cityId of ["전남:구례군", "서울:서울", "일본:오사카", "일본:일본", "프랑스:프랑스", "경북:군위군"]) {
    for (const values of [{}, { date: "2999-01-01" }]) {
      const index = footprintIndex([createPlannedTrip(cityId, values)], [], {});
      assert.equal(index.cities[cityId]?.planned, 1, cityId);
      assert.equal(index.cities[cityId].visited, 0, cityId);
    }
  }
});
