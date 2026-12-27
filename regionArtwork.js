// Shared 24 × 24 outlines. Colour belongs to the destination, even for shared motifs.
const outlines = {
  bowl: "M3 10h18c0 5-4 9-9 9s-9-4-9-9ZM8 21h8M7 7q3-1 2-4m4 4q3-1 2-4",
  orange: "M12 7C1 4 1 21 12 21S23 4 12 7ZM12 7l-1-4m1 3q2-5 7-3-1 4-7 3",
  flower: "M12 14.7V21M12 19Q14 16 18 16M9 6a3 3 0 0 1 6 0A3 3 0 0 1 17 11.7A3 3 0 0 1 12 15A3 3 0 0 1 7 11.7A3 3 0 0 1 9 6ZM13.3 9.8a1.3 1.3 0 1 1-2.6 0a1.3 1.3 0 1 1 2.6 0Z",
  tea: "M4 10h12v5a6 6 0 0 1-12 0ZM16 11h2a3 3 0 0 1 0 6h-2M8 6c0-2 2-2 2-4m3 4c0-2 2-2 2-4M3 22h15",
  peaks: "M3 20 9 5l6 15ZM13 15l4-7 5 12h-7",
  bridge: "M2.5 16h19M6 5v15M18 5v15M2.5 11 6 6q6 12 12 0l3.5 5M10 12v4m4-4v4",
  tower: "M12 2v4M8 6h8v4H8ZM11 10l-1 10m3-10 1 10M5 21h14",
  firefly: "M9 9h6v8a3 3 0 0 1-6 0ZM9 10C1 3 1 15 9 13m6-3c8-7 8 5 0 3M10 9Q8 3 12 4Q16 3 14 9M9 16h6",
  pavilion: "M3 10 7 5h10l4 5ZM6 10v9m6-9v9m6-9v9M3 20h18",
  bread: "M5 12C1 8 6 3 9 6c1-3 5-3 6 0 4-2 8 3 4 6v8H5ZM9 10V8m6 2V8",
  gate: "M3 10Q6 9 8 5H16Q18 9 21 10ZM5 10V20H9V17A3 3 0 0 1 15 17V20H19V10M3 13H21",
  plane: "M3 10L5 8L11 9L16.5 3.5Q19 1 21 3T20 8L15 13L16 19L14 21L11 16L7 19V21L3 17H5L8 13Z",
  snow: "M2 19L10 5L18 19ZM14 12L17 8L22 19H18M7 11L10 12.5L13 11",
  chestnut: "M12 4C10 7 4 8 4 14Q4 20 12 20T20 14C20 8 14 7 12 4ZM4.5 16Q12 12 19.5 16",
  book: "M12 7Q8 4 3 5V18Q8 17 12 20Q16 17 21 18V5Q16 4 12 7V20",
  apple: "M12 8C5 4 2 12 6 18Q8 22 12 20Q16 22 18 18C22 12 19 4 12 8ZM12 8Q12 4 16 3M12 7L9 4",
  pagoda: "M7 4H17V7H7ZM9 7Q9 14 6 20H18Q15 14 15 7M4 20H20M11 11H13V14H11Z",
  whale: "M3 14C3 8 10 7 14 11Q18 14 19 9L17 6Q20 6 21 8V12Q21 20 11 20Q3 20 3 14ZM3 15Q6 17 10 15M8 6L6 4M11 6L13 4",
  sea: "M3 13Q5 11 8 13T14 13T21 13M3 18Q5 16 8 18T14 18T21 18M13 7A3 3 0 1 0 19 7A3 3 0 1 0 13 7",
  cherry: "M12 6C9 0 3 5 7 9C0 9 2 17 8 15C4 21 12 23 12 17C13 23 21 21 17 15C23 17 24 9 17 9C21 5 15 0 12 6ZM12 11V13M11 12H13",
  compass: "M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM16 8L13.5 13.5L8 16L10.5 10.5Z",
  stoneTower: "M12 2V5M6 8L9 5H15L18 8ZM8 8V11L4 14H20L16 11V8M8 11H16M6 14V20M10 14V20M14 14V20M18 14V20M3 20H21",
  maple: "M12 21V14M12 18L4 19L6 16L2 11L7 12L8 8L10 10L12 3L14 10L16 8L17 12L22 11L18 16L20 19L12 18",
  rice: "M5 21L16 10M9 17Q4 15 6 10Q11 12 9 17Q14 15 16 19Q12 22 9 17ZM13 13Q8 11 10 6Q15 8 13 13Q18 11 20 15Q16 18 13 13ZM16 10Q14 4 20 3Q21 9 16 10Z",
  cheese: "M3 12L15 5Q20 7 21 12V20H3ZM3 12H21M7 16H8M15 16H16M13 9H14",
  jar: "M6 5H18M8 5V8Q2 13 7 20Q12 22 17 20Q22 13 16 8V5M8 8H16M6 11Q12 13 18 11",
  cliff: "M3 5H14L16 9H19L21 16H3M6 5L8 16M11 5L13 16M3 20Q6 18 9 20T15 20T21 20",
  cable: "M2 8L22 3M12 6V10M7 10H17Q20 10 20 14V17Q20 20 17 20H7Q4 20 4 17V14Q4 10 7 10ZM4 16H20M12 10V16",
  reeds: "M5 21V11M12 21V8M19 21V13M5 11Q2 7 5 5Q8 7 5 11ZM12 8Q9 5 12 2Q15 5 12 8ZM19 13Q16 9 19 7Q22 9 19 13ZM12 19L16 15M5 18L8 15",
  pear: "M12 7C8 7 9 10 6 13C3 17 6 21 12 21S21 17 18 13C15 10 16 7 12 7ZM12 7L11 3M12 6Q13 2 18 3Q17 7 12 6Z",
  bamboo: "M8 3V21M5.5 9H10.5M5.5 15H10.5M15 10V21M13 16H17M8 6Q12 2 18 4Q15 8 8 6ZM15 13Q17 9 21 10Q20 14 15 13Z",
  train: "M8 3H16Q19 3 19 6V14Q19 17 16 17H8Q5 17 5 14V6Q5 3 8 3ZM5 10H19M8 13.5H9M15 13.5H16M9 17L5 21M15 17L19 21M7 20H17",
  teaField: "M3 11Q11 10 21 20M3 15Q9 14 15 21M3 19Q5 18 8 21M10 12Q15 8 21 9M15 15Q18 13 21 13M4 6Q7 2 11 6",
  dolmen: "M3 10L6 6L16 5L21 9L20 12H4ZM7 12L5 20H10L11 12M14 12L15 20H19L18 12M3 20H21",
  forest: "M9 3L4 10H6L2 17H16L12 10H14ZM9 17V21M15 8L17 5L21 11H19L22 17H19M17 17V21",
  vase: "M8 3H16M9 3Q12 7 7 10Q1 14 9 20H15Q23 14 17 10Q12 7 15 3M9 8H15M8 20H16",
  sunset: "M3 15H21M6 15A6 6 0 0 1 18 15M12 3V5M4 6L6 8M20 6L18 8M6 19H18",
  onion: "M9 3L10 7C10 9 4 10 4 15S9 21 12 21S20 20 20 15S14 9 14 7L15 3M12 9Q6 15 12 21Q18 15 12 9Z",
  butterfly: "M12 11C3 0 0 8 6 13C1 19 9 23 12 15C15 23 23 19 18 13C24 8 21 0 12 11V15M12 10L10 5M12 10L14 5",
  fish: "M3 12Q10 3 17 11L21 7V17L17 13Q10 21 3 12ZM10 8Q13 12 10 16M7 12H7.4",
  sole: "M1.5 12C1.5 9 4 8 7.5 8.2C13 8.5 18 10.5 22.5 12C18 13.5 13 15.5 7.5 15.8C4 16 1.5 15 1.5 12ZM5 11.5H5.2M9 10.5Q10 12 9 13.5",
  tide: "M3 8Q5 6 8 8T14 8T21 8M3 13H9L4 20M21 13H15L20 20M12 13V15M12 19V21",
  tulip: "M5 4L9 7L12 3L15 7L19 4V9A7 6 0 0 1 5 9ZM12 15V21Q17 21 19 17M12 21L6 17",
  lantern: "M12 2V5M8 5H16Q24 11 16 17H8Q0 11 8 5ZM12 5Q6 11 12 17Q18 11 12 5ZM9 20H15M12 17V22",
  sail: "M3 16H21L18 20H6ZM12 16V3L4 13H12M15 6L20 13H15",
  crown: "M4 16L3 6L8 11L12 4L16 11L21 6L20 16ZM5 20H19",
  pagodaTemple: "M12 2V5L7 10H17L12 5M8 10L4 15H20L16 10M6 15V20M18 15V20M12 15V20M3 20H21",
  footprint: "M8 12Q1 7 4 6Q6 4 10 9Q9 3 12 3Q15 3 14 9Q18 4 20 6Q23 7 16 12Q14 14 15 17Q15 21 12 21Q9 21 9 17Q10 14 8 12Z",
  coffee: "M4 9H16V13A6 6 0 0 1 4 13ZM16 10H18A3 3 0 0 1 18 16H16M3 21H19M8 6L9 3M12 6L13 3",
  squid: "M6 14Q5 8 12 3Q19 8 18 14ZM7 14V18L5 20M10 14V21M14 14V21M17 14V18L19 20",
  wave: "M2 18C8 18 7 3 16 5Q20 5 22 10C16 6 13 16 21 17M3 21Q7 19 11 21T21 21M10 15Q11 11 14 9",
  fuji: "M2 19L8 12L10 7H14L16 12L22 19ZM8 12L11 13L13 11L16 13M17 5A2 2 0 1 0 21 5A2 2 0 1 0 17 5",
  taipei: "M12 2V5M8 5H16L15 10H9ZM8 10H16L15 15H9ZM8 15H16L15 20H9ZM5 20H19",
  hat: "M2 14L12 5L22 14Q12 18 2 14ZM8 15L12 5L16 15M8 16Q12 24 16 16",
  hotel: "M2 5H22Q20 9 17 9H7Q4 9 2 5ZM5 9V20M8 9V20M11 9V20M14 9V20M17 9V20M20 9V20",
  skyline: "M3 20V10H8V6H11V3M8 6H14V20M8 10V20M14 12L20 9V20M2 20H22",
  dome: "M12 2V5M5 12A7 7 0 0 1 19 12ZM6 12V20M18 12V20M10 20V17A2 2 0 0 1 14 17V20M3 20H21",
  globe: "M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM3 12H21M12 3Q4 12 12 21Q20 12 12 3Z",
  tokyo: "M12 2V5M10 5H14V8H10ZM10 8Q9 16 5 21M14 8Q15 16 19 21M7 13H17M7 17L17 21M17 17L7 21",
  castle: "M12 3L6 7H18ZM8 7V10L4 13H20L16 10V7M8 10H16M6 13V16L3 20H21L18 16V13M6 16H18",
  eiffel: "M12 2L10 10Q9 16 4 21H9Q12 14 15 21H20Q15 16 14 10ZM8 10H16M7 15H17",
  clock: "M7 21V8L12 3L17 8V21M6 8H18M5 21H19M9 13A3 3 0 1 0 15 13A3 3 0 1 0 9 13Z",
};

