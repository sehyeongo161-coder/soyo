const test = require("node:test"), assert = require("node:assert/strict");
const { photoRoute, photoPlaces, spotKey, landmarkName, distanceKm, distanceText } = require("./routeStops");
const { repairState } = require("./backup");
const { assignPhotoPlace } = require("./routeStops");
test("선택한 사진의 일차만 바꾸고 GPS와 지정 장소를 유지하며 자동 분류로 복귀한다", () => {
  const { assignPhotoDay } = require("./routeStops");
  const t = nearby([shot("a", "09:00", { gps: B, stop: "i1", owner: "세현" }),
    shot("b", "10:00", { stop: "saved:places:b", day: 0 }), shot("c", "11:00")]);
  const original = t.photos;
  const ids = ["a", "b", "deleted"];
  t.photos = assignPhotoDay(t, ids, 2);
  assert.equal(original[0].day, undefined);
  assert.equal(t.photos[2], original[2]);
  assert.deepEqual(t.photos[0], { ...original[0], day: 2 });
  assert.equal(photoPlaces(t, 2, "i1").find(x => x.itemIds?.includes("i1")).name, "사성암");
  assert.deepEqual(names(photoRoute(t, "전체", 2)[0]), [["사성암", ["a"], false], ["작은 카페", ["b"], false]]);
  assert.equal(assignPhotoDay(t, ids, 3), t.photos);
  t.photos = assignPhotoDay(t, ids, 0);
  assert.equal(photoRoute(t, "전체", 0)[0].stops.length, 2);
  t.photos = assignPhotoDay(t, ids, undefined);
  assert.equal(photoRoute(t, "전체", 2).length, 0);
  assert.equal(photoRoute(t, "전체", 1)[0].stops[0].photos[0].id, "a");
});

test("여러 장 장소 지정과 자동 복귀는 선택한 사진의 장소만 바꾼다", () => {
  const t = nearby([shot("a", "08:00", { gps: A }), shot("b", "08:01"), shot("c", "08:02", { gps: A })]);
  const original = t.photos;
  t.photos = assignPhotoPlace(t.photos, ["a", "b", "deleted"], "saved:places:b");
  assert.equal(t.photos[2], original[2]);
  assert.equal(t.photos[0].gps, A);
  assert.deepEqual(names(photoRoute(t)[0]), [["작은 카페", ["a", "b"], false], ["사성암", ["c"], false]]);
  t.photos = assignPhotoPlace(t.photos, ["a", "b"], undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(t.photos)), original);
  assert.deepEqual(photoRoute(t)[0].unplaced.map(p => p.id), ["b"]);
});
const item = (id, time, place, position, type = "관광") => ({ id, time, place, type, ...(position ? { position } : {}) });
const A = [35.18, 127.48], B = [35.258, 127.498];
const trip = photos => ({
  id: "t", name: "여행", basic: { travelDate: "2026-05-01" }, photos,
  days: [{ items: [item("i1", "10:00", "사성암", A), item("mv", "11:30", "버스", null, "이동"), item("i2", "13:00", "화엄사", B)] }, { items: [] }],
});
const shot = (id, time, extra) => ({ id, addedAt: 1, ...(time ? { takenAt: "2026-05-01T" + time + ":00" } : { savedAt: "2026-05-01T09:00:00" }), ...extra });
const names = section => section.stops.map(s => [s.name, s.photos.map(p => p.id), s.guess]);

test("photos become stops in the order they were taken", () => {
  const [day] = photoRoute(trip([
    shot("c", "14:00", { gps: B }), shot("a", "10:10", { gps: [35.1801, 127.4801] }), shot("b", "10:20", { gps: A }),
    shot("d", "16:00", { gps: [35.3, 127.6] }), shot("e", "16:05", { gps: [35.3005, 127.6] }), shot("f", "18:00", { gps: A }),
  ]), "전체", "all");
  // 가까운 사진은 한 지점이고, 다시 들른 곳은 새 지점이다.
  assert.deepEqual(names(day), [["사성암", ["a", "b"], false], ["화엄사", ["c"], false], ["", ["d"], false], ["", ["e"], false], ["사성암", ["f"], false]]);
  assert.equal(day.stops[0].km, null);
  assert.ok(Math.abs(day.stops[1].km - distanceKm([35.1801, 127.4801], B)) < 0.001);
});

