const { extraDailyKey, dailyPhotoIds, withComments, commentsOf } = require("./photos");
// 두 기기(또는 두 탭)의 수정을 마지막 공통 저장본(base) 기준으로 합친다.
// 한쪽만 고친 값은 그 값을, 양쪽이 같은 값을 다르게 고쳤으면 local을 쓰고 clashes에 센다.
const isObject = x => x !== null && typeof x === "object" && !Array.isArray(x);
const canonical = x => Array.isArray(x) ? x.map(canonical) : isObject(x)
  ? Object.fromEntries(Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => [k, canonical(x[k])])) : x;
const same = (a, b) => a === b || JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
// 따로 섞이면 뜻이 달라지는 값은 한 묶음으로 고른다(예: 장소 이름과 좌표).
const GROUPS = [
  ["place", "name", "position", "address", "source", "sourceLink", "link", "manualPlace", "savedPlaceKey"],
  ["amount", "originalAmount", "originalCurrency"],
  ["province", "municipality", "scope"],
];
// 편집한 사진은 새 id를 받으므로, 처음 붙인 사진의 id(editOf)로 같은 사진인지 판단한다.
const PHOTO_GROUP = ["id", "editOf"];
const photoId = x => x?.editOf || x?.id;
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
const keyOf = x => !isObject(x) ? null
  : typeof x.id === "string" && x.id ? "id:" + x.id
  : typeof x.fromId === "string" && typeof x.toId === "string" ? "move:" + x.fromId + "|" + x.toId : null;
const keyed = list => {
  const keys = list.map(keyOf);
  return !keys.includes(null) && new Set(keys).size === keys.length;
};

// 구글 사진 횟수와 장소 번호를 뺀 내용. 이것만 바뀐 여행이나 장소는 상대가 지웠으면 지운다.
const withoutPhotoData = x => Array.isArray(x) ? x.map(withoutPhotoData) : isObject(x)
  ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== "googlePhotos" && k !== "googlePlace").map(([k, v]) => [k, withoutPhotoData(v)])) : x;
const onlyPhotoData = (base, kept) => base !== undefined && same(withoutPhotoData(base), withoutPhotoData(kept));
// 사진 횟수는 줄지 않는 값이라 가장 최근 달만 남기고 기기별 최댓값을 쓴다. 충돌로 세지 않는다.
function mergePhotoUse(local, remote) {
  if (!isObject(local)) return remote;
  if (!isObject(remote)) return local;
  const month = [...Object.keys(local), ...Object.keys(remote)].sort().at(-1);
  if (month === undefined) return remote;
  const counts = { ...remote[month] };
  for (const [id, count] of Object.entries(local[month] || {})) counts[id] = Math.max(count, counts[id] || 0);
  return { [month]: counts };
}

