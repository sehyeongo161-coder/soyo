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

const isPhoto = x => x !== null && typeof x === "object" && typeof x.id === "string" && x.id.length > 0;
const tripPhotos = trip => Array.isArray(trip?.photos) ? trip.photos.filter(isPhoto) : [];
const photoOwner = photo => PHOTO_OWNERS.includes(photo?.owner) ? photo.owner : "";
const photosOf = (trip, owner = ALL_PHOTOS) => tripPhotos(trip).filter(p => owner === ALL_PHOTOS || photoOwner(p) === owner);
const photoIds = state => new Set((state?.destinations || []).flatMap(t => tripPhotos(t).map(p => p.id)));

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

// 0은 날짜 미정. 직접 고른 일차가 없으면 촬영일로 계산하므로 여행 날짜를 바꿔도 따라간다.
function photoDay(trip, photo) {
  const count = trip.days.length;
  if (Number.isInteger(photo.day)) return photo.day >= 1 && photo.day <= count ? photo.day : 0;
  const start = trip.basic?.travelDate || "", taken = String(photo.takenAt || "").slice(0, 10);
  if (!dated(start) || !dated(taken)) return 0;
  const day = (Date.parse(taken) - Date.parse(start)) / DAY + 1;
  return day >= 1 && day <= count ? day : 0;
}
function dayLabel(trip, day) {
  if (!day) return "날짜 미정";
  const start = trip.basic?.travelDate || "";
  if (!dated(start)) return `${day}일차`;
  const d = new Date(Date.parse(start) + (day - 1) * DAY);
  return `${day}일차 · ${d.getUTCMonth() + 1}.${d.getUTCDate()} ${WEEKDAYS[d.getUTCDay()]}`;
}
function groupPhotos(trip, owner = ALL_PHOTOS) {
  const groups = new Map();
  for (const photo of photosOf(trip, owner)) {
    const day = photoDay(trip, photo);
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(photo);
  }
  // 촬영 시각이 없는 사진은 같은 날의 맨 뒤에 추가한 순서대로 둔다.
  const order = p => String(p.takenAt || "9999");
  return [...groups.entries()]
    .sort(([a], [b]) => (a || Infinity) - (b || Infinity))
    .map(([day, photos]) => ({
      day, label: dayLabel(trip, day),
      photos: photos.sort((a, b) => order(a).localeCompare(order(b)) || (a.addedAt || 0) - (b.addedAt || 0) || a.id.localeCompare(b.id)),
    }));
}
// 새 사진이 목록 아래쪽에 들어가도 어디에 담겼는지 알 수 있게 알려 준다.
function addedMessage(trip, added, failures) {
  const lines = [];
  if (added.length) {
    const places = groupPhotos({...trip, photos: added}).map(g => `${g.label} ${g.photos.length}장`);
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
module.exports = {PHOTO_OWNERS, ALL_PHOTOS, photoOwner, photosOf, MAX_PHOTOS, GRACE, tripPhotos, photoIds, readTakenAt, photoDay, dayLabel, groupPhotos, addedMessage, fitSize, nextStep};
