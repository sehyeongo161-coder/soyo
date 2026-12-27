// 사진첩의 순수 규칙. 여행 데이터에는 사진 번호와 날짜만 두고, 사진 파일은 photoStore가 따로 보관한다.
const {dated} = require("./model");
const DAY = 86400000;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
// 사진 정보도 공동 여행 문서(70만 바이트)에 함께 들어가므로 전체 장수를 제한한다.
const MAX_PHOTOS = 2000;
const GRACE = 7 * DAY;
// 둘이 같은 계정을 쓰므로, 누구 사진인지는 올릴 때 고른 이름으로 남긴다.
const PHOTO_OWNERS = ["세현", "장금"];
const ALL_PHOTOS = "전체";
// 하루 사진은 사람별 키로 두어야 기기 간 병합이 각자 따로 된다. 날짜만 있는 키는 주인을 모르는 예전 기록이다.
const dailyKey = (date, owner) => owner ? date + "/" + owner : date;
function parseDailyKey(key) {
  const [date, owner, ...rest] = String(key).split("/");
  if (rest.length || !dated(date) || (owner !== undefined && !PHOTO_OWNERS.includes(owner))) return null;
  return {date, owner: owner || ""};
}

const isPhoto = x => x !== null && typeof x === "object" && typeof x.id === "string" && x.id.length > 0;
const tripPhotos = trip => Array.isArray(trip?.photos) ? trip.photos.filter(isPhoto) : [];
const photoOwner = photo => PHOTO_OWNERS.includes(photo?.owner) ? photo.owner : "";
const photosOf = (trip, owner = ALL_PHOTOS) => tripPhotos(trip).filter(p => owner === ALL_PHOTOS || photoOwner(p) === owner);
const photoIds = state => new Set([
  ...(state?.destinations || []).flatMap(t => tripPhotos(t).map(p => p.id)),
  ...Object.values(state?.dailyPhotos || {}).filter(isPhoto).map(p => p.id),
]);

// 사진 파일 앞부분에서 촬영 시각을 읽는다. 카메라가 적은 현지 시각이라 시간대를 바꾸지 않는다.
function readTakenAt(buffer) {
  const view = new DataView(buffer);
  // JPEG와 HEIC 모두 "Exif\0\0" 다음에 TIFF 구조가 이어진다.
  for (let i = 0; i + 14 < view.byteLength; i++) {
    if (view.getUint8(i) !== 0x45 || view.getUint32(i) !== 0x45786966 || view.getUint16(i + 4) !== 0) continue;
    try {
      const found = readTiff(view, i + 6);
      if (found) return found;
    } catch {}
  }
  return "";
}
function readTiff(view, start) {
  const order = view.getUint16(start);
  if (order !== 0x4949 && order !== 0x4d4d) return "";
  const little = order === 0x4949;
  const u16 = at => view.getUint16(start + at, little), u32 = at => view.getUint32(start + at, little);
  if (u16(2) !== 42) return "";
  const find = (dir, tag) => {
    const count = u16(dir);
    for (let i = 0; i < count; i++) if (u16(dir + 2 + i * 12) === tag) return dir + 2 + i * 12;
    return 0;
  };
  const text = entry => {
    if (!entry) return "";
    const at = u32(entry + 8);
    let out = "";
    for (let i = 0; i < 19; i++) out += String.fromCharCode(view.getUint8(start + at + i));
    const m = out.match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/);
    return m && dated(`${m[1]}-${m[2]}-${m[3]}`) ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}` : "";
  };
  const root = u32(4), exif = find(root, 0x8769);
  // 0x9003은 촬영 시각, 0x0132는 파일이 바뀐 시각이다.
  return (exif && text(find(u32(exif + 8), 0x9003))) || text(find(root, 0x0132));
}

const dateOf = time => { const date = String(time || "").slice(0, 10); return dated(date) ? date : ""; };
// 여행 시작일을 정하지 않았으면 가장 먼저 찍은 날을 1일차로 본다.
function albumStart(trip) {
  const start = trip.basic?.travelDate || "";
  if (dated(start)) return start;
  return tripPhotos(trip).map(p => dateOf(p.takenAt)).filter(Boolean).sort()[0] || "";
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
  return start ? `${day}일차 · ${shortDate(Date.parse(start) + (day - 1) * DAY)}` : `${day}일차`;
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
      label: outside ? `${shortDate(Date.parse(outside))} · 여행 기간 밖` : dayLabel(trip, day, start),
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
// 일차 고르기에 보여 줄 칸과 장수. 비어 있는 일차도 바로 담을 수 있게 보여 준다.
function dayViews(trip, owner = ALL_PHOTOS) {
  const start = albumStart(trip), counts = new Map(), photos = photosOf(trip, owner);
  for (const p of photos) { const day = photoDay(trip, p, start); counts.set(day, (counts.get(day) || 0) + 1); }
  const views = [{view: "all", label: "모든 날", count: photos.length}, ...trip.days.map((_, i) => ({view: i + 1, label: `${i + 1}일차`, count: counts.get(i + 1) || 0}))];
  if (counts.get(0)) views.push({view: 0, label: "그 외", count: counts.get(0)});
  return views;
}
// 새 사진이 목록 아래쪽에 들어가도 어디에 담겼는지 알 수 있게 알려 준다.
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
const removalJob = (id, previous, at) => ({id, op: previous?.op === "put" ? "put" : "delete", at});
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
module.exports = {PHOTO_OWNERS, ALL_PHOTOS, dailyKey, parseDailyKey, photoOwner, photosOf, MAX_PHOTOS, GRACE, tripPhotos, photoIds, readTakenAt, photoDay, dayLabel, groupPhotos, dayViews, addedMessage, fitSize, removalJob, nextStep};
