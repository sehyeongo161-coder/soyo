const test = require("node:test"), assert = require("node:assert/strict");
const { photoRoute, distanceKm, distanceText } = require("./routeStops");
const { repairState } = require("./backup");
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
    shot("d", "16:00", { gps: [35.3, 127.6], place: "섬진강" }), shot("e", "16:05", { gps: [35.3005, 127.6] }), shot("f", "18:00", { gps: A }),
  ]), "전체", "all");
  // 가까운 사진은 한 지점이고, 다시 들른 곳은 새 지점이다.
  assert.deepEqual(names(day), [["사성암", ["a", "b"], false], ["화엄사", ["c"], false], ["섬진강", ["d", "e"], false], ["사성암", ["f"], false]]);
  assert.equal(day.stops[0].km, null);
  assert.ok(Math.abs(day.stops[1].km - distanceKm(A, B)) < 0.001);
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
  const kept = [shot("y", "08:00", { gps: A, stop: "i1", place: "사성암" })];
  const state = { version: 7, selectedId: "t", destinations: [{ ...trip(kept), checklist: [], ledger: {}, candidates: {} }] };
  assert.deepEqual(repairState(state).destinations[0].photos, kept);
  assert.deepEqual([distanceText(0.234), distanceText(3.25), distanceText(42.4)], ["230m", "3.3km", "42km"]);
});
