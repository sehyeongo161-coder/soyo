// 도도부현별 대표 여행지. 여행 데이터에는 국가(일본)와 도시만 저장한다.
const regions = {
  홋카이도: { 홋카이도: "삿포로 오타루 하코다테 비에이 후라노 아사히카와 노보리베쓰" },
  도호쿠: {
    아오모리현: "아오모리 히로사키", 이와테현: "모리오카 히라이즈미", 미야기현: "센다이 마쓰시마",
    아키타현: "아키타 가쿠노다테", 야마가타현: "야마가타 긴잔온천", 후쿠시마현: "후쿠시마 아이즈와카마쓰",
  },
  간토: {
    도쿄도: "도쿄 하치오지", 가나가와현: "요코하마 가마쿠라 하코네 에노시마", 지바현: "지바 나리타 우라야스",
    사이타마현: "사이타마 가와고에", 이바라키현: "미토 쓰쿠바", 도치기현: "닛코 우쓰노미야", 군마현: "마에바시 구사쓰온천",
  },
  주부: {
    아이치현: "나고야 이누야마", 시즈오카현: "시즈오카 아타미 이즈 하마마쓰", 야마나시현: "가와구치코 고후 후지요시다",
    나가노현: "나가노 마쓰모토 가루이자와", 기후현: "기후 다카야마 시라카와고 게로",
    니가타현: "니가타 에치고유자와", 도야마현: "도야마 다테야마", 이시카와현: "가나자와 고마쓰", 후쿠이현: "후쿠이 쓰루가",
  },
  간사이: {
    오사카부: "오사카 사카이", 교토부: "교토 우지 아마노하시다테", 효고현: "고베 히메지 아리마온천",
    나라현: "나라 요시노", 시가현: "오쓰 히코네", 와카야마현: "와카야마 시라하마 고야산", 미에현: "이세 쓰 도바",
  },
  주고쿠: {
    히로시마현: "히로시마 미야지마 오노미치", 오카야마현: "오카야마 구라시키", 야마구치현: "야마구치 시모노세키 이와쿠니",
    돗토리현: "돗토리 요나고", 시마네현: "마쓰에 이즈모",
  },
  시코쿠: {
    가가와현: "다카마쓰 나오시마 쇼도시마", 에히메현: "마쓰야마 이마바리", 도쿠시마현: "도쿠시마 나루토", 고치현: "고치 시만토",
  },
  규슈: {
    후쿠오카현: "후쿠오카 기타규슈 다자이후 이토시마", 사가현: "사가 가라쓰 우레시노", 나가사키현: "나가사키 사세보 대마도",
    구마모토현: "구마모토 아소 구로카와온천", 오이타현: "오이타 벳푸 유후인", 미야자키현: "미야자키 다카치호",
    가고시마현: "가고시마 야쿠시마 이부스키",
  },
  오키나와: { 오키나와현: "오키나와 나하 나고 이시가키 미야코지마" },
};

const popular = ["도쿄", "오사카", "후쿠오카", "기타규슈", "나고야", "히로시마"];
const destinations = Object.entries(regions).flatMap(([region, entries]) =>
  Object.entries(entries).flatMap(([prefecture, list]) =>
    list.split(" ").map(city => ({ region, prefecture, city }))));
const cities = destinations.map(d => d.city);
const normalize = text => String(text || "").replace(/\s+/g, "").replace(/큐슈/g, "규슈");
const byName = new Map(destinations.map(d => [d.city, d]));
function japanDestination(trip) {
  if (trip?.province !== "일본") return null;
  return byName.get(normalize(trip.municipality || trip.name)) || null;
}
function matchesJapan(d, query) {
  const q = normalize(query);
  return ["일본" + d.region + d.prefecture + d.city, "일본" + d.city, d.prefecture.slice(0, -1) + d.city]
    .some(label => label.includes(q));
}
function areaLabel(trip) {
  const d = japanDestination(trip);
  return d ? "일본 · " + d.prefecture + (trip.name === d.city ? "" : " " + d.city) : trip.province;
}
const prefectures = Object.values(regions).flatMap(group => Object.keys(group));
function prefectureOf(place) {
  return prefectures.includes(place) ? place : byName.get(normalize(place))?.prefecture;
}

// 하나의 현에 속한 도시별 기록과 현 자체에 표시한 방문을 모은다.
function prefectureStats(cityStats) {
  const result = Object.fromEntries(prefectures.map(name => [name, {
    visited: 0, planned: 0, trips: [], visits: [],
  }]));
  for (const [id, entry] of Object.entries(cityStats)) {
    if (!id.startsWith("일본:")) continue;
    const name = prefectureOf(id.slice(3));
    if (!name) continue;
    const stats = result[name];
    stats.visited += entry.visited;
    stats.planned += entry.planned;
    stats.trips.push(...entry.trips);
    stats.visits.push(...entry.visits);
  }
  for (const stats of Object.values(result)) {
    stats.visits.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  }
  return result;
}
module.exports = { regions, popular, destinations, cities, japanDestination, matchesJapan, areaLabel, prefectures, prefectureOf, prefectureStats };