const regions = {
  // 국내
  "서울": { d: outlines.tower, label: "남산타워", color: "#505AC1" },
  "인천": { d: outlines.plane, label: "비행기", color: "#2081AC" },
  "경기": { d: outlines.gate, label: "수원화성", color: "#557294" },
  "강원": { d: outlines.snow, label: "설산", color: "#3980A6" },
  "충남": { d: outlines.chestnut, label: "밤", color: "#966039" },
  "세종": { d: outlines.book, label: "한글책", color: "#6D57AE" },
  "대전": { d: outlines.bread, label: "빵", color: "#A56331" },
  "충북": { d: outlines.apple, label: "사과", color: "#BB4450" },
  "경북": { d: outlines.pagoda, label: "첨성대", color: "#886345" },
  "대구": { d: outlines.apple, label: "사과", color: "#D13C4E" },
  "울산": { d: outlines.whale, label: "고래", color: "#237C9A" },
  "부산": { d: outlines.bridge, label: "광안대교", color: "#236AC8" },
  "전북": { d: outlines.bowl, label: "비빔밥", color: "#B35138" },
  "광주": { d: outlines.peaks, label: "무등산", color: "#308267" },
  "전남": { d: outlines.sea, label: "다도해", color: "#097F94" },
  "경남": { d: outlines.cherry, label: "벚꽃", color: "#C34379" },
  "제주": { d: outlines.orange, label: "감귤", color: "#DA680D" },
  "기타": { d: outlines.compass, label: "나침반", color: "#506D60" },
  // 해외
  "일본": { d: outlines.fuji, label: "후지산", color: "#C44357" },
  "대만": { d: outlines.taipei, label: "타이베이101", color: "#148475" },
  "태국": { d: outlines.pagodaTemple, label: "사원", color: "#AA711A" },
  "베트남": { d: outlines.hat, label: "논라", color: "#368557" },
  "싱가포르": { d: outlines.hotel, label: "마리나베이", color: "#3468B2" },
  "홍콩": { d: outlines.skyline, label: "스카이라인", color: "#814D9F" },
  "미국": { d: outlines.skyline, label: "스카이라인", color: "#4858AC" },
  "유럽": { d: outlines.dome, label: "돔", color: "#905C53" },
  "기타 해외": { d: outlines.globe, label: "지구본", color: "#407288" },
};