test("장소 고르기는 사진 찍은 곳에서 가까운 순이고 위치 없는 장소는 뒤에 둔다", () => {
  const { nearestFirst } = require("./routeStops");
  const places = [{ key: "x", p: null }, { key: "far", p: B }, { key: "y", p: null }, { key: "near", p: A }];
  assert.deepEqual(nearestFirst(places, [35.181, 127.481]).map(x => x.key), ["near", "far", "x", "y"]);
  assert.deepEqual(nearestFirst(places, undefined).map(x => x.key), ["x", "far", "y", "near"]);
});

test("위치 없는 사진은 한 시간 안에 찍은 가장 가까운 사진의 위치를 빌려 정렬한다", () => {
  const { NO_PLACE, photoReference } = require("./routeStops");
  const t = trip([shot("a", "10:00", { gps: A }), shot("b", "11:00", { gps: B }), shot("k", "10:41", { gps: [35.5, 127.9], stop: NO_PLACE })]);
  const ref = (...photos) => photoReference(t, photos);
  assert.deepEqual(ref(shot("x", "10:20")), { gps: A, borrowed: true });
  assert.deepEqual(ref(shot("x", "10:40")), { gps: B, borrowed: true });
  assert.deepEqual(ref(shot("x", "12:00")), { gps: B, borrowed: true });
  // 너무 떨어진 시각, 다른 날, 시각을 모르는 사진은 빌리지 않는다.
  for (const photo of [shot("x", "12:01"), shot("x", "", { takenAt: "2026-05-02T10:00:00" }), shot("x", "")]) assert.deepEqual(ref(photo), { gps: null, borrowed: false });
  // 고른 사진 중에 위치가 있으면 그것이 먼저다.
  assert.deepEqual(ref(shot("x", "10:59"), t.photos[0]), { gps: A, borrowed: false });
});

test("장소 없음을 고른 사진은 짐작하지 않고 경로 맨 끝 여행 조각에 모은다", () => {
  const { NO_PLACE, assignedPhotoPlace, itineraryCovers, resolveRouteTarget } = require("./routeStops");
  const t = trip([shot("a", "10:10", { gps: A }), shot("k1", "10:20", { gps: A, owner: "장금" }), shot("u", "08:00"), shot("k2", "", { day: 2, owner: "세현" })]);
  t.photos = assignPhotoPlace(t.photos, ["k1", "k2"], NO_PLACE);
  const ids = (owner, view) => photoRoute(t, owner, view).map(s => [s.label === "여행 조각", s.stops.flatMap(x => x.photos.map(p => p.id)), s.unplaced.map(p => p.id)]);
  // 여행 조각만 있는 2일차는 빈 칸으로 남지 않는다.
  assert.deepEqual(ids(), [[false, ["a"], ["u"]], [true, [], ["k1", "k2"]]]);
  assert.deepEqual(ids("전체", 2), [[true, [], ["k2"]]]);
  assert.deepEqual(ids("세현"), [[true, [], ["k2"]]]);
  assert.equal(assignedPhotoPlace(t, 1, NO_PLACE).name, "장소 없음");
  // 일정 카드의 대표 사진으로도 쓰지 않는다.
  t.photos = t.photos.filter(p => p.id !== "a");
  assert.equal(itineraryCovers(t, 1).get("i1"), undefined);
  assert.equal(resolveRouteTarget(photoRoute(t), { kind: "unplaced", sectionKey: "없음", photoId: "k2" }).section.keepsake, true);
  // 저장하고 되살려도 남고, 자동으로 찾기로 되돌릴 수 있다.
  const kept = repairState({ destinations: [t] }).destinations[0].photos;
  assert.deepEqual(kept.map(p => p.stop), t.photos.map(p => p.stop));
  t.photos = assignPhotoPlace(t.photos, ["k1", "k2"], undefined);
  assert.equal(photoRoute(t).some(s => s.keepsake), false);
  assert.equal(photoRoute(t)[0].stops[0].photos[0].id, "k1");
});

