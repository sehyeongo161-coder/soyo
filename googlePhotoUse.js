// 구글 사진의 이번 달 횟수와 장소 번호 형식. 횟수는 동기화되도록 여행 안에 기기별로 남긴다.
// trip.googlePhotos = { "YYYY-MM": { [deviceId]: 횟수 } }
const GOOGLE_PHOTO_MONTHLY_LIMIT = 950;
const GOOGLE_PLACE_ID = /^[A-Za-z0-9_-]{10,300}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DEVICE = /^[a-z0-9]+$/;
const isObject = x => x !== null && typeof x === "object" && !Array.isArray(x);
const isCount = x => Number.isSafeInteger(x) && x > 0;

// 구글의 월 사용량은 미국 태평양 시간으로 끊는다. 4~11월 1일 0시는 서머타임(UTC-7), 나머지는 UTC-8이라
// Intl 지원이 다른 기기에서도 같게 계산할 수 있다.
function photoMonth(now = new Date()) {
  const winter = new Date(now.getTime() - 8 * 3600000);
  const year = winter.getUTCFullYear(), next = winter.getUTCMonth() + 1;
  const summer = next >= 3 && next <= 10 && now.getTime() >= Date.UTC(year, next, 1, 7);
  return (summer ? new Date(Date.UTC(year, next, 1)) : winter).toISOString().slice(0, 7);
}
const nextPhotoMonth = month => Number(month.slice(5)) % 12 + 1;
function photoUseTotal(state, month) {
  let total = 0;
  for (const trip of state?.destinations || [])
    for (const count of Object.values(trip.googlePhotos?.[month] || {})) if (isCount(count)) total += count;
  return total;
}
// 이 기기가 이번 달에 본 장수. 여행 합계와 기기 저장소, 메모리의 {month, count} 중 가장 큰 값이라
// 여행을 지우거나 백업으로 되돌려도 줄지 않는다.
function ownPhotoUse(state, deviceId, month, ...records) {
  let trips = 0;
  for (const trip of state?.destinations || []) {
    const count = trip.googlePhotos?.[month]?.[deviceId];
    if (isCount(count)) trips += count;
  }
  return Math.max(trips, ...records.filter(x => x?.month === month && isCount(x.count)).map(x => x.count));
}
// 화면과 한도 판정에 쓰는 합계. 다른 기기 몫에 이 기기 값을 더한다.
const photoUsed = (state, deviceId, month, ...records) =>
  photoUseTotal(state, month) - ownPhotoUse(state, deviceId, month) + ownPhotoUse(state, deviceId, month, ...records);
// 여행들의 이 기기 합계가 own이 되게 사진을 본 여행의 값을 올리고 그 여행의 지난달 기록은 지운다. 값은 줄이지 않는다.
function setPhotoUse(state, tripId, deviceId, month, own) {
  const trip = state.destinations.find(t => t.id === tripId);
  // 늦게 반영하는 지난달 기록이 새 달 기록을 지우지 않게 한다.
  if (!trip || Object.keys(trip.googlePhotos || {}).some(key => key > month)) return state;
  const counts = trip.googlePhotos?.[month] || {}, current = counts[deviceId] || 0;
  const value = Math.max(own - (ownPhotoUse(state, deviceId, month) - current), current, 1);
  if (value === current) return state;
  const next = { ...trip, googlePhotos: { [month]: { ...counts, [deviceId]: value } } };
  return { ...state, destinations: state.destinations.map(t => t === trip ? next : t) };
}
// 저장본에서 형식에 맞는 횟수만 남긴다. 남는 것이 없으면 undefined.
function cleanPhotoUse(value) {
  const months = Object.entries(isObject(value) ? value : {}).filter(([key, counts]) => MONTH.test(key) && isObject(counts))
    .map(([key, counts]) => [key, Object.entries(counts).filter(([id, count]) => DEVICE.test(id) && isCount(count))])
    .filter(([, counts]) => counts.length);
  return months.length ? Object.fromEntries(months.map(([key, counts]) => [key, Object.fromEntries(counts)])) : undefined;
}
module.exports = { GOOGLE_PHOTO_MONTHLY_LIMIT, GOOGLE_PLACE_ID, photoMonth, nextPhotoMonth, photoUseTotal, ownPhotoUse, photoUsed, setPhotoUse, cleanPhotoUse };