const cities = {
  // 전북
  "전주": { d: outlines.bowl, label: "비빔밥", color: "#CD5140" },
  "군산": { d: outlines.sole, label: "박대", color: "#B98B5E" },
  "익산": { d: outlines.stoneTower, label: "미륵사지석탑", color: "#866443" },
  "정읍": { d: outlines.maple, label: "내장산단풍", color: "#C1482B" },
  "남원": { d: outlines.pavilion, label: "광한루", color: "#AF456A" },
  "김제": { d: outlines.rice, label: "벼", color: "#987920" },
  "완주": { d: outlines.peaks, label: "대둔산", color: "#367F61" },
  "진안": { d: outlines.peaks, label: "마이산", color: "#147F80" },
  "무주": { d: outlines.firefly, label: "반딧불이", color: "#8051BD" },
  "장수": { d: outlines.apple, label: "사과", color: "#B83948" },
  "임실": { d: outlines.cheese, label: "치즈", color: "#B27A0C" },
  "순창": { d: outlines.jar, label: "고추장항아리", color: "#B2472E" },
  "고창": { d: outlines.rice, label: "청보리", color: "#67802C" },
  "부안": { d: outlines.cliff, label: "채석강", color: "#387696" },
  // 전남
  "목포": { d: outlines.cable, label: "해상케이블카", color: "#286FA9" },
  "여수": { d: outlines.bridge, label: "밤바다", color: "#5456B7" },
  "순천": { d: outlines.reeds, label: "갈대", color: "#967522" },
  "나주": { d: outlines.pear, label: "배", color: "#9A7A19" },
  "광양": { d: outlines.flower, label: "매화", color: "#C14B70" },
  "담양": { d: outlines.bamboo, label: "대나무", color: "#25804C" },
  "곡성": { d: outlines.train, label: "기차마을", color: "#306FAD" },
  "구례": { d: outlines.flower, label: "산수유", color: "#AA7D06" },
  "고흥": { d: outlines.orange, label: "유자", color: "#BE7800" },
  "보성": { d: outlines.teaField, label: "녹차밭", color: "#538129" },
  "화순": { d: outlines.dolmen, label: "고인돌", color: "#68755D" },
  "장흥": { d: outlines.forest, label: "편백숲", color: "#207A57" },
  "강진": { d: outlines.vase, label: "청자", color: "#268376" },
  "해남": { d: outlines.sunset, label: "땅끝", color: "#CA5A23" },
  "영암": { d: outlines.peaks, label: "월출산", color: "#68649D" },
  "무안": { d: outlines.onion, label: "양파", color: "#97528D" },
  "함평": { d: outlines.butterfly, label: "나비", color: "#975AC2" },
  "영광": { d: outlines.fish, label: "굴비", color: "#217C92" },
  "장성": { d: outlines.forest, label: "축령산", color: "#418143" },
  "완도": { d: outlines.sea, label: "바다", color: "#128392" },
  "진도": { d: outlines.tide, label: "바닷길", color: "#2B76BA" },
  "신안": { d: outlines.tulip, label: "튤립", color: "#BD4577" },
  // 경남
  "창원": { d: outlines.cherry, label: "벚꽃", color: "#C44867" },
  "진주": { d: outlines.lantern, label: "유등", color: "#BE4E43" },
  "통영": { d: outlines.sail, label: "돛단배", color: "#1973B6" },
  "사천": { d: outlines.plane, label: "비행기", color: "#4175B9" },
  "김해": { d: outlines.crown, label: "가야왕관", color: "#AB710B" },
  "밀양": { d: outlines.pavilion, label: "영남루", color: "#9E5244" },
  "거제": { d: outlines.cliff, label: "해안절벽", color: "#217B87" },
  "양산": { d: outlines.pagodaTemple, label: "통도사", color: "#855445" },
  "의령": { d: outlines.bridge, label: "구름다리", color: "#46745B" },
  "함안": { d: outlines.flower, label: "연꽃", color: "#B04C85" },
  "창녕": { d: outlines.reeds, label: "우포늪", color: "#83802E" },
  "고성": { d: outlines.footprint, label: "공룡발자국", color: "#667D39" },
  "남해": { d: outlines.teaField, label: "다랭이논", color: "#55803C" },
  "하동": { d: outlines.tea, label: "녹차", color: "#28824E" },
  "산청": { d: outlines.peaks, label: "지리산", color: "#337A68" },
  "함양": { d: outlines.forest, label: "상림", color: "#468047" },
  "거창": { d: outlines.apple, label: "사과", color: "#C84132" },
  "합천": { d: outlines.book, label: "팔만대장경", color: "#8B5735" },
  // 그 외 국내 도시
  "서귀포": { d: outlines.orange, label: "감귤", color: "#C96215" },
  "수원": { d: outlines.gate, label: "화성", color: "#686790" },
  "강릉": { d: outlines.coffee, label: "커피", color: "#875C42" },
  "춘천": { d: outlines.bowl, label: "닭갈비", color: "#BB5032" },
  "속초": { d: outlines.squid, label: "오징어", color: "#AA5083" },
  "평창": { d: outlines.snow, label: "설산", color: "#337CB4" },
  "경주": { d: outlines.pagoda, label: "첨성대", color: "#A66B2B" },
  "안동": { d: outlines.pavilion, label: "하회마을", color: "#94653C" },
  "공주": { d: outlines.chestnut, label: "밤", color: "#8E502F" },
  "청송": { d: outlines.apple, label: "사과", color: "#CE493E" },
  "영주": { d: outlines.apple, label: "사과", color: "#B33F54" },
  "양양": { d: outlines.wave, label: "서핑", color: "#087E9F" },
  // 해외 도시
  "도쿄": { d: outlines.tokyo, label: "도쿄타워", color: "#CC4132" },
  "오사카": { d: outlines.castle, label: "오사카성", color: "#287C6B" },
  "후쿠오카": { d: outlines.bowl, label: "라멘", color: "#AF592F" },
  "타이베이": { d: outlines.taipei, label: "타이베이101", color: "#127D78" },
  "방콕": { d: outlines.pagodaTemple, label: "사원", color: "#AE6F20" },
  "다낭": { d: outlines.bridge, label: "다리", color: "#297BAB" },
  "뉴욕": { d: outlines.skyline, label: "스카이라인", color: "#4357A1" },
  "파리": { d: outlines.eiffel, label: "에펠탑", color: "#895599" },
  "런던": { d: outlines.clock, label: "시계탑", color: "#99434C" },
};