test("경로는 일정 순서를 따르고 일정에 없는 곳은 앞에 찍은 지점 뒤에 둔다", () => {
  const C = [35.3, 127.6], D = [35.4, 127.7];
  const t = trip([shot("d", "08:00", { gps: D }), shot("b", "09:00", { gps: B }), shot("c", "10:00", { gps: C }), shot("a", "11:00", { gps: A }), shot("b2", "12:30", { gps: B })]);
  const order = () => photoRoute(t)[0].stops.map(s => s.photos[0].id);
  // 화엄사를 먼저 찍었어도 일정은 사성암이 먼저다. 다시 들른 화엄사(b2)는 일정에 한 번뿐이라 사성암을 따라간다.
  assert.deepEqual(order(), ["d", "a", "b2", "b", "c"]);
  // 이동 거리도 바뀐 순서로 잰다.
  const { stops } = photoRoute(t)[0];
  assert.equal(stops[0].km, null);
  assert.ok(Math.abs(stops[4].km - distanceKm(B, C)) < 0.001);
  // 일정을 옮기면 경로도 바로 바뀌고, 두 번 넣으면 두 번째 방문도 제자리에 놓인다.
  t.days[0].items.reverse();
  assert.deepEqual(order(), ["d", "b", "c", "a", "b2"]);
  t.days[0].items = [item("x1", "", "화엄사", B), item("x2", "", "사성암", A)].map((x, i) => ({ ...x, savedPlaceKey: "places:" + i }));
  t.candidates = { places: [{ id: "0", name: "화엄사", position: B }, { id: "1", name: "사성암", position: A }] };
  assert.deepEqual(order(), ["d", "b", "c", "a", "b2"]);
  t.days[0].items.push({ ...t.days[0].items[0], id: "x3" });
  assert.deepEqual(order(), ["d", "b", "c", "a", "b2"]);
  t.days[0].items.reverse();
  t.days[0].items.splice(1, 0, t.days[0].items.pop());
  assert.deepEqual(order(), ["d", "b", "c", "b2", "a"]);
  // 일정이 없으면 찍은 순서다.
  t.days[0].items = [];
  assert.deepEqual(order(), ["d", "b", "c", "a", "b2"]);
});

test("구형 일정 번호가 겹치면 같은 일차에서만 찾는다", () => {
  const t = trip([shot("a", "09:00", { stop: "i1" }), shot("b", "10:00", { stop: "i1", day: 0 })]);
  t.days[1].items.push(item("i1", "10:00", "다른 곳", B));
  assert.equal(photoRoute(t, "전체", 1)[0].stops[0].name, "사성암");
  assert.equal(photoRoute(t, "전체", 0)[0].unplaced.length, 1);
  assert.deepEqual(photoPlaces(t, 0, "i1"), []);
});

test("다중 선택은 보이는 사진만 집계하고 자동 일차와 수동 지정을 구별한다", () => {
  const { groupPhotos, photoSelection } = require("./photos");
  const t = trip([shot("a", "09:00"), shot("b", "10:00", { day: 1 }), shot("c", "11:00", { day: 2 })]);
  t.basic = {};
  const ids = new Set(["a", "b", "c", "deleted"]);
  assert.deepEqual(photoSelection(groupPhotos(t, "전체", 1), ids), { chosen: t.photos.slice(0, 2), day: 1, assigned: null });
  assert.equal(photoSelection(groupPhotos(t), ids).day, 0);
  assert.equal(photoSelection(groupPhotos(t), new Set(["a"])).assigned, undefined);
});

test("시작일 없는 앨범에서 300장 선택 시 촬영일을 다시 읽지 않는다", () => {
  const { groupPhotos, photoSelection, albumStart } = require("./photos");
  let reads = 0;
  const t = trip(Array.from({ length: 300 }, (_, i) => ({
    id: String(i), addedAt: i + 1, get takenAt() { reads++; return i ? "2026-05-01T09:00:00" : "2026-05-05T09:00:00"; },
  })));
  t.basic = {};
  assert.equal(albumStart(t), "2026-05-01");
  const groups = groupPhotos(t);
  reads = 0;
  const selected = photoSelection(groups, new Set(t.photos.map(p => p.id)));
  assert.equal(selected.chosen.length, 300);
  assert.equal(selected.day, 0);
  assert.equal(reads, 0);
});

test("앨범의 시간대 경계와 자정, 시간 미상, 날짜별 필터를 지킨다", () => {
  const { albumGroups } = require("./photos");
  const times = ["00:00", "05:59", "06:00", "10:59", "11:00", "16:59", "17:00", "20:59", "21:00", "23:59", ""];
  const t = trip(times.map((time, i) => shot(String(i), time, { owner: "세현" })).reverse());
  t.photos.push(shot("other", "08:00", { day: 2, owner: "장금" }));
  const [g] = albumGroups(t, "세현", 1);
  assert.deepEqual(g.periods.map(p => p.label), ["밤 00:00~05:59", "아침 06:00~10:59", "낮 11:00~16:59", "저녁 17:00~20:59", "밤 21:00~23:59", "시간 미상"]);
  assert.deepEqual(g.photos.map(p => p.id), times.map((_, i) => String(i)));
  assert.equal(albumGroups(t, "세현", 2).length, 0);
  assert.deepEqual(albumGroups(t, "전체", 2)[0].periods.map(p => p.label), ["아침 08:00"]);
});

