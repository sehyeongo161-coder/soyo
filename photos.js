// 사진첩의 순수 규칙. 여행 데이터에는 사진 번호와 날짜만 두고, 사진 파일은 photoStore가 따로 보관한다.
const {dated} = require("./model");
const DAY = 86400000;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
// 사진 정보도 공동 여행 문서(70만 바이트)에 함께 들어가므로 전체 장수를 제한한다.
const MAX_PHOTOS = 2000;
const GRACE = 7 * DAY;
// 둘이 같은 계정을 쓰므로, 누구 사진인지는 올릴 때 고른 이름으로 남긴다.
const PHOTO_OWNERS = ["세현", "장금"];
const TOGETHER_OWNER = "함께";
const DAILY_OWNERS = [TOGETHER_OWNER, ...PHOTO_OWNERS];
const ALL_PHOTOS = "전체";
// 하루 사진은 사람별(또는 둘이 함께) 키로 두어야 기기 간 병합이 각자 따로 된다. 날짜만 있는 키는 주인을 모르는 예전 기록이다.
const dailyKey = (date, owner) => owner ? date + "/" + owner : date;
// 두 기기가 같은 칸에 동시에 올린 두 번째 사진은 "날짜/주인/사진번호" 키로 같은 칸에 함께 둔다.
const extraDailyKey = (key, id) => key.split("/").concat("").slice(0, 2).join("/") + "/" + id;
function parseDailyKey(key) {
  const [date, owner, extra, ...rest] = String(key).split("/");
  if (rest.length || !dated(date) || (extra !== undefined && !/^[a-z0-9]+$/i.test(extra))) return null;
  if (owner !== undefined && !DAILY_OWNERS.includes(owner) && !(owner === "" && extra)) return null;
  return {date, owner: owner || "", ...(extra ? {extra} : {})};
}
const hasExtraDaily = dailyPhotos => Object.keys(dailyPhotos || {}).some(key => parseDailyKey(key)?.extra);
// 칸(날짜·주인)마다 사진을 모은다. 먼저 자리 잡은 사진이 앞에 온다.
function groupDaily(dailyPhotos) {
  const slots = new Map();
  for (const key of Object.keys(dailyPhotos || {}).sort()) {
    const parsed = parseDailyKey(key);
    if (!parsed || !dailyPhotos[key]) continue;
    const slot = dailyKey(parsed.date, parsed.owner);
    if (!slots.has(slot)) slots.set(slot, []);
    slots.get(slot).push({key, entry: dailyPhotos[key]});
  }
  return slots;
}