const aliases = {
  충청남도: "충남", 충청북도: "충북", 경상남도: "경남", 경상북도: "경북",
  전라남도: "전남", 전라북도: "전북", "기타 지역": "기타",
};

// Only match a leading place, so names like "진주" and "진도" stay intact.
const boundary = "(?=$|[\\s\\p{P}\\p{S}\\d]|여행|나들이|휴가|당일치기)";
const prefix = (table, suffix) => new RegExp(
  "^(" + Object.keys(table).sort((a, b) => b.length - a.length).join("|") + ")" +
    "(?:" + suffix + ")?" + boundary, "u",
);
const regionPrefix = prefix({ ...regions, ...aliases }, "특별자치도|특별자치시|특별시|광역시|도|시");
const cityPrefix = prefix(cities, "시|군");

function regionFor(value) {
  const match = regionPrefix.exec(value);
  return match ? regions[aliases[match[1]] || match[1]] : undefined;
}

function artworkFor(trip) {
  const name = (trip?.name || "").trim();
  const area = regionPrefix.exec(name);
  const destination = area ? name.slice(area[0].length).replace(/^[\s\p{P}]+/u, "") : name;
  const city = cityPrefix.exec(destination) || cityPrefix.exec(trip?.municipality || "");
  if (city) return cities[city[1]];
  return regionFor(name) || regionFor(trip?.province) ||
    (trip?.scope === "overseas" ? regions["기타 해외"] : regions.기타);
}

// Resolve the shared drawings once. Each place keeps a stable object for memoized stickers.
const motifs = new Map(Object.entries(outlines).map(([name, d]) => [d, name]));
for (const art of [...Object.values(cities), ...Object.values(regions)]) {
  art.motif = motifs.get(art.d);
}

module.exports = { artworkFor };