test("다른 날짜에서 옮긴 사진도 앨범에서는 시각순이고 경로는 촬영 순서를 유지한다", () => {
  const { albumGroups, groupPhotos } = require("./photos");
  const t = trip([shot("a", "10:00"), shot("b", "09:00", { day: 1, takenAt: "2026-05-02T09:00:00" })]);
  assert.deepEqual(albumGroups(t)[0].photos.map(p => p.id), ["b", "a"]);
  assert.deepEqual(groupPhotos(t)[0].photos.map(p => p.id), ["a", "b"]);
});

test("여행 사진 전체 모아보기는 시간대 안에서 세현, 장금, 미분류 순으로 나눈다", () => {
  const { ownerSections } = require("./photos");
  const { stopPrints } = require("./routeStops");
  const list = [
    shot("j1", "09:00", { owner: "장금" }),
    shot("s1", "09:05", { owner: "세현" }),
    shot("u1", "09:10"),
    shot("j2", "09:15", { owner: "장금" }),
    shot("s2", "09:20", { owner: "세현" }),
  ];
  const sections = ownerSections(list);
  assert.deepEqual(sections.map(s => [s.label, s.photos.map(p => p.id)]), [
    ["세현", ["s1", "s2"]],
    ["장금", ["j1", "j2"]],
    ["미분류", ["u1"]],
  ]);
  assert.deepEqual(ownerSections([shot("j1", "09:00", { owner: "장금" })]).map(s => s.label), ["장금"]);
  const prints = photos => stopPrints(photos).map(x => [x.owner, x.photos.map(p => p.id)]);
  // 둘이 섞인 지점은 두 묶음이 되고, 먼저 나오는 사진의 주인이 앞에 온다.
  assert.deepEqual(prints(list), [["장금", ["j1", "j2"]], ["세현", ["s1", "s2"]]]);
  assert.deepEqual(prints([list[1], list[0], list[3]]), [["세현", ["s1"]], ["장금", ["j1", "j2"]]]);
  assert.deepEqual(prints([list[2], list[0], list[1]]), [["장금", ["j1"]], ["세현", ["s1"]]]);
  assert.deepEqual(prints([list[0]]), [["장금", ["j1"]]]);
  assert.deepEqual(prints([list[1], list[2]]), [["세현", ["s1", "u1"]]]);
  assert.deepEqual(prints([list[2]]), [["", ["u1"]]]);
});

test("사진 장소 선택은 일차와 무관하게 장소 탭만 표시하고 예전 지정은 유지한다", () => {
  const { assignedPhotoPlace } = require("./routeStops");
  const t = nearby([shot("p", "10:00", { stop: "i2" })]);
  t.candidates.cafes = [{ id: "legacy", name: "찻집" }];
  for (const day of [0, 1, 2]) {
    const choices = photoPlaces(t, day, "i2");
    assert.deepEqual(choices.map(x => x.name), ["사성암", "작은 카페", "손으로 적은 곳", "찻집"]);
    assert.equal(choices[3].category, "카페");
    assert.equal(assignedPhotoPlace(t, day, "i2").name, "화엄사");
  }
  assert.equal(assignedPhotoPlace(t, 2, "saved:cafes:legacy").name, "찻집");
  assert.equal(photoRoute(t)[0].stops[0].name, "화엄사");
  assert.deepEqual(photoPlaces(trip([]), 1), []);
});