const isPhoto = x => x !== null && typeof x === "object" && typeof x.id === "string" && x.id.length > 0;
// 댓글은 하루 사진 기록 밖에 사진번호(편집본이면 원래 번호)별로 둔다. 사진·메모 수정이나 칸 이동과 섞이지 않는다.
const MAX_COMMENTS = 100;
const dailyPhotoIds = dailyPhotos => new Set(Object.values(dailyPhotos || {}).filter(isPhoto).map(p => p.editOf || p.id));
function cleanComment(x) {
  if (!x || typeof x.id !== "string" || !/^[a-z0-9]+$/i.test(x.id) || !PHOTO_OWNERS.includes(x.by) || !Number.isFinite(x.at)) return null;
  const text = typeof x.text === "string" ? x.text.trim().slice(0, 200).trim() : "";
  return text ? {id: x.id, by: x.by, text, at: x.at} : null;
}
function cleanComments(value) {
  const out = {};
  for (const [photo, list] of Object.entries(value !== null && typeof value === "object" && !Array.isArray(value) ? value : {})) {
    if (!/^[a-z0-9]+$/i.test(photo) || !Array.isArray(list)) continue;
    const seen = new Set();
    const kept = list.map(cleanComment).filter(x => x && !seen.has(x.id) && seen.add(x.id));
    if (kept.length) out[photo] = kept;
  }
  return out;
}
// 빈 목록이면 필드 자체를 없앤다.
function withComments(state, photoComments) {
  const next = {...state, photoComments};
  if (!Object.keys(photoComments).length) delete next.photoComments;
  return next;
}
const commentsOf = (state, photo) => Object.hasOwn(state.photoComments || {}, photo) ? state.photoComments[photo] : [];
function addComment(state, photo, comment) {
  const clean = cleanComment(comment), list = commentsOf(state, photo);
  if (!clean || !dailyPhotoIds(state.dailyPhotos).has(photo) || list.some(x => x.id === clean.id)) return state;
  return withComments(state, {...state.photoComments, [photo]: [...list, clean]});
}
// 답글은 "원댓글번호R새번호"를 번호로 쓴다(makeId는 소문자와 숫자뿐이다). 저장 형식이 그대로라 답글을 모르는 앱도 댓글로 보존한다.
// 답글에 단 답글도 같은 원댓글 아래에 둔다.
const rootOf = id => id.split("R")[0];
const replyId = (target, id) => rootOf(target) + "R" + id;
// 원댓글을 지워도 상대가 쓴 답글은 남긴다. 그때 root는 null이다.
function groupComments(list) {
  const threads = new Map();
  for (const comment of [...list].sort((a, b) => a.at - b.at)) {
    const id = rootOf(comment.id);
    if (!threads.has(id)) threads.set(id, {id, root: null, replies: []});
    if (comment.id === id) threads.get(id).root = comment; else threads.get(id).replies.push(comment);
  }
  return [...threads.values()];
}
// 최근 두 글만 보여도 접힌 원댓글을 삭제된 댓글로 표시하지 않는다.
function previewThreads(list) {
  const recent = [...list].sort((a, b) => a.at - b.at).slice(-2);
  return groupComments(recent).map(thread => {
    if (!thread.root) thread.hiddenBy = list.find(item => item.id === thread.id)?.by;
    return thread;
  });
}
function removeComment(state, photo, id) {
  const list = commentsOf(state, photo), kept = list.filter(x => x.id !== id);
  if (kept.length === list.length) return state;
  const photoComments = {...state.photoComments, [photo]: kept};
  if (!kept.length) delete photoComments[photo];
  return withComments(state, photoComments);
}
function pruneComments(state) {
  if (state.photoComments === undefined) return state;
  const photos = dailyPhotoIds(state.dailyPhotos), entries = Object.entries(state.photoComments);
  const kept = entries.filter(([photo, list]) => photos.has(photo) && list.length);
  if (entries.length && kept.length === entries.length) return state;
  return withComments(state, Object.fromEntries(kept));
}
const tripPhotos = trip => Array.isArray(trip?.photos) ? trip.photos.filter(isPhoto) : [];
const photoOwner = photo => PHOTO_OWNERS.includes(photo?.owner) ? photo.owner : "";
const photosOf = (trip, owner = ALL_PHOTOS) => tripPhotos(trip).filter(p => owner === ALL_PHOTOS || photoOwner(p) === owner);
// 일정 카드의 대표 사진. 저장 장소에 문자열 하나로만 두어 병합이 앞뒤를 섞지 않게 한다.
// "album:사진번호"는 사진첩 사진, "file:사진번호"는 카드에만 쓰려고 올린 파일이다.
const COVER = /^(album|file):([a-z0-9]+)$/i;
const coverOf = value => {
  const match = typeof value === "string" && COVER.exec(value);
  return match ? {kind: match[1], id: match[2]} : null;
};
const fileCoverId = value => { const cover = coverOf(value); return cover?.kind === "file" ? cover.id : ""; };
const coverFileIds = trip => Object.values(trip?.candidates || {})
  .flatMap(list => Array.isArray(list) ? list.map(x => fileCoverId(x?.cover)).filter(Boolean) : []);
// 직접 고른 사진 번호. 사진첩에서 지운 사진이나 잘못된 값이면 빈 문자열이고, 자동으로 고른 사진을 쓴다.
const resolveCover = (value, albumIds) => {
  const cover = coverOf(value);
  return cover?.kind === "file" || (cover?.kind === "album" && albumIds.has(cover.id)) ? cover.id : "";
};
// 사진첩 사진은 여기 넣지 않는다. 카드가 가리킨다는 이유로 지운 사진의 파일이 남으면 안 된다.
const photoIds = state => new Set([
  ...(state?.destinations || []).flatMap(t => [...tripPhotos(t).map(p => p.id), ...coverFileIds(t)]),
  ...Object.values(state?.dailyPhotos || {}).filter(isPhoto).map(p => p.id),
]);

