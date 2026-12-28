// 여행 사진을 찍은 순서대로 묶어 경로의 지점을 만든다.
const { groupPhotos } = require("./photos");
const { locationOf, valid } = require("./route");
const SAME_PLACE_KM = 0.2, NEAR_ITEM_KM = 0.3;

function distanceKm(a, b) {
  const rad = x => x * Math.PI / 180;
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
const distanceText = km => km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)}m` : `${km < 10 ? km.toFixed(1) : Math.round(km)}km`;
const clock = value => /^\d{1,2}:\d{2}$/.test(String(value || "").trim()) ? String(value).trim().padStart(5, "0") : "";
const stopItems = (trip, day) => day ? (trip.days[day - 1]?.items || []).filter(x => x.type !== "이동" && String(x.place || "").trim()) : [];

// 직접 고른 장소 → 사진의 GPS → 일정 시간 순으로 어디서 찍었는지 정한다.
function placeOf(trip, day, photo) {
  const items = stopItems(trip, day);
  const fromItem = (item, guess) => ({ key: "item:" + item.id, name: item.place.trim(), p: locationOf(trip, item) || null, guess });
  const picked = items.find(x => x.id === photo.stop);
  if (picked) return fromItem(picked, false);
  if (valid(photo.gps)) {
    const nearest = list => list.map(item => ({ item, p: locationOf(trip, item) })).filter(x => x.p)
      .map(x => ({ item: x.item, km: distanceKm(x.p, photo.gps) })).filter(x => x.km <= NEAR_ITEM_KM).sort((a, b) => a.km - b.km)[0]?.item;
    const near = nearest(items);
    if (near) return fromItem(near, false);
    // 일정과 다른 날에 들렀으면 이름만 빌려 온다.
    const other = nearest(trip.days.flatMap((_, i) => stopItems(trip, i + 1)));
    return { key: "", name: other?.place.trim() || "", p: photo.gps, guess: false };
  }
  const taken = String(photo.takenAt || "").slice(11, 16);
  const before = taken ? items.filter(x => clock(x.time) && clock(x.time) <= taken).sort((a, b) => clock(a.time).localeCompare(clock(b.time))).pop() : null;
  return before ? fromItem(before, true) : null;
}

function photoRoute(trip, owner, view) {
  return groupPhotos(trip, owner, view).map(({ key, day, label, photos }) => {
    const stops = [], unplaced = [];
    for (const photo of photos) {
      const place = placeOf(trip, day, photo);
      if (!place) { unplaced.push(photo); continue; }
      const same = stop => place.key ? stop.placeKey === place.key : !stop.placeKey && distanceKm(stop.p, place.p) <= SAME_PLACE_KM;
      // 다시 들른 곳은 새 지점이다. 시각을 모르는 사진만 이미 있는 지점에 넣는다.
      const last = stops[stops.length - 1];
      const stop = photo.takenAt ? (last && same(last) ? last : null) : stops.find(same);
      if (stop) {
        stop.photos.push(photo);
        stop.name ||= place.name;
        stop.guess &&= place.guess;
      } else stops.push({ key: key + ":" + stops.length, placeKey: place.key, name: place.name, p: place.p, guess: place.guess, photos: [photo] });
    }
    stops.forEach((stop, i) => {
      const from = stops[i - 1]?.p;
      stop.km = from && stop.p ? distanceKm(from, stop.p) : null;
    });
    return { key, day, label, stops, unplaced };
  });
}
// 이름을 모르는 지점을 한 번만 묻고 기억할 때 쓰는 번호(약 100m).
const spotKey = p => p.map(x => x.toFixed(3)).join();
module.exports = { spotKey, photoRoute, stopItems, distanceKm, distanceText };