test("사진 일정 탭은 일차와 시각 순으로 이동을 빼고 이름과 주소를 검색한다", () => {
  const { itineraryPhotoPlaces, filterPhotoPlaces } = require("./routeStops");
  const t = nearby([]);
  t.days[0].items.reverse();
  t.days[1].items = [{ ...item("i3", "", "BOOK Cafe"), address: "구례읍 123" }, item("i4", "9:00", "아침 식사")];
  const places = itineraryPhotoPlaces(t);
  assert.deepEqual(places.map(x => x.name), ["사성암", "화엄사", "아침 식사", "BOOK Cafe"]);
  assert.equal(places[0].key, "saved:places:a");
  assert.equal(places[1].key, "i2");
  assert.equal(places[2].when, "2일차 09:00");
  assert.equal(places[3].when, "2일차");
  assert.equal(places[0].category, "관광");
  for (const query of ["구례 읍123", "bookcAfe"]) assert.deepEqual(filterPhotoPlaces(places, query), [places[3]]);
  assert.deepEqual(filterPhotoPlaces(places, "버스"), []);
  const saved = photoPlaces(t);
  assert.deepEqual(filterPhotoPlaces(saved, "작은카페", "관광"), [saved[1]]);
  assert.deepEqual(filterPhotoPlaces(saved, "작은카페", "숙소"), []);
});

test("사진 장소 선택은 저장 장소와 일정의 카테고리 및 부가설명 메모를 유지하고 메모로도 검색한다", () => {
  const { itineraryPhotoPlaces, filterPhotoPlaces } = require("./routeStops");
  const t = nearby([]);
  t.candidates.places[0].memo = "셔틀 타고 올라가는 전망 맛집";
  const hwa = t.days[0].items.find(x => x.place === "화엄사");
  hwa.type = "카페";
  hwa.memo = "창가 자리 뷰 최고";
  const saved = photoPlaces(t);
  assert.equal(saved[0].category, "관광");
  assert.equal(saved[0].memo, "셔틀 타고 올라가는 전망 맛집");
  assert.deepEqual(filterPhotoPlaces(saved, "전망맛집").map(x => x.name), ["사성암"]);
  const sched = itineraryPhotoPlaces(t);
  assert.equal(sched[0].category, "관광");
  assert.equal(sched[0].memo, "셔틀 타고 올라가는 전망 맛집");
  assert.equal(sched[1].category, "카페");
  assert.equal(sched[1].memo, "창가 자리 뷰 최고");
  assert.deepEqual(filterPhotoPlaces(sched, "창가자리").map(x => x.name), ["화엄사"]);
});

test("역과 터미널은 이동 구간과 달리 일정과 사진에서 장소로 고를 수 있다", () => {
  const { itineraryPhotoPlaces } = require("./routeStops");
  const t = nearby([]);
  t.candidates.places.push({ id: "station", type: "교통", name: "구례구역" });
  t.days[0].items.push({ ...item("station", "18:00", "구례구역", B, "교통"), savedPlaceKey: "places:station" });
  assert.equal(photoPlaces(t).find(x => x.name === "구례구역").category, "교통");
  assert.equal(itineraryPhotoPlaces(t).at(-1).key, "saved:places:station");
});

