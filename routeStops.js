// 여행 사진을 찍은 순서대로 묶어 경로의 지점을 만든다.
const { groupPhotos, tripPhotos, formatReversePlace, photoOwner, PHOTO_OWNERS, resolveCover } = require("./photos");
const { locationOf, valid } = require("./route");
const { savedPlaces } = require("./model");
const SAME_PLACE_KM = 0.03, NEAR_ITEM_KM = 0.05;
const VISIT_GAP = 60 * 60 * 1000;
// 콜라주나 기념사진처럼 장소가 없다고 직접 고른 사진. 촬영 위치나 시각으로 다시 짐작하지 않는다.
const NO_PLACE = "none";

function distanceKm(a, b) {
  const rad = x => x * Math.PI / 180;
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
const distanceText = km => km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)}m` : `${km < 10 ? km.toFixed(1) : Math.round(km)}km`;
const clock = value => /^\d{1,2}:\d{2}$/.test(String(value || "").trim()) ? String(value).trim().padStart(5, "0") : "";
const stopItems = (trip, day) => day ? (trip.days[day - 1]?.items || []).filter(x => x.type !== "이동" && String(x.place || "").trim()) : [];

const itemKey = item => item.savedPlaceKey ? "saved:" + item.savedPlaceKey : "item:" + item.id;
// 같은 일차의 후보는 사진마다 다시 만들지 않는다. 저장 장소 좌표가 없으면 일정 좌표를 쓴다.
function dayPlaces(trip, items, byKey) {
  return items.map(item => {
    const key = itemKey(item);
    const saved = byKey.get(key);
    return saved?.p ? saved : { key, name: item.place.trim(), p: locationOf(trip, item) };
  }).filter(place => place.p);
}

function nearest(places, gps) {
  let best, min = NEAR_ITEM_KM;
  for (const place of places) {
    const km = distanceKm(place.p, gps);
    if (km > min || (km === min && best)) continue;
    best = place;
    min = km;
  }
  return best;
}

// 구형 사진의 일정 번호는 날짜를 옮겨도 유지한다. 복구본에서 중복된 번호는 당일만 신뢰한다.
function uniqueItems(items) {
  const index = new Map();
  for (const item of items) {
    if (item.id) index.set(item.id, index.has(item.id) ? null : item);
  }
  return index;
}

function legacyStop(trip, day, stop) {
  return stopItems(trip, day).find(x => x.id === stop)
    || uniqueItems(trip.days.flatMap((_, i) => stopItems(trip, i + 1))).get(stop);
}

function photoPlaces(trip, day, stop) {
  const choices = savedPlaces(trip).filter(x => typeof x.name === "string" && x.name.trim())
    .map(x => ({
      key: "saved:" + x.savedPlaceKey,
      name: x.name.trim(),
      category: x.type,
      address: x.address,
      memo: typeof x.memo === "string" ? x.memo.trim() : "",
      p: valid(x.position) ? x.position : null,
    }));
  if (stop && !choices.some(x => x.key === stop)) {
    const item = legacyStop(trip, day, stop);
    const linked = item && choices.find(x => x.key === itemKey(item));
    if (linked) linked.itemIds = [stop];
  }
  return choices;
}

// 사진을 찍은 곳에서 가까운 순으로 놓는다. 지도 위치가 없는 장소는 원래 순서대로 뒤에 둔다.
function nearestFirst(places, gps) {
  return places.map(place => ({ ...place, km: valid(gps) && place.p ? distanceKm(gps, place.p) : Infinity }))
    .sort((a, b) => a.km === b.km ? 0 : a.km - b.km);
}

// 장소 목록을 정렬할 기준 위치. 고른 사진에 위치가 없으면 한 시간 안에 가장 가까운 때 찍은 다른 사진의 위치를 빌린다.
// 빌린 위치는 정렬에만 쓰고 사진 기록에는 남기지 않는다. 저장 시각(savedAt)은 촬영 시각이 아닐 수 있어 쓰지 않는다.
function photoReference(trip, chosen) {
  const own = chosen.find(p => valid(p.gps));
  if (own) return { gps: own.gps, borrowed: false };
  const located = tripPhotos(trip).filter(p => valid(p.gps) && p.stop !== NO_PLACE).map(p => ({ gps: p.gps, time: Date.parse(p.takenAt) }));
  let best = null, min = VISIT_GAP;
  for (const photo of chosen) {
    const time = Date.parse(photo.takenAt);
    for (const other of located) {
      const gap = Math.abs(other.time - time);
      if (gap < min || (gap === min && !best)) { best = other; min = gap; }
    }
  }
  return best ? { gps: best.gps, borrowed: true } : { gps: null, borrowed: false };
}

// 구형 사진에만 남은 일정 번호는 표시용으로 읽고 새 선택지에는 넣지 않는다.
function assignedPhotoPlace(trip, day, stop) {
  if (!stop) return null;
  if (stop === NO_PLACE) return { key: NO_PLACE, name: "장소 없음" };
  const places = photoPlaces(trip);
  const saved = places.find(x => x.key === stop);
  if (saved) return saved;
  const item = legacyStop(trip, day, stop);
  return item ? places.find(x => x.key === itemKey(item)) || { name: item.place.trim() } : null;
}

function itineraryPhotoPlaces(trip) {
  const savedMemo = new Map(savedPlaces(trip).map(x => [x.savedPlaceKey, typeof x.memo === "string" ? x.memo.trim() : ""]));
  return trip.days.flatMap((_, i) => stopItems(trip, i + 1)
    .sort((a, b) => (clock(a.time) || "99:99").localeCompare(clock(b.time) || "99:99"))
    .map((item, index) => ({
      key: item.savedPlaceKey ? itemKey(item) : item.id, row: i + "/" + index,
      name: item.place.trim(), category: item.type, address: item.address,
      memo: String(item.memo || "").trim() || savedMemo.get(item.savedPlaceKey) || "",
      p: locationOf(trip, item) || null,
      when: [`${i + 1}일차`, clock(item.time)].filter(Boolean).join(" "),
    })));
}

const searchText = value => String(value || "").normalize("NFC").toLowerCase().replace(/\s+/g, "");
function filterPhotoPlaces(places, query, category = "전체") {
  const term = searchText(query);
  return places.filter(p => (category === "전체" || p.category === category)
    && (!term || [p.name, p.address, p.memo, p.when].some(value => searchText(value).includes(term))));
}

function assignPhotoPlace(photos, ids, stop) {
  const selected = new Set(ids);
  return photos.map(p => selected.has(p.id) && p.stop !== stop ? { ...p, stop } : p);
}

function assignPhotoDay(trip, ids, day) {
  const photos = Array.isArray(trip.photos) ? trip.photos : [];
  if (day !== undefined && (!Number.isInteger(day) || day < 0 || day > trip.days.length)) return photos;
  const selected = new Set(ids);
  return photos.map(photo => {
    if (!selected.has(photo.id) || photo.day === day) return photo;
    const next = { ...photo, day };
    if (day === undefined) delete next.day;
    return next;
  });
}

function placeOf(trip, photo, items, saved, legacy, today, byKey, byId) {
  if (photo.stop === NO_PLACE) return null;
  const manual = byKey.get(photo.stop);
  if (manual) return { ...manual, guess: false, manual: true };
  const fromItem = (item, guess) => ({ key: itemKey(item), name: item.place.trim(), p: locationOf(trip, item) || null, guess });
  const picked = photo.stop && (items.find(x => x.id === photo.stop) || byId.get(photo.stop));
  if (picked) return { ...fromItem(picked, false), manual: true };
  if (valid(photo.gps)) {
    const near = nearest(today, photo.gps) || nearest(saved, photo.gps) || nearest(legacy, photo.gps);
    // 이름만 빌리고 거리 계산은 촬영 위치로 한다.
    return { key: near?.key || "", name: near?.name || "", p: photo.gps, guess: false };
  }
  const taken = String(photo.takenAt || "").slice(11, 16);
  const before = taken ? items.filter(x => clock(x.time) && clock(x.time) <= taken).sort((a, b) => clock(a.time).localeCompare(clock(b.time))).pop() : null;
  return before ? fromItem(before, true) : null;
}

// 사진을 장소에 맞출 때 쓰는 여행 전체의 색인.
function placeContext(trip) {
  const choices = photoPlaces(trip, 0);
  const byKey = new Map(choices.map(x => [x.key, x]));
  const saved = choices.filter(x => x.p);
  const linked = new Set(saved.map(x => x.key));
  // 저장 장소와 연결되기 전의 일정도 지원한다.
  const allItems = trip.days.flatMap((_, i) => stopItems(trip, i + 1));
  const byId = uniqueItems(allItems);
  const legacy = allItems
    .map(x => ({ key: itemKey(x), name: x.place.trim(), p: locationOf(trip, x) }))
    .filter(x => x.p && !linked.has(x.key));
  return { byKey, saved, legacy, byId };
}

// 찍은 순서로 만든 지점을 일정 순서로 다시 놓는다. 일정에 없는 곳은 바로 앞에 찍은 지점을 따라다닌다.
function followItinerary(stops, items) {
  const turns = new Map();
  items.forEach((item, i) => turns.set(itemKey(item), [...(turns.get(itemKey(item)) || []), i]));
  const first = { turn: -1, stops: [] }, groups = [first];
  for (const stop of stops) {
    // 일정에 적힌 횟수보다 더 들른 곳은 일정에 없는 방문으로 본다.
    const turn = turns.get(stop.placeKey)?.shift();
    if (turn === undefined) groups[groups.length - 1].stops.push(stop);
    else groups.push({ turn, stops: [stop] });
  }
  return groups.sort((a, b) => a.turn - b.turn).flatMap(x => x.stops);
}

function photoRoute(trip, owner, view) {
  const { byKey, saved, legacy, byId } = placeContext(trip);
  const keepsakes = [];
  const sections = groupPhotos(trip, owner, view).map(({ key, day, label, photos }) => {
    const stops = [], unplaced = [];
    const items = stopItems(trip, day);
    const today = dayPlaces(trip, items, byKey);
    for (const photo of photos) {
      if (photo.stop === NO_PLACE) { keepsakes.push(photo); continue; }
      const place = placeOf(trip, photo, items, saved, legacy, today, byKey, byId);
      if (!place) { unplaced.push(photo); continue; }
      const time = Date.parse(photo.takenAt);
      const gps = valid(photo.gps) ? photo.gps : null;
      const same = stop => {
        if (stop.placeKey !== place.key) return false;
        if (gps && stop.gps && distanceKm(stop.gps, gps) > SAME_PLACE_KM) return false;
        // 촬영이 한 시간 이상 끊겼으면 같은 좌표도 별도의 방문으로 표시한다.
        return !(time - stop.lastTime >= VISIT_GAP);
      };
      // 다시 들른 곳은 새 지점이다. 시각을 모르는 사진만 이미 있는 지점에 넣는다.
      const last = stops[stops.length - 1];
      const stop = photo.takenAt ? (last && same(last) ? last : null) : stops.find(same);
      if (stop) {
        stop.photos.push(photo);
        stop.name ||= place.name;
        stop.guess &&= place.guess;
        stop.gps ||= gps;
        if (Number.isFinite(time)) stop.lastTime = time;
      } else stops.push({ key: key + ":" + stops.length, placeKey: place.key, name: place.name, p: place.p,
        gps, lastTime: time, guess: place.guess, photos: [photo] });
    }
    const ordered = followItinerary(stops, items);
    ordered.forEach((stop, i) => {
      const from = ordered[i - 1]?.p;
      stop.km = from && stop.p ? distanceKm(from, stop.p) : null;
    });
    return { key, day, label, stops: ordered, unplaced };
  }).filter(x => x.stops.length || x.unplaced.length);
  // 여행 조각은 날짜와 상관없이 경로 맨 끝에 한데 모은다.
  return keepsakes.length ? [...sections, { key: "keepsakes", keepsake: true, day: 0, label: "여행 조각", stops: [], unplaced: keepsakes }] : sections;
}
// 경로에서 위치를 모르는 사진을 여러 장 고를 때 쓰는 묶음. 여행 조각은 뺀다.
function unplacedGroups(trip, owner, view) {
  return photoRoute(trip, owner, view).filter(s => !s.keepsake && s.unplaced.length)
    .map(({ key, day, label, unplaced }) => ({ key, day, label, photos: unplaced }));
}
// 모아보기와 전체 화면에 보여 줄 사진별 장소 상태(사진 번호 → { kind, name }). 판단은 경로와 같다.
function photoPlaceStates(trip) {
  const states = new Map();
  if (!tripPhotos(trip).length) return states;
  const { byKey, saved, legacy, byId } = placeContext(trip);
  for (const group of groupPhotos(trip)) {
    const items = stopItems(trip, group.day);
    const today = dayPlaces(trip, items, byKey);
    for (const photo of group.photos) {
      if (photo.stop === NO_PLACE) { states.set(photo.id, { kind: "none", name: "장소 없음" }); continue; }
      const place = placeOf(trip, photo, items, saved, legacy, today, byKey, byId);
      states.set(photo.id, !place ? { kind: "missing", name: "장소 미정" }
        : place.guess ? { kind: "guess", name: `짐작 ${place.name}` }
          : { kind: "placed", name: place.name || "위치 있음" });
    }
  }
  return states;
}
// 장소마다 그곳에서 찍은 것이 확실한 사진(장소 키 → 순위가 붙은 사진 번호). 시각 추정은 쓰지 않는다.
// 순위는 직접 지정, 같은 일차, 이른 촬영 순서다. day는 1부터 센다.
function placeMatches(trip, day) {
  const matches = new Map();
  if (!tripPhotos(trip).length) return matches;
  const { byKey, saved, legacy, byId } = placeContext(trip);
  for (const group of groupPhotos(trip)) {
    const items = stopItems(trip, group.day);
    const today = dayPlaces(trip, items, byKey);
    for (const photo of group.photos) {
      const place = placeOf(trip, photo, items, saved, legacy, today, byKey, byId);
      if (!place?.key || place.guess) continue;
      const rank = [place.manual ? 0 : 1, group.day === day ? 0 : 1, photo.takenAt || "~", photo.id].join("|");
      if (!matches.has(place.key)) matches.set(place.key, []);
      matches.get(place.key).push({ id: photo.id, rank });
    }
  }
  for (const list of matches.values()) list.sort((a, b) => a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0);
  return matches;
}
const placePhotoIds = (trip, day, item) => (placeMatches(trip, day).get(itemKey(item)) || []).map(x => x.id);
// 일정 카드의 대표 사진(일정 번호 → 사진 번호). 장소에 직접 고른 사진이 있으면 그것을 먼저 쓴다.
function itineraryCovers(trip, day) {
  const covers = new Map(), albumIds = new Set(tripPhotos(trip).map(p => p.id));
  // 직접 고른 사진은 자동 대상이 아닌 이동 일정에도 보여 준다.
  const chosen = new Map(savedPlaces(trip).map(x => [x.savedPlaceKey, resolveCover(x.cover, albumIds)]));
  for (const item of trip.days[day - 1]?.items || []) {
    const id = chosen.get(item.savedPlaceKey);
    if (id) covers.set(item.id, id);
  }
  const cards = stopItems(trip, day).filter(item => !covers.has(item.id));
  if (!cards.length) return covers;
  const matches = placeMatches(trip, day);
  for (const item of cards) {
    const best = matches.get(itemKey(item))?.[0];
    if (best) covers.set(item.id, best.id);
  }
  return covers;
}
// 업로드 시 보관한 GPS 정밀도와 같게 한다.
const spotKey = p => p.map(x => x.toFixed(4)).join();

// 역지오코딩이 돌려준 멀리 있는 상호를 촬영 장소로 잘못 붙이지 않는다.
function landmarkName(data, gps) {
  if (!data || !valid(gps)) return "";
  const point = [Number(data.lat), Number(data.lon)];
  if (!valid(point)) return "";
  if (distanceKm(point, gps) > NEAR_ITEM_KM) {
    // 경기장 등 넓은 시설은 대표 지점이 멀어도 시설 범위 안에서 찍을 수 있다.
    const box = data.boundingbox;
    if (!Array.isArray(box) || box.length !== 4 || !box.every(x => Number.isFinite(Number(x)))) return "";
    const [south, north, west, east] = box.map(Number);
    if (gps[0] < south || gps[0] > north || gps[1] < west || gps[1] > east) return "";
  }
  const a = data.address || {};
  const specific = ["amenity", "building", "shop", "tourism", "leisure", "historic", "office", "craft", "railway", "aeroway"];
  const candidates = [specific.includes(data.category || data.class) && data.name, ...specific.map(k => a[k])];
  return candidates.find(x => typeof x === "string" && x.trim() && !/^([0-9-]+|yes)$/i.test(x.trim()))?.trim().slice(0, 60) || "";
}
function routePlaceName(data, gps) {
  return landmarkName(data, gps) || formatReversePlace({ ...data, name: "" });
}
// 한 지점에 둘의 사진이 섞여 있으면 사람별로 한 묶음씩 보여 주고, 먼저 나오는 사진의 주인을 앞(왼쪽)에 둔다. 아니면 한 묶음이다.
function stopPrints(photos) {
  const owned = PHOTO_OWNERS.map(owner => ({ owner, photos: photos.filter(p => photoOwner(p) === owner) })).filter(x => x.photos.length)
    .sort((a, b) => photos.indexOf(a.photos[0]) - photos.indexOf(b.photos[0]));
  return owned.length > 1 ? owned : [{ owner: owned[0]?.owner || "", photos }];
}
// 경로 팝업에서 열어 둔 지점과 사진을 안정적으로 찾는다.
// 백그라운드 동기화로 앞쪽 지점이 늘어나도 stopKey만 믿고 1번 지점으로 밀리지 않도록 photoId를 먼저 확인한다.
function resolveRouteTarget(sections, target) {
  if (!target || !Array.isArray(sections) || !sections.length) return null;
  const findIn = (section) => {
    if (!section) return null;
    if (target.kind === "stop") {
      let stopIdx = target.photoId
        ? section.stops.findIndex(st => st.photos.some(p => p.id === target.photoId))
        : -1;
      if (stopIdx < 0 && target.stopKey) {
        stopIdx = section.stops.findIndex(st => st.key === target.stopKey);
      }
      if (stopIdx < 0) return null;
      const stop = section.stops[stopIdx];
      return stop.photos.length ? { section, stop, number: stopIdx + 1, photos: stop.photos } : null;
    }
    if (!section.unplaced.length) return null;
    return { section, stop: null, number: 0, photos: section.unplaced };
  };
  const primary = sections.find(s => s.key === target.sectionKey);
  const direct = findIn(primary);
  if (direct) return direct;
  if (target.photoId) {
    for (const section of sections) {
      if (section === primary) continue;
      if (target.kind === "stop") {
        const stopIdx = section.stops.findIndex(st => st.photos.some(p => p.id === target.photoId));
        if (stopIdx >= 0) {
          const stop = section.stops[stopIdx];
          return { section, stop, number: stopIdx + 1, photos: stop.photos };
        }
      } else if (section.unplaced.some(p => p.id === target.photoId)) {
        return { section, stop: null, number: 0, photos: section.unplaced };
      }
    }
  }
  return null;
}
// 현재 사진이 다른 지점으로 이동할 때 첫 사진으로 튀지 않도록 바로 옆 사진 번호를 고른다.
function nextPhotoIdAfterMove(photos, movingId) {
  if (!Array.isArray(photos) || !photos.length) return "";
  const idx = photos.findIndex(p => p.id === movingId);
  if (idx < 0) return photos[0]?.id || "";
  return photos[idx + 1]?.id || photos[idx - 1]?.id || "";
}
// 전체 화면 뷰어가 처음 열릴 때 초기 위치에 도달하기 전에 들어오는 scrollLeft=0 이벤트를 걸러낸다.
function resolveViewerScroll({ offsetX, width, count, pendingIndex, userActive }) {
  if (!width || !count) return { ignore: true, clearPending: false, nextIndex: 0 };
  const clamped = Math.max(0, Math.min(count - 1, Math.round(offsetX / width)));
  if (pendingIndex !== null && pendingIndex !== undefined) {
    if (userActive) return { ignore: false, clearPending: true, nextIndex: clamped };
    const targetOffset = pendingIndex * width;
    const arrived = Math.abs(offsetX - targetOffset) <= Math.max(4, width * 0.05);
    if (arrived) return { ignore: false, clearPending: true, nextIndex: pendingIndex };
    return { ignore: true, clearPending: false, nextIndex: pendingIndex };
  }
  return { ignore: false, clearPending: false, nextIndex: clamped };
}
module.exports = { NO_PLACE, photoReference, nearestFirst, itineraryCovers, placePhotoIds, spotKey, photoRoute, unplacedGroups, photoPlaceStates, photoPlaces, itineraryPhotoPlaces, filterPhotoPlaces, assignedPhotoPlace, assignPhotoPlace, assignPhotoDay, stopItems, stopPrints, resolveRouteTarget, nextPhotoIdAfterMove, resolveViewerScroll, distanceKm, distanceText, landmarkName, routePlaceName };