// 사진 파일 앞부분에서 촬영 시각과 GPS 좌표를 읽는다.
function readTakenAt(buffer) {
  return readPhotoMetadata(buffer, false).takenAt;
}
function readTiff(view, start) {
  const order = view.getUint16(start);
  if (order !== 0x4949 && order !== 0x4d4d) return "";
  const little = order === 0x4949;
  const u16 = at => view.getUint16(start + at, little), u32 = at => view.getUint32(start + at, little);
  if (u16(2) !== 42) return "";
  const find = (dir, tag) => {
    if (start + dir + 2 > view.byteLength) return 0;
    const count = u16(dir);
    for (let i = 0; i < count; i++) {
      const pos = dir + 2 + i * 12;
      if (start + pos + 12 > view.byteLength) return 0;
      if (u16(pos) === tag) return pos;
    }
    return 0;
  };
  const text = entry => {
    // TIFF type 2(ASCII)이고 "YYYY:MM:DD HH:MM:SS" 19자를 담을 수 있는지 검증한다.
    if (!entry || u16(entry + 2) !== 2 || u32(entry + 4) < 19) return "";
    const at = u32(entry + 8);
    if (start + at + 19 > view.byteLength) return "";
    let out = "";
    for (let i = 0; i < 19; i++) out += String.fromCharCode(view.getUint8(start + at + i));
    const m = out.match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/);
    return m && dated(`${m[1]}-${m[2]}-${m[3]}`) ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}` : "";
  };
  const root = u32(4);
  // 0x9003은 촬영 시각, 0x0132는 파일이 바뀐 시각이다. Exif IFD가 손상됐어도 0x0132는 읽는다.
  let taken = "";
  try {
    const exif = find(root, 0x8769);
    if (exif) taken = text(find(u32(exif + 8), 0x9003));
  } catch {}
  return taken || text(find(root, 0x0132));
}
// 다시 그린 JPEG에는 촬영 정보가 없어 사진 앱이 저장한 시각으로 정리한다. 촬영 시각과 위치만 담은 EXIF를 맨 앞에 넣는다.
// 올릴 때는 시각만 넣고, 위치는 내려받을 때 그때의 기록에서 가져와 넣는다.
const TIME_EXIF_LENGTH = 148;
function withTakenAt(buffer, takenAt, gps) {
  let source = new Uint8Array(buffer);
  if (source[0] !== 0xff || source[1] !== 0xd8) return buffer;
  const place = Array.isArray(gps) && gps.length === 2 && gps.every(Number.isFinite)
    && Math.abs(gps[0]) <= 90 && Math.abs(gps[1]) <= 180 && (gps[0] || gps[1]) ? gps : null;
  if (source[2] === 0xff && source[3] === 0xe1) {
    // 이미 EXIF(FFE1)가 있으면 그대로 둔다. 앱이 시각만 넣어 둔 것이면 그 시각을 지키며 위치를 더한다.
    const saved = place && source[4] * 256 + source[5] === TIME_EXIF_LENGTH ? readTakenAt(buffer.slice(0, TIME_EXIF_LENGTH + 4)) : "";
    if (!saved) return buffer;
    takenAt = saved;
    source = source.subarray(TIME_EXIF_LENGTH + 2);
  }
  const m = String(takenAt || "").match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)/);
  const time = m && dated(m.slice(1, 4).join("-")) ? [...(m.slice(1, 4).join(":") + " " + m.slice(4, 7).join(":") + "\0")].map(ch => ch.charCodeAt(0)) : null;
  if (!time && !place) return buffer;
  const u16 = n => [n >> 8, n & 255], u32 = n => [...u16(n >>> 16), ...u16(n & 65535)];
  const tag = (id, type, count, value) => [...u16(id), ...u16(type), ...u32(count), ...value];
  const size = count => 2 + count * 12 + 4, dir = tags => [...u16(tags.length), ...tags.flat(), ...u32(0)];
  // 위치는 모두 TIFF 시작 기준이다. 기본 정보 다음에 촬영 정보와 시각 글자, GPS 정보와 좌표 순으로 놓는다.
  const exifAt = 8 + size((time ? 2 : 0) + (place ? 1 : 0)), textAt = exifAt + size(3);
  const gpsAt = time ? textAt + 60 : exifAt, degreesAt = gpsAt + size(5);
  // 도·분·초. 초는 1만분의 1까지 정수로 셈해 반올림이 60초로 넘치지 않게 한다.
  const degrees = value => {
    const all = Math.round(Math.abs(value) * 36000000);
    return [...u32(Math.floor(all / 36000000)), ...u32(1), ...u32(Math.floor(all / 600000) % 60), ...u32(1), ...u32(all % 600000), ...u32(10000)];
  };
  const ref = letter => [letter.charCodeAt(0), 0, 0, 0];
  const tiff = [0x4d, 0x4d, 0, 42, ...u32(8),
    ...dir([...(time ? [tag(0x0132, 2, 20, u32(textAt)), tag(0x8769, 4, 1, u32(exifAt))] : []), ...(place ? [tag(0x8825, 4, 1, u32(gpsAt))] : [])]),
    ...(time ? [...dir([tag(0x9000, 7, 4, [0x30, 0x32, 0x33, 0x30]), tag(0x9003, 2, 20, u32(textAt + 20)), tag(0x9004, 2, 20, u32(textAt + 40))]), ...time, ...time, ...time] : []),
    ...(place ? [...dir([tag(0, 1, 4, [2, 3, 0, 0]), tag(1, 2, 2, ref(place[0] < 0 ? "S" : "N")), tag(2, 5, 3, u32(degreesAt)),
      tag(3, 2, 2, ref(place[1] < 0 ? "W" : "E")), tag(4, 5, 3, u32(degreesAt + 24))]), ...degrees(place[0]), ...degrees(place[1])] : [])];
  const head = [0xff, 0xd8, 0xff, 0xe1, ...u16(tiff.length + 8), 0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const out = new Uint8Array(head.length + source.length - 2);
  out.set(head);
  out.set(source.subarray(2), head.length);
  return out.buffer;
}
// 촬영 시각이 없는 예전 하루 사진에 넣을 시각. 사진번호 앞 8자는 올린 시각이라(makeId) 그날 올렸으면 그 시각을, 아니면 그날 정오를 쓴다.
function dailyTakenAt(date, entry) {
  const at = parseInt(String(entry.editOf || entry.id).slice(0, 8), 36), d = new Date(at), two = n => String(n).padStart(2, "0");
  const day = [d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())].join("-");
  return date + "T" + (day === date ? [d.getHours(), d.getMinutes(), d.getSeconds()].map(two).join(":") : "12:00:00");
}
// EXIF GPS IFD(0x8825)에서 위도·경도를 읽는다. 멀티-EXIF(썸네일+원본) 파일도 끝까지 탐색한다.
function readTiffGps(view, start) {
  const order = view.getUint16(start);
  if (order !== 0x4949 && order !== 0x4d4d) return null;
  const little = order === 0x4949;
  const u16 = at => view.getUint16(start + at, little);
  const u32 = at => view.getUint32(start + at, little);
  if (u16(2) !== 42) return null;
  const find = (dir, tag) => {
    if (start + dir + 2 > view.byteLength) return 0;
    const count = u16(dir);
    for (let i = 0; i < count; i++) {
      const pos = dir + 2 + i * 12;
      if (start + pos + 12 > view.byteLength) return 0;
      if (u16(pos) === tag) return pos;
    }
    return 0;
  };
  const root = u32(4);
  const gpsPtr = find(root, 0x8825);
  if (!gpsPtr) return null;
  const gpsDir = u32(gpsPtr + 8);
  const latRefEntry = find(gpsDir, 0x0001);
  const latEntry = find(gpsDir, 0x0002);
  const lngRefEntry = find(gpsDir, 0x0003);
  const lngEntry = find(gpsDir, 0x0004);
  if (!latEntry || !lngEntry) return null;
  const readRef = (entry, allowed, fallback) => {
    if (!entry) return fallback;
    const ch = String.fromCharCode(view.getUint8(start + entry + 8)).toUpperCase();
    return allowed.includes(ch) ? ch : "";
  };
  const latRef = readRef(latRefEntry, ["N", "S"], "N");
  const lngRef = readRef(lngRefEntry, ["E", "W"], "E");
  if (!latRef || !lngRef) return null;
  const readDms = (entry) => {
    // TIFF type 5(RATIONAL) 및 count >= 3(도·분·초)인지 검증한다.
    if (u16(entry + 2) !== 5 || u32(entry + 4) < 3) return NaN;
    const off = u32(entry + 8);
    if (start + off + 24 > view.byteLength) return NaN;
    const rat = (k) => {
      const num = u32(off + k * 8), den = u32(off + k * 8 + 4);
      return den ? num / den : NaN;
    };
    return rat(0) + rat(1) / 60 + rat(2) / 3600;
  };
  let lat = readDms(latEntry);
  let lng = readDms(lngEntry);
  if (latRef === "S") lat = -lat;
  if (lngRef === "W") lng = -lng;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return [Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5];
}
function readExifGps(buffer) {
  return readPhotoMetadata(buffer, true, false).gps;
}
function readPhotoMetadata(buffer, wantGps = true, wantTime = true) {
  let takenAt = "", gps = null;
  if (!buffer) return { takenAt, gps };
  const view = new DataView(buffer);
  for (let i = 0; i + 14 < view.byteLength; i++) {
    if (view.getUint8(i) !== 0x45 || view.getUint32(i) !== 0x45786966 || view.getUint16(i + 4) !== 0) continue;
    if (wantTime && !takenAt) try { takenAt = readTiff(view, i + 6) || ""; } catch {}
    if (wantGps && !gps) try { gps = readTiffGps(view, i + 6) || null; } catch {}
    if ((!wantTime || takenAt) && (!wantGps || gps)) break;
  }
  return { takenAt, gps };
}

const KR_PROVINCE_SHORT = {
  서울특별시: "서울", 부산광역시: "부산", 대구광역시: "대구", 인천광역시: "인천",
  광주광역시: "광주", 대전광역시: "대전", 울산광역시: "울산", 세종특별자치시: "세종",
  경기도: "경기", 강원특별자치도: "강원", 강원도: "강원",
  충청북도: "충북", 충청남도: "충남",
  전북특별자치도: "전북", 전라북도: "전북", 전라남도: "전남",
  경상북도: "경북", 경상남도: "경남", 제주특별자치도: "제주", 제주도: "제주",
};
function shortenKrRegion(name) {
  const s = String(name || "").trim();
  return KR_PROVINCE_SHORT[s] || s;
}
// 역지오코딩 응답(Nominatim 또는 BigDataCloud)에서 보기 좋은 짧은 장소명을 만든다.
function formatReversePlace(data) {
  if (!data || typeof data !== "object") return "";
  const parts = [];
  const push = (v) => {
    const s = shortenKrRegion(v);
    if (!s || parts.includes(s)) return false;
    parts.push(s);
    return true;
  };
  if (data.address && typeof data.address === "object") {
    const a = data.address;
    const isKr = String(a.country_code || "").toLowerCase() === "kr";
    if (isKr) {
      push(a.city || a.province || a.state);
      push(a.county || a.borough || a.city_district);
      const local = shortenKrRegion(a.neighbourhood || a.quarter || a.suburb || a.town || a.village);
      if (local && local !== parts[0]) {
        // 예: "서울 성동구 성수동" 대신 "서울 성수동"처럼 간결하게 줄이되, 유효한 local이 있을 때만 교체한다.
        if (parts.length >= 2) parts[1] = local;
        else parts.push(local);
      }
      if (typeof data.name === "string" && data.name.trim() && !/^\d/.test(data.name.trim()) && parts.length < 2) {
        push(data.name.trim());
      }
    } else {
      push(a.country);
      push(a.city || a.town || a.state || a.province);
      if (parts.length < 2) push(a.borough || a.suburb || a.neighbourhood || a.village);
    }
  } else {
    const isKr = String(data.countryCode || "").toUpperCase() === "KR";
    if (isKr) {
      push(data.principalSubdivision || data.city);
      push(data.locality || data.city);
    } else {
      push(data.countryName);
      push(data.city || data.locality || data.principalSubdivision);
    }
  }
  return parts.slice(0, 2).join(" ").slice(0, 60);
}
// 해당 날짜가 진행 중인 여행 기간에 속하면 여행 지역명을 기본 장소로 제안한다.
function tripPlaceForDate(trips, date) {
  if (!Array.isArray(trips) || !dated(date)) return "";
  const targetMs = Date.parse(date);
  for (const t of trips) {
    const start = t?.basic?.travelDate || "";
    if (!dated(start)) continue;
    const startMs = Date.parse(start);
    const len = Math.max(1, Array.isArray(t.days) ? t.days.length : 1);
    const endMs = startMs + (len - 1) * DAY;
    if (targetMs >= startMs && targetMs <= endMs) {
      const region = [shortenKrRegion(t.province), String(t.municipality || "").trim()].filter(Boolean).join(" ");
      return (region || String(t.name || "").trim()).slice(0, 60);
    }
  }
  return "";
}

const dateOf = time => { const date = String(time || "").slice(0, 10); return dated(date) ? date : ""; };
// 사진 촬영일(EXIF) → 파일 수정일 → 기준 날짜 순으로 하루 한 장 날짜(YYYY-MM-DD)를 정한다.
function photoDateOf({ takenAt, savedAt, fallbackDate = "", maxDate = "" } = {}) {
  const fromExif = dateOf(takenAt);
  const fromFile = dateOf(savedAt);
  let date = fromExif || fromFile || (dated(fallbackDate) ? fallbackDate : "");
  if (date && dated(maxDate) && date > maxDate) date = maxDate;
  return { date, source: fromExif ? "exif" : fromFile ? "file" : "fallback" };
}
// 일괄 업로드 항목의 날짜·슬롯 충돌(기존 사진 존재 여부, 배치 내 중복 여부)을 계산한다.
function planDailyBatch(items, existingEntries = {}, maxDate = "") {
  const seen = new Map();
  const slots = groupDaily(existingEntries);
  const hasMaxDate = dated(maxDate);
  return items.map((item) => {
    const validFormat = dated(item.date);
    const isFuture = validFormat && hasMaxDate && item.date > maxDate;
    const validDate = validFormat && !isFuture;
    const slot = validDate ? dailyKey(item.date, item.owner) : "";
    // 첫 사진을 지워 두 번째 사진만 남은 칸도 이미 찬 칸이다.
    const found = slots.get(slot)?.[0];
    const key = found?.key || slot;
    const existing = found?.entry || null;
    // 교체 동의는 그때 본 날짜·칸·사진에만 유효하다. 그 뒤 하나라도 바뀌었으면 다시 물어본다.
    const target = item.overwriteTarget;
    const overwrite = !!item.overwrite && (!target || (target.key === key && target.id === (existing?.id || "")));
    const duplicate = !!(slot && seen.has(slot));
    const willUpload = validDate && !duplicate && (!existing || overwrite);
    if (slot && willUpload) seen.set(slot, item.uid);
    return {
      ...item,
      key,
      slot,
      validDate,
      isFuture,
      overwrite,
      hasExisting: !!existing,
      existingId: existing?.id || "",
      duplicate,
      willUpload,
    };
  });
}
// 여행 시작일을 정하지 않았으면 가장 먼저 찍은 날을 1일차로 본다.
function albumStart(trip) {
  const start = trip.basic?.travelDate || "";
  if (dated(start)) return start;
  let earliest = "";
  for (const photo of tripPhotos(trip)) {
    const date = dateOf(photo.takenAt);
    if (date && (!earliest || date < earliest)) earliest = date;
  }
  return earliest;
}
// 0은 날짜 미정. 직접 고른 일차가 없으면 촬영일로 계산하므로 여행 날짜를 바꿔도 따라간다.
function photoDay(trip, photo, start = albumStart(trip)) {
  const count = trip.days.length;
  if (Number.isInteger(photo.day)) return photo.day >= 1 && photo.day <= count ? photo.day : 0;
  // 파일 저장 시각(savedAt)은 촬영일이 아닐 수 있어, 정해 둔 여행 기간 안일 때만 쓴다.
  const taken = dateOf(photo.takenAt) || (dated(trip.basic?.travelDate || "") ? dateOf(photo.savedAt) : "");
  if (!start || !taken) return 0;
  const day = (Date.parse(taken) - Date.parse(start)) / DAY + 1;
  return day >= 1 && day <= count ? day : 0;
}
const shortDate = ms => { const d = new Date(ms); return `${d.getUTCMonth() + 1}.${d.getUTCDate()} ${WEEKDAYS[d.getUTCDay()]}`; };
function dayLabel(trip, day, start = albumStart(trip)) {
  if (!day) return "날짜 미정";
  return start ? `${day}일차 ${shortDate(Date.parse(start) + (day - 1) * DAY)}` : `${day}일차`;
}
// view는 "all", 일차 번호, 0(날짜 미정과 여행 기간 밖) 중 하나다.
function groupPhotos(trip, owner = ALL_PHOTOS, view = "all", start = albumStart(trip)) {
  const groups = new Map();
  for (const photo of photosOf(trip, owner)) {
    const day = photoDay(trip, photo, start);
    if (view !== "all" && view !== day) continue;
    // 여행 기간 밖에서 찍은 사진도 찍은 날짜끼리 묶는다.
    const outside = day || Number.isInteger(photo.day) ? "" : dateOf(photo.takenAt);
    const key = day ? "day" + day : outside || "none";
    if (!groups.has(key)) groups.set(key, {
      key, day, photos: [], order: day ? "1" + String(day).padStart(4, "0") : outside ? "2" + outside : "3",
      label: outside ? `${shortDate(Date.parse(outside))} (여행 기간 밖)` : dayLabel(trip, day, start),
    });
    groups.get(key).photos.push(photo);
  }
  // 촬영 시각이 없는 사진은 같은 날의 맨 뒤에 추가한 순서대로 둔다.
  const order = p => String(p.takenAt || "9999");
  return [...groups.values()].sort((a, b) => a.order.localeCompare(b.order)).map(({key, day, label, photos}) => ({
    key, day, label,
    photos: photos.sort((a, b) => order(a).localeCompare(order(b)) || (a.addedAt || 0) - (b.addedAt || 0) || a.id.localeCompare(b.id)),
  }));
}
// 촬영 기기의 시각을 그대로 쓴다. 자정 이후의 밤도 해당 날짜의 첫 부분에 둔다.
function periodIndex({ takenAt }) {
  const time = typeof takenAt === "string" && /^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d/.exec(takenAt);
  if (!time) return 5;
  const hour = Number(time[1]);
  return hour < 6 ? 0 : hour < 11 ? 1 : hour < 17 ? 2 : hour < 21 ? 3 : 4;
}

function periodLabel(photos) {
  const index = periodIndex(photos[0]);
  if (index === 5) return "시간 미상";
  const first = photos[0].takenAt.slice(11, 16);
  const name = ["밤", "아침", "낮", "저녁", "밤"][index];
  const last = photos[photos.length - 1].takenAt.slice(11, 16);
  return name + " " + (first === last ? first : first + "~" + last);
}

function albumGroups(trip, owner, view) {
  return groupPhotos(trip, owner, view).map(group => {
    const buckets = [];
    for (const photo of group.photos) {
      const index = periodIndex(photo);
      const bucket = buckets[index] ||= { key: group.key + "/" + index,
        photos: [] };
      bucket.photos.push(photo);
    }
    const periods = buckets.filter(Boolean);
    for (const period of periods) {
      if (period !== buckets[5]) period.photos.sort((a, b) => a.takenAt.slice(11, 19).localeCompare(b.takenAt.slice(11, 19)));
      period.label = periodLabel(period.photos);
    }
    return { ...group, periods, photos: periods.flatMap(p => p.photos) };
  });
}

function ownerSections(photos) {
  const buckets = new Map();
  for (const photo of photos) {
    const who = photoOwner(photo);
    if (!buckets.has(who)) buckets.set(who, []);
    buckets.get(who).push(photo);
  }
  const sections = [];
  for (const who of PHOTO_OWNERS) {
    if (buckets.has(who)) {
      sections.push({ owner: who, label: who, photos: buckets.get(who) });
      buckets.delete(who);
    }
  }
  for (const [who, list] of buckets.entries()) {
    sections.push({ owner: who, label: who || "미분류", photos: list });
  }
  return sections;
}

// 화면에 보이는 그룹의 일차를 재사용한다. 직접 지정한 값과 자동 분류 결과는 구분한다.
function photoSelection(groups, ids) {
  const chosen = [];
  let day = 0, assigned;
  for (const group of groups) {
    for (const p of group.photos) {
      if (!ids.has(p.id)) continue;
      if (!chosen.length) {
        day = group.day;
        assigned = p.day;
      } else {
        if (day !== group.day) day = 0;
        if (assigned !== p.day) assigned = null;
      }
      chosen.push(p);
    }
  }
  return { chosen, day, assigned };
}

// 일차 고르기에 보여 줄 칸과 장수. 비어 있는 일차도 바로 담을 수 있게 보여 준다.
function dayViews(trip, owner = ALL_PHOTOS) {
  const start = albumStart(trip), counts = new Map(), photos = photosOf(trip, owner);
  for (const p of photos) { const day = photoDay(trip, p, start); counts.set(day, (counts.get(day) || 0) + 1); }
  const views = [{view: "all", label: "모든 날", count: photos.length}, ...trip.days.map((_, i) => ({view: i + 1, label: `${i + 1}일차`, count: counts.get(i + 1) || 0}))];
  if (counts.get(0)) views.push({view: 0, label: "그 외", count: counts.get(0)});
  return views;
}
// 새 사진이 목록 아래쪽에 들어가도 어디에 담겼는지 알 수 있게 알려 준다.
// 큰 원본은 하나씩 연다. 첫 장과 마지막 묶음은 기다리지 않고 앨범에 반영한다.
async function importTripPhotos(files, { processFile, commit, progress, active, listen }) {
  const added = [], failed = [], failures = [];
  let pending = [], timer;
  const flush = () => {
    clearTimeout(timer);
    if (!pending.length || !active()) return;
    const batch = pending;
    pending = [];
    commit(batch);
    added.push(...batch);
  };
  const unsubscribe = listen?.(flush);
  try {
    for (let i = 0; i < files.length && active(); i++) {
      progress(i, added.length);
      let photo;
      try {
        photo = await processFile(files[i]);
      } catch (error) {
        if (error?.name === "QuotaExceededError") {
          failed.push(...files.slice(i));
          failures.push(...files.slice(i).map(() => "full"));
          break;
        }
        failed.push(files[i]);
        failures.push(error?.step || "");
        continue;
      }
      if (!active()) break;
      pending.push(photo);
      if (!added.length || pending.length === 3) flush();
      else if (pending.length === 1) timer = setTimeout(flush, 600);
    }
  } finally {
    unsubscribe?.();
    flush();
  }
  return { added, failed, failures };
}
function addedMessage(trip, added, failures) {
  const lines = [];
  if (added.length) {
    const places = groupPhotos({...trip, photos: added}, ALL_PHOTOS, "all", albumStart({...trip, photos: [...tripPhotos(trip), ...added]})).map(g => `${g.label} ${g.photos.length}장`);
    lines.push(`${photoOwner(added[0])} 사진 ${added.length}장을 담았어요. (${places.join(", ")})`);
  }
  if (failures.length) {
    const reason = {
      read: "휴대폰에서 사진을 읽지 못했어요. 클라우드에만 있는 사진이면 먼저 휴대폰에 내려받아 주세요.",
      open: "이 브라우저에서 열 수 없는 사진이에요. JPG나 PNG로 바꿔 다시 추가해 주세요.",
      shrink: "사진 크기를 줄이지 못했어요. 한 번에 몇 장씩만 골라 주세요.",
      store: "이 기기에 저장하지 못했어요. 시크릿 모드나 카카오톡 안이라면 Safari나 Chrome에서 열어 주세요.",
      full: "이 기기의 저장 공간이 부족해요.",
    }[failures[0]] || "잠시 뒤 다시 시도해 주세요.";
    lines.push(`${failures.length}장은 담지 못했어요. ${reason}`);
  }
  return lines.join("\n");
}
// 지운 사진에 남겨 둘 할 일. 아직 올리지 못한 사진은 올릴 일을 그대로 두어, 합쳐지며 되살아나면 이어서 올린다.
// 되살아나지 않으면 nextStep이 7일 뒤에 똑같이 없앤다.
const removalJob = (id, previous, at) => previous?.op === "put" ? {...previous, at} : {id, op: "delete", at};
// 다른 기기가 지웠지만 이 기기의 수정으로 되살아난 사진. 파일은 이미 지워졌을 수 있어 다시 올려야 한다.
const revivedPhotoIds = (base, remote, next) => {
  const before = photoIds(base), there = photoIds(remote);
  return [...photoIds(next)].filter(id => before.has(id) && !there.has(id));
};
// 긴 변을 줄인 크기. 원본보다 키우지 않는다.
function fitSize(width, height, longest) {
  const scale = Math.min(1, longest / Math.max(width, height));
  return {width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale))};
}
// 기기에 남겨 둔 할 일을 지금 어떻게 처리할지 정한다.
// 다른 기기의 수정과 합쳐지며 사진이 되살아날 수 있어, 지운 사진의 파일은 7일 뒤에 없앤다.
function nextStep(entry, {used, canUpload, settled, now}) {
  if (used && entry.op === "put") return canUpload ? "upload" : "wait";
  if (now - entry.at < GRACE || !settled) return "wait";
  return used ? "forget" : "erase";
}
module.exports = {periodLabel, albumGroups, ownerSections, albumStart, photoSelection, importTripPhotos, readPhotoMetadata, PHOTO_OWNERS, TOGETHER_OWNER, DAILY_OWNERS, ALL_PHOTOS, dailyKey, extraDailyKey, parseDailyKey, hasExtraDaily, groupDaily, photoOwner, photosOf, MAX_PHOTOS, GRACE, tripPhotos, photoIds, readTakenAt, readExifGps, formatReversePlace, tripPlaceForDate, photoDateOf, planDailyBatch, photoDay, dayLabel, groupPhotos, dayViews, addedMessage, fitSize, removalJob, revivedPhotoIds, nextStep, MAX_COMMENTS, dailyPhotoIds, cleanComments, withComments, addComment, removeComment, pruneComments, commentsOf, withTakenAt, replyId, rootOf, groupComments, previewThreads, dailyTakenAt, coverOf, fileCoverId, coverFileIds, resolveCover};