const north = m => [A[0] + m / 111195, A[1]];
function nearby(photos) {
  const t = trip(photos);
  t.days[0].items[0].savedPlaceKey = "places:a";
  t.candidates = { places: [
    { id: "a", name: "사성암", position: A },
    { id: "b", name: "작은 카페", position: north(24) },
    { id: "c", name: "손으로 적은 곳" },
  ] };
  return t;
}
test("사진 일차의 50m 이내 일정이 더 가까운 저장 장소보다 우선하고 일차 변경도 반영한다", () => {
  const { itineraryCovers, photoPlaceStates } = require("./routeStops");
  const t = nearby([shot("x", "09:00", { gps: north(24) })]);
  t.days[1].items.push({ ...item("cafe", "10:00", "작은 카페", north(24)), savedPlaceKey: "places:b" });
  assert.equal(photoPlaceStates(t).get("x").name, "사성암");
  assert.equal(itineraryCovers(t, 1).get("i1"), "x");
  t.photos[0].gps = north(60);
  assert.equal(photoPlaceStates(t).get("x").name, "작은 카페");
  t.photos[0].gps = north(24);
  t.days[0].items.push(item("old", "12:00", "일정에만 있는 곳", north(18)));
  assert.equal(photoRoute(t)[0].stops[0].name, "일정에만 있는 곳");
  t.photos[0].day = 2;
  assert.equal(photoPlaceStates(t).get("x").name, "작은 카페");
});
test("당일 일정이 없으면 가까운 저장 장소 우선, 30m 안이라도 다른 가게는 구분하고 50m 밖이면 자동 연결하지 않는다", () => {
  const t = nearby([0, 20, 73, 75].map((m, i) => shot(String(i), "11:0" + i, { gps: north(m) })));
  t.days[0].items = [];
  assert.deepEqual(names(photoRoute(t)[0]), [
    ["사성암", ["0"], false], ["작은 카페", ["1"], false], ["작은 카페", ["2"], false], ["", ["3"], false],
  ]);
  assert.equal(photoPlaces(t, 1).filter(p => p.name === "사성암").length, 1);
  assert.notEqual(spotKey(north(0)), spotKey(north(31)));
});
test("같은 저장 장소라도 최초 좌표에서 30m 초과 또는 직전 사진과 한 시간 차이면 별도 지점", () => {
  const t = nearby([0, 29, 31, 31].map((m, i) => shot(String(i), ["10:00","10:10","10:20","11:20"][i], { gps: north(-m) })));
  assert.deepEqual(photoRoute(t)[0].stops.map(s => s.photos.length), [2, 1, 1]);
});
test("직접 선택은 GPS와 무관하게 유지되고 자동 전환과 장소 삭제 시 원래 GPS를 쓴다", () => {
  const t = nearby([shot("x", "08:30", { stop: "saved:places:b", gps: A }), shot("y", "09:00", { stop: "saved:places:c" })]);
  assert.deepEqual(names(photoRoute(t)[0]), [["작은 카페", ["x"], false], ["손으로 적은 곳", ["y"], false]]);
  const state = { version: 7, selectedId: "t", destinations: [{ ...t, checklist: [], ledger: {} }] };
  assert.deepEqual(repairState(state).destinations[0].photos, t.photos);
  t.photos[0].stop = undefined;
  assert.equal(photoRoute(t)[0].stops[0].name, "사성암");
  t.photos[0].stop = "saved:places:b";
  t.candidates.places.splice(1);
  assert.equal(photoRoute(t)[0].stops[0].name, "사성암");
  assert.equal(photoRoute(t)[0].unplaced[0].id, "y");
});
test("역지오코딩은 가까운 상호와 건물명만 사용한다", () => {
  const place = { lat: A[0], lon: A[1], category: "shop", name: "사진관" };
  assert.equal(landmarkName(place, A), "사진관");
  assert.equal(landmarkName(place, B), "");
  assert.equal(landmarkName({ ...place, category: "highway", address: {building: "우리빌딩"} }, A), "우리빌딩");
  const { routePlaceName } = require("./routeStops");
  assert.equal(routePlaceName({ ...place, address: { country_code: "kr", city: "서울특별시" } }, B), "서울");
  assert.equal(routePlaceName({ category: "leisure", name: "주경기장", lat: 37.516, lon: 127.0735,
    boundingbox: ["37.514", "37.518", "127.072", "127.075"] }, [37.515, 127.0735]), "주경기장");
});
test("같은 장소로 직접 지정한 사진도 촬영 거리가 멀면 따로 표시한다", () => {
  for (const stop of ["i1", "saved:places:b"]) {
    const t = nearby([shot("x", "10:00", { gps: A, stop }), shot("y", "10:10", { gps: north(80), stop })]);
    assert.equal(photoRoute(t)[0].stops.length, 2);
  }
});
test("photos without a location fall back to the itinerary time or a chosen place", () => {
  const [day] = photoRoute(trip([shot("early", "08:00"), shot("a", "12:00"), shot("b", "13:30"), shot("n"), shot("m", "", { stop: "i1" }), shot("gone", "", { stop: "deleted" })]), "전체", "all");
  // 이동 일정은 장소로 보지 않는다.
  assert.deepEqual(names(day), [["사성암", ["a", "m"], false], ["화엄사", ["b"], true]]);
  assert.deepEqual(day.unplaced.map(p => p.id), ["early", "gone", "n"]);
  // 일정과 다른 날에 들른 곳도 이름을 안다.
  assert.equal(photoRoute(trip([shot("z", "10:00", { gps: B, day: 2 })]), "전체", 2)[0].stops[0].name, "화엄사");
  // 직접 고른 장소가 GPS보다 우선한다.
  assert.equal(photoRoute(trip([shot("x", "10:00", { gps: B, stop: "i1" })]), "전체", 1)[0].stops[0].name, "사성암");
});
test("broken coordinates are ignored and saved data keeps the route fields", () => {
  const photos = [shot("x", "08:00", { gps: ["a", 1] })];
  assert.equal(photoRoute(trip(photos), "전체", "all")[0].unplaced.length, 1);
  const kept = [shot("y", "08:00", { gps: A, stop: "i1" })];
  const state = { version: 7, selectedId: "t", destinations: [{ ...trip(kept), checklist: [], ledger: {}, candidates: {} }] };
  assert.deepEqual(repairState(state).destinations[0].photos, kept);
  assert.deepEqual([distanceText(0.234), distanceText(3.25), distanceText(42.4)], ["230m", "3.3km", "42km"]);
});
test("일정 대표 사진은 직접 지정, GPS 순서로 고르고 시각 추정은 쓰지 않는다", () => {
  const { itineraryCovers } = require("./routeStops");
  const covers = photos => Object.fromEntries(itineraryCovers(nearby(photos), 1));
  // 시각만 맞는 사진은 대표로 쓰지 않는다.
  assert.deepEqual(covers([shot("guess", "13:30")]), {});
  assert.deepEqual(covers([shot("gps", "08:00", { gps: A, owner: "세현" }), shot("manual", "20:00", { stop: "saved:places:a", owner: "함께" })]), { i1: "manual" });
  assert.deepEqual(covers([shot("late", "12:00", { gps: A }), shot("early", "09:00", { gps: A })]), { i1: "early" });
  // 같은 일차의 사진이 다른 날의 이른 사진보다 먼저다.
  assert.deepEqual(covers([shot("other", "07:00", { gps: A, day: 2 }), shot("same", "18:00", { gps: A, day: 1 })]), { i1: "same" });
  assert.deepEqual(covers([shot("other", "07:00", { gps: A, day: 2 })]), { i1: "other" });
});
test("일정 대표 사진은 저장 장소 연결이 없는 옛 일정과 사진 없는 여행도 처리한다", () => {
  const { itineraryCovers } = require("./routeStops");
  assert.deepEqual(Object.fromEntries(itineraryCovers(trip([shot("x", "10:00", { stop: "i2" }), shot("y", "09:00", { gps: A })]), 1)), { i1: "y", i2: "x" });
  assert.equal(itineraryCovers(trip(undefined), 1).size, 0);
  assert.equal(itineraryCovers(trip([shot("y", "09:00", { gps: A })]), 2).size, 0);
});