function merge3(base, local, remote, stats) {
  if (same(local, remote)) return remote;
  if (same(local, base)) return remote;
  if (same(remote, base)) return local;
  // 한쪽은 지우고 다른 쪽은 고친 경우 고친 내용을 남긴다.
  if (local === undefined) return onlyPhotoData(base, remote) ? undefined : remote;
  if (remote === undefined) return onlyPhotoData(base, local) ? undefined : local;
  // 하루 사진을 교체할 때 이전 사진의 메모와 섞이지 않게 한다.
  if (typeof local?.note === "string" && typeof remote?.note === "string" && local.id && remote.id && photoId(local) !== photoId(remote)) {
    stats.clashes++;
    return local;
  }
  if (isObject(local) && isObject(remote)) return mergeObject(isObject(base) ? base : {}, local, remote, stats);
  if (Array.isArray(local) && Array.isArray(remote)) return mergeArray(Array.isArray(base) ? base : [], local, remote, stats);
  stats.clashes++;
  return local;
}
function mergeObject(base, local, remote, stats) {
  const out = {}, done = new Set();
  // 편집본의 id와 editOf는 따로 섞이면 안 된다.
  const groups = [base, local, remote].some(o => o?.editOf !== undefined) ? [...GROUPS, PHOTO_GROUP] : GROUPS;
  for (const group of groups) {
    const l = pick(local, group), r = pick(remote, group), b = pick(base, group);
    group.forEach(k => done.add(k));
    if (same(l, r) || same(l, b)) Object.assign(out, r);
    else {
      if (!same(r, b)) stats.clashes++;
      Object.assign(out, l);
    }
  }
  for (const k of new Set([...Object.keys(remote), ...Object.keys(local)])) {
    if (done.has(k)) continue;
    // 장소 번호는 다시 받을 수 있는 값이라, 번호와 지문이 섞이지 않게 통째로 고르고 충돌로 세지 않는다.
    const value = k === "googlePhotos" ? mergePhotoUse(local[k], remote[k])
      : k === "googlePlace" ? (same(local[k], base[k]) ? remote[k] : local[k] ?? remote[k])
      : k === "days" ? mergeDays(base[k], local[k], remote[k], stats)
      : merge3(base[k], local[k], remote[k], stats);
    if (value !== undefined) out[k] = value;
  }
  // 원래 필드 순서를 유지해 불필요한 차이를 만들지 않는다.
  const order = [...new Set([...Object.keys(remote), ...Object.keys(local)])];
  return Object.fromEntries(order.filter(k => k in out).map(k => [k, out[k]]));
}
// 일차별 병합 전에 이동한 일정의 위치와 편집 내용을 ID 기준으로 한 번만 결정한다.
function mergeDays(base, local, remote, stats) {
  const versions = [base, local, remote];
  if (!versions.every(days => Array.isArray(days) && days.length === base.length &&
    days.every(day => Array.isArray(day?.items)))) return merge3(base, local, remote, stats);
  const [original, here, there] = versions.map(days => {
    const index = new Map();
    days.forEach((day, i) => day.items.forEach(item => {
      if (item?.id) index.set(item.id, index.has(item.id) ? null : { i, item });
    }));
    return index;
  });
  const moves = new Map();
  for (const [id, b] of original) {
    const l = here.get(id), r = there.get(id);
    if (!b || !l || !r || (l.i === b.i && r.i === b.i)) continue;
    moves.set(id, { i: merge3(b.i, l.i, r.i, stats), item: merge3(b.item, l.item, r.item, stats) });
  }
  if (!moves.size) return merge3(base, local, remote, stats);
  const aligned = versions.map(days => days.map((day, i) => ({
    ...day, items: day.items.flatMap(item => {
      const move = moves.get(item?.id);
      if (!move) return [item];
      return move.i === i ? [move.item] : [];
    }),
  })));
  return merge3(...aligned, stats);
}
function mergeOrder(base, local, remote) {
  const l = new Set(local), r = new Set(remote);
  const shared = base.filter(k => l.has(k) && r.has(k)), sharedSet = new Set(shared);
  const localMoved = !same(local.filter(k => sharedSet.has(k)), shared);
  const [first, second] = localMoved ? [local, remote] : [remote, local];
  const out = [...first];
  second.forEach((k, i) => {
    if (out.includes(k)) return;
    let at = -1;
    for (let j = i - 1; j >= 0 && at < 0; j--) at = out.indexOf(second[j]);
    out.splice(at + 1, 0, k);
  });
  return out;
}
function mergeArray(base, local, remote, stats) {
  const all = [base, local, remote];
  if (all.every(a => a.every(x => typeof x === "string"))) {
    const b = new Set(base), l = new Set(local), r = new Set(remote);
    return mergeOrder(base, [...l], [...r]).filter(k => b.has(k) ? l.has(k) && r.has(k) : true);
  }
  if (all.every(keyed)) {
    const [b, l, r] = all.map(a => new Map(a.map(x => [keyOf(x), x])));
    return mergeOrder([...b.keys()], [...l.keys()], [...r.keys()])
      .map(k => merge3(b.get(k), l.get(k), r.get(k), stats)).filter(x => x !== undefined);
  }
  // 일차(days)는 id가 없고 순서가 곧 날짜다.
  if (local.length === remote.length && base.length === local.length && all.every(a => a.every(isObject)))
    return local.map((x, i) => merge3(base[i], x, remote[i], stats));
  stats.clashes++;
  return local;
}
function visitsOfMeta(entry) {
  if (!isObject(entry)) return [];
  if (Array.isArray(entry.visits)) return entry.visits;
  if (entry.date || entry.endDate || entry.note || (Array.isArray(entry.spots) && entry.spots.length)) {
    return [{
      id: "legacy-v1",
      ...(entry.date ? { date: entry.date } : {}),
      ...(entry.endDate ? { endDate: entry.endDate } : {}),
      ...(Array.isArray(entry.spots) && entry.spots.length ? { spots: entry.spots } : {}),
      ...(entry.note ? { note: entry.note } : {}),
    }];
  }
  return [];
}
function mergeVisitedCityMeta(base, local, remote, stats) {
  const bMap = isObject(base) ? base : {};
  const lMap = isObject(local) ? local : {};
  const rMap = isObject(remote) ? remote : {};
  const keys = new Set([...Object.keys(rMap), ...Object.keys(lMap), ...Object.keys(bMap)]);
  if (!keys.size) return undefined;
  const out = {};
  for (const cid of keys) {
    const bVisits = visitsOfMeta(bMap[cid]);
    const lVisits = visitsOfMeta(lMap[cid]);
    const rVisits = visitsOfMeta(rMap[cid]);
    if (!bVisits.length && !lVisits.length && !rVisits.length) continue;
    const merged = mergeArray(bVisits, lVisits, rVisits, stats);
    if (merged.length) out[cid] = { visits: merged };
  }
  return Object.keys(out).length ? out : undefined;
}
function dedupeDailyPhotos(merged, localMap, stats) {
  if (!isObject(merged)) return merged;
  const byId = new Map();
  for (const [key, entry] of Object.entries(merged)) {
    if (!isObject(entry) || typeof entry.id !== "string" || !entry.id) continue;
    const id = photoId(entry);
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(key);
  }
  let changed = false;
  const out = { ...merged };
  for (const [id, keys] of byId.entries()) {
    if (keys.length <= 1) continue;
    // 같은 사진 ID가 두 슬롯으로 나뉘어 이동됐으면 이 기기(local)의 배정을 우선 유지한다.
    const keep = keys.find(k => photoId(localMap?.[k]) === id && k.includes("/"))
      || keys.find(k => photoId(localMap?.[k]) === id)
      || keys.find(k => k.includes("/"))
      || keys[0];
    for (const k of keys) {
      if (k !== keep) {
        delete out[k];
        changed = true;
        stats.clashes++;
      }
    }
  }
  return changed ? out : merged;
}
function findPhotoMoves(baseMap, nextMap) {
  const moves = new Map(); // id -> { from, to, entry }
  if (!isObject(baseMap) || !isObject(nextMap)) return moves;
  const baseById = new Map();
  for (const [k, v] of Object.entries(baseMap)) {
    if (isObject(v) && typeof v.id === "string" && v.id) baseById.set(photoId(v), k);
  }
  for (const [k, v] of Object.entries(nextMap)) {
    if (!isObject(v) || typeof v.id !== "string" || !v.id) continue;
    const id = photoId(v), from = baseById.get(id);
    if (from && from !== k && photoId(nextMap[from]) !== id) {
      moves.set(id, { from, to: k, entry: v });
    }
  }
  return moves;
}
// 구버전 앱은 editOf를 지우고 저장할 수 있어, 다른 저장본에 남은 값으로 채운다. 입력은 바꾸지 않는다.
function restoreEditOf(maps) {
  const known = new Map();
  for (const map of maps) {
    for (const v of Object.values(isObject(map) ? map : {})) if (v?.id && v.editOf) known.set(v.id, v.editOf);
  }
  if (!known.size) return maps;
  return maps.map(map => isObject(map) ? Object.fromEntries(Object.entries(map).map(([k, v]) =>
    [k, isObject(v) && !v.editOf && known.has(v.id) ? { ...v, editOf: known.get(v.id) } : v])) : map);
}
// 두 기기가 같은 칸에 각자 사진을 올리거나 옮겼으면, 밀려난 원격 사진도 같은 칸의 두 번째 사진으로 남긴다.
// 이 기기가 지웠거나 다른 사진으로 바꾼 것만 되살리지 않는다.
function keepDisplacedPhotos(out, bMap, lMap, rMap, stats) {
  const byPhoto = map => new Map(Object.values(map).filter(isObject).map(x => [photoId(x), x]));
  const before = byPhoto(bMap), mine = byPhoto(lMap), kept = byPhoto(out);
  for (const [key, entry] of Object.entries(rMap)) {
    if (!isObject(entry) || !entry.id) continue;
    const id = photoId(entry);
    if (kept.has(id) || (before.has(id) && !mine.has(id))) continue;
    const slot = [key, extraDailyKey(key, id), extraDailyKey(key, entry.id)].find(k => !out[k]);
    if (!slot) continue;
    out[slot] = mine.has(id) ? mergeObject(before.get(id) || {}, mine.get(id), entry, stats) : entry;
    kept.set(id, entry);
    stats.clashes = Math.max(0, stats.clashes - 1);
    if (slot !== key) stats.moved++;
  }
}
function mergeDailyPhotos(rawBase, rawLocal, rawRemote, stats) {
  const [base, local, remote] = restoreEditOf([rawBase, rawLocal, rawRemote]);
  const bMap = isObject(base) ? base : {};
  const lMap = isObject(local) ? local : {};
  const rMap = isObject(remote) ? remote : {};
  const merged = merge3(base, local, remote, stats);
  if (!isObject(merged)) return merged;
  const out = { ...merged };
  const lMoves = findPhotoMoves(bMap, lMap);
  const rMoves = findPhotoMoves(bMap, rMap);
  const allMovedIds = new Set([...lMoves.keys(), ...rMoves.keys()]);

  for (const id of allMovedIds) {
    const lm = lMoves.get(id);
    const rm = rMoves.get(id);
    if (lm && rm) {
      // 양쪽이 같은 사진을 옮겼으면 이 기기가 고른 슬롯에 두고, 각자 고친 메모·장소는 합친다.
      if (photoId(out[lm.to]) === id) {
        if (lm.to === rm.to) {
          // 빈 칸을 기준으로 이미 센 충돌은 원래 칸을 기준으로 다시 합치며 센다.
          const counted = { clashes: 0 };
          merge3(bMap[lm.to], lMap[lm.to], rMap[lm.to], counted);
          stats.clashes -= counted.clashes;
        }
        out[lm.to] = mergeObject(bMap[lm.from], lm.entry, rm.entry, stats);
      }
    } else if (lm) {
      // 한쪽이 이동하는 사이 다른 쪽이 원래 슬롯에서 메모·장소를 수정했으면 이동된 슬롯에 함께 병합한다.
      const rOld = rMap[lm.from];
      if (photoId(rOld) === id && photoId(out[lm.to]) === id) {
        out[lm.to] = mergeObject(bMap[lm.from], lm.entry, rOld, stats);
        if (photoId(out[lm.from]) === id) delete out[lm.from];
      }
    } else {
      const lOld = lMap[rm.from];
      if (photoId(lOld) === id && photoId(out[rm.to]) === id) {
        out[rm.to] = mergeObject(bMap[rm.from], lOld, rm.entry, stats);
        if (photoId(out[rm.from]) === id) delete out[rm.from];
      } else if (photoId(out[rm.to]) !== id && photoId(out[rm.from]) === id) {
        // 원격 이동이 대상 슬롯 충돌로 탈락해 원위치에 남은 경우에도 원격의 독립 note/place 편집분을 보존한다.
        out[rm.from] = mergeObject(bMap[rm.from], out[rm.from], rm.entry, stats);
      }
      // 다른 사진(local)이 같은 대상 슬롯을 차지해 원격 이동 사진이 탈락했다면 원래 슬롯에 보존해 고아화·유실을 막는다.
      // 원래 슬롯에 이 기기가 새 사진을 담았으면 그 사진을 덮어쓰지 않는다.
      if (!out[rm.from] && photoId(out[rm.to]) !== id && !Object.values(out).some(x => photoId(x) === id)) {
        out[rm.from] = rm.entry;
      }
    }
  }
  // 한쪽이 지운 사진을 다른 쪽은 자리만 옮겼으면 지운 쪽을 따른다. 충돌로 따로 남긴 사진도 원래 기기에서 지울 수 있어야 한다.
  const dropDeleted = (moves, other, otherMap) => {
    if (!isObject(other)) return;
    for (const [id, { from, to, entry }] of moves) {
      if (otherMap[from] || Object.values(otherMap).some(x => photoId(x) === id)) continue;
      if (!same(bMap[from], entry)) continue;
      // 옮길 칸이 차서 원래 칸으로 되돌려 둔 사진도 함께 지운다.
      for (const k of [to, from]) if (photoId(out[k]) === id) delete out[k];
    }
  };
  dropDeleted(lMoves, remote, rMap);
  dropDeleted(rMoves, local, lMap);
  // 중복을 먼저 없애야 원래 칸이 비었는지 알 수 있다.
  const deduped = dedupeDailyPhotos(out, lMap, stats);
  keepDisplacedPhotos(deduped, bMap, lMap, rMap, stats);
  return deduped;
}
// 댓글은 고치지 않으므로 새로 단 것은 남기고 어느 한쪽이 지운 것은 지운다.
// 사진이 없는 쪽은 댓글을 지운 것이 아니라서 기준과 같게 본다. 병합에서 사진이 되살아나면 댓글도 돌아온다.
function mergeComments(base, local, remote, dailyPhotos) {
  const [, localMap, remoteMap] = restoreEditOf([base.dailyPhotos, local.dailyPhotos, remote.dailyPhotos]);
  const sides = [[local, dailyPhotoIds(localMap)], [remote, dailyPhotoIds(remoteMap)]];
  const out = {};
  for (const photo of [...dailyPhotoIds(dailyPhotos)].sort()) {
    const listOf = state => new Map(commentsOf(state, photo).map(x => [x.id, x]));
    const before = listOf(base);
    const [mine, theirs] = sides.map(([state, photos]) => photos.has(photo) ? listOf(state) : before);
    const list = [...new Map([...mine, ...theirs]).values()]
      .filter(x => (mine.has(x.id) && theirs.has(x.id)) || !before.has(x.id))
      .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
    if (list.length) out[photo] = list;
  }
  return out;
}
function mergeStates(base, local, remote) {
  const stats = { clashes: 0, moved: 0 };
  const destinations = mergeArray(base.destinations, local.destinations, remote.destinations, stats);
  if (!destinations.length) stats.clashes++;
  const state = { ...local, destinations: destinations.length ? destinations : local.destinations };
  const vc = merge3(base.visitedCities, local.visitedCities, remote.visitedCities, stats);
  if (vc === undefined) delete state.visitedCities; else state.visitedCities = vc;
  if (base.dailyPhotos !== undefined || local.dailyPhotos !== undefined || remote.dailyPhotos !== undefined) {
    const dp = mergeDailyPhotos(base.dailyPhotos, local.dailyPhotos, remote.dailyPhotos, stats);
    if (dp === undefined) delete state.dailyPhotos; else state.dailyPhotos = dp;
  }
  const comments = mergeComments(base, local, remote, state.dailyPhotos);
  if (base.visitedCityMeta !== undefined || local.visitedCityMeta !== undefined || remote.visitedCityMeta !== undefined) {
    const metaValue = mergeVisitedCityMeta(base.visitedCityMeta, local.visitedCityMeta, remote.visitedCityMeta, stats);
    if (metaValue === undefined) delete state.visitedCityMeta; else state.visitedCityMeta = metaValue;
  }
  // 기록이 남은 도시는 목록에도 남긴다.
  if (isObject(state.visitedCityMeta) && Object.keys(state.visitedCityMeta).length)
    state.visitedCities = [...new Set([...(state.visitedCities || []), ...Object.keys(state.visitedCityMeta)])];
  if ([base, local, remote].some(s => s.featuredTripId !== undefined)) {
    const id = merge3(base.featuredTripId ?? null, local.featuredTripId ?? null, remote.featuredTripId ?? null, stats);
    state.featuredTripId = state.destinations.some(t => t.id === id) ? id : null;
  }
  if (!state.destinations.some(t => t.id === state.selectedId)) state.selectedId = state.destinations[0].id;
  return { state: withComments(state, comments), clashes: stats.clashes, movedPhotos: stats.moved };
}
module.exports = { mergeStates };