test("일정 대표 사진은 직접 고른 사진을 먼저 쓰고 없는 값이면 자동으로 고른다", () => {
  const { itineraryCovers, placePhotoIds } = require("./routeStops");
  const t = cover => {
    const next = trip([shot("gps", "10:10", { gps: A }), shot("any", "20:00", {})]);
    next.candidates = { places: [{ id: "a", name: "사성암", position: A, cover }, { id: "bus", name: "버스", type: "이동", cover: "file:ride" }] };
    next.days[0].items[0].savedPlaceKey = "places:a";
    next.days[0].items[1].savedPlaceKey = "places:bus";
    return next;
  };
  const covers = value => Object.fromEntries(itineraryCovers(t(value), 1));
  assert.deepEqual(covers("file:own"), { i1: "own", mv: "ride" });
  assert.deepEqual(covers("album:any"), { i1: "any", mv: "ride" });
  for (const value of [undefined, "album:gone", "file:../x", "photo:any", 3]) assert.deepEqual(covers(value), { i1: "gps", mv: "ride" });
  // 사진첩이 비어도 직접 올린 사진은 보인다.
  assert.deepEqual(Object.fromEntries(itineraryCovers({ ...t("file:own"), photos: [] }, 1)), { i1: "own", mv: "ride" });
  assert.deepEqual(placePhotoIds(t(), 1, t().days[0].items[0]), ["gps"]);
});

test("경로 팝업은 앞 지점이 늘어나도 열어 둔 지점을 유지하고, 사진 이동 시 옆 사진으로 이어진다", () => {
  const { resolveRouteTarget, nextPhotoIdAfterMove } = require("./routeStops");
  const initial = photoRoute(trip([
    shot("p1", "10:10", { gps: A }),
    shot("p2", "13:10", { gps: B }),
    shot("p3", "13:20", { gps: B }),
  ]));
  const second = initial[0].stops[1];
  const target = { kind: "stop", sectionKey: initial[0].key, stopKey: second.key, photoId: "p2" };
  assert.equal(resolveRouteTarget(initial, target).stop.name, "화엄사");
  assert.equal(resolveRouteTarget(initial, target).number, 2);
  // 동기화로 앞쪽(09:00)에 새 지점이 추가되어 기존 2번 지점이 3번으로 밀려도 photoId로 원래 지점을 찾는다.
  const shifted = photoRoute(trip([
    shot("p0", "09:00", { gps: [35.1, 127.4] }),
    shot("p1", "10:10", { gps: A }),
    shot("p2", "13:10", { gps: B }),
    shot("p3", "13:20", { gps: B }),
  ]));
  const kept = resolveRouteTarget(shifted, target);
  assert.equal(kept.stop.name, "화엄사");
  assert.equal(kept.number, 3);
  // 중간 사진의 장소를 바꿀 때 첫 사진으로 튀지 않고 바로 다음(또는 이전) 사진 번호를 반환한다.
  assert.equal(nextPhotoIdAfterMove([{ id: "a" }, { id: "b" }, { id: "c" }], "b"), "c");
  assert.equal(nextPhotoIdAfterMove([{ id: "a" }, { id: "b" }, { id: "c" }], "c"), "b");
  assert.equal(nextPhotoIdAfterMove([{ id: "a" }], "a"), "");
});

test("위치를 모르는 사진 묶음은 여행 조각과 장소가 있는 사진을 빼고 일차와 주인을 따른다", () => {
  const { NO_PLACE, unplacedGroups } = require("./routeStops");
  const t = trip([shot("a", "08:00", { owner: "세현" }), shot("b", "09:00", { owner: "장금" }), shot("c", "10:00", { gps: A }),
    shot("d", "08:00", { day: 2, owner: "세현" }), shot("k", "08:30", { stop: NO_PLACE })]);
  const ids = (owner, view) => unplacedGroups(t, owner, view).map(g => [g.day, g.photos.map(p => p.id)]);
  assert.deepEqual(ids(), [[1, ["a", "b"]], [2, ["d"]]]);
  assert.deepEqual(ids("전체", 2), [[2, ["d"]]]);
  assert.deepEqual(ids("장금"), [[1, ["b"]]]);
  assert.equal(unplacedGroups(t)[0].label, photoRoute(t)[0].label);
  assert.deepEqual(unplacedGroups(trip([shot("c", "10:00", { gps: A }), shot("k", "08:30", { stop: NO_PLACE })])), []);
});

test("사진별 장소 상태는 직접 지정, 촬영 위치, 시각 짐작, 미정, 장소 없음을 구분한다", () => {
  const { NO_PLACE, photoPlaceStates } = require("./routeStops");
  const states = photoPlaceStates(nearby([
    shot("manual", "08:00", { stop: "saved:places:b", gps: A }), shot("saved", "08:01", { gps: A }),
    shot("gps", "08:02", { gps: [35.5, 127.9] }), shot("guess", "13:30"), shot("missing", "07:00"),
    shot("none", "10:10", { gps: A, stop: NO_PLACE }),
  ]));
  assert.deepEqual(Object.fromEntries(states), {
    manual: { kind: "placed", name: "작은 카페" },
    saved: { kind: "placed", name: "사성암" },
    gps: { kind: "placed", name: "위치 있음" },
    guess: { kind: "guess", name: "짐작 화엄사" },
    missing: { kind: "missing", name: "장소 미정" },
    none: { kind: "none", name: "장소 없음" },
  });
  assert.equal(photoPlaceStates(trip(undefined)).size, 0);
});

test("전체 화면 뷰어는 초기 이동 전 scrollLeft=0 이벤트를 무시하고 실제 이동 후에만 인덱스를 갱신한다", () => {
  const { resolveViewerScroll } = require("./routeStops");
  // 12번째 사진(index 11)을 여는 도중 브라우저가 x=0으로 onScroll을 발생시켜도 첫 사진으로 튀지 않는다.
  assert.deepEqual(
    resolveViewerScroll({ offsetX: 0, width: 390, count: 15, pendingIndex: 11, userActive: false }),
    { ignore: true, clearPending: false, nextIndex: 11 },
  );
  // 목표 위치(11 * 390 = 4290)에 도달하면 pending을 해제한다.
  assert.deepEqual(
    resolveViewerScroll({ offsetX: 4290.4, width: 390, count: 15, pendingIndex: 11, userActive: false }),
    { ignore: false, clearPending: true, nextIndex: 11 },
  );
  // 사용자가 직접 스와이프하면 즉시 반영한다.
  assert.deepEqual(
    resolveViewerScroll({ offsetX: 3900, width: 390, count: 15, pendingIndex: 11, userActive: true }),
    { ignore: false, clearPending: true, nextIndex: 10 },
  );
});
