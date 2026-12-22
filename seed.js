const FIREBASE_CONFIG = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || "",
};
const DEFAULT_DESTINATIONS = [
  "구례",
  "하동",
  "곡성",
  "무주",
  "진안",
  "순창",
  "남원",
];
const REGIONS = [
  { name: "서울", fullName: "서울특별시", mapClass: "seoul" },
  { name: "인천", fullName: "인천광역시", mapClass: "incheon" },
  { name: "경기", fullName: "경기도", mapClass: "gyeonggi" },
  { name: "강원", fullName: "강원특별자치도", mapClass: "gangwon" },
  { name: "충남", fullName: "충청남도", mapClass: "chungnam" },
  { name: "세종", fullName: "세종특별자치시", mapClass: "sejong" },
  { name: "대전", fullName: "대전광역시", mapClass: "daejeon" },
  { name: "충북", fullName: "충청북도", mapClass: "chungbuk" },
  { name: "경북", fullName: "경상북도", mapClass: "gyeongbuk" },
  { name: "대구", fullName: "대구광역시", mapClass: "daegu" },
  { name: "울산", fullName: "울산광역시", mapClass: "ulsan" },
  { name: "부산", fullName: "부산광역시", mapClass: "busan" },
  { name: "전북", fullName: "전북특별자치도", mapClass: "jeonbuk" },
  { name: "광주", fullName: "광주광역시", mapClass: "gwangju" },
  { name: "전남", fullName: "전라남도", mapClass: "jeonnam" },
  { name: "경남", fullName: "경상남도", mapClass: "gyeongnam" },
  { name: "제주", fullName: "제주특별자치도", mapClass: "jeju" },
  { name: "기타", fullName: "기타 지역", mapClass: "other" },
];
const DESTINATION_PROVINCES = {
  구례: "전남",
  하동: "경남",
  곡성: "전남",
  무주: "전북",
  진안: "전북",
  순창: "전북",
  남원: "전북",
};
// Province-level city/county choices (municipality names, not district subdivisions).
const MUNICIPALITIES = {
  경기: [
    "수원시",
    "성남시",
    "의정부시",
    "안양시",
    "부천시",
    "광명시",
    "평택시",
    "동두천시",
    "안산시",
    "고양시",
    "과천시",
    "구리시",
    "남양주시",
    "오산시",
    "시흥시",
    "군포시",
    "의왕시",
    "하남시",
    "용인시",
    "파주시",
    "이천시",
    "안성시",
    "김포시",
    "화성시",
    "광주시",
    "양주시",
    "포천시",
    "여주시",
    "연천군",
    "가평군",
    "양평군",
  ],
  강원: [
    "춘천시",
    "원주시",
    "강릉시",
    "동해시",
    "태백시",
    "속초시",
    "삼척시",
    "홍천군",
    "횡성군",
    "영월군",
    "평창군",
    "정선군",
    "철원군",
    "화천군",
    "양구군",
    "인제군",
    "고성군",
    "양양군",
  ],
  충북: [
    "청주시",
    "충주시",
    "제천시",
    "보은군",
    "옥천군",
    "영동군",
    "증평군",
    "진천군",
    "괴산군",
    "음성군",
    "단양군",
  ],
  충남: [
    "천안시",
    "공주시",
    "보령시",
    "아산시",
    "서산시",
    "논산시",
    "계룡시",
    "당진시",
    "금산군",
    "부여군",
    "서천군",
    "청양군",
    "홍성군",
    "예산군",
    "태안군",
  ],
  경북: [
    "포항시",
    "경주시",
    "김천시",
    "안동시",
    "구미시",
    "영주시",
    "영천시",
    "상주시",
    "문경시",
    "경산시",
    "의성군",
    "청송군",
    "영양군",
    "영덕군",
    "청도군",
    "고령군",
    "성주군",
    "칠곡군",
    "예천군",
    "봉화군",
    "울진군",
    "울릉군",
  ],
  제주: [
    "제주시",
    "서귀포시",
  ],
  전북: [
    "전주시",
    "군산시",
    "익산시",
    "정읍시",
    "남원시",
    "김제시",
    "완주군",
    "진안군",
    "무주군",
    "장수군",
    "임실군",
    "순창군",
    "고창군",
    "부안군",
  ],
  전남: [
    "목포시",
    "여수시",
    "순천시",
    "나주시",
    "광양시",
    "담양군",
    "곡성군",
    "구례군",
    "고흥군",
    "보성군",
    "화순군",
    "장흥군",
    "강진군",
    "해남군",
    "영암군",
    "무안군",
    "함평군",
    "영광군",
    "장성군",
    "완도군",
    "진도군",
    "신안군",
  ],
  경남: [
    "창원시",
    "진주시",
    "통영시",
    "사천시",
    "김해시",
    "밀양시",
    "거제시",
    "양산시",
    "의령군",
    "함안군",
    "창녕군",
    "고성군",
    "남해군",
    "하동군",
    "산청군",
    "함양군",
    "거창군",
    "합천군",
  ],
};
const DESTINATION_SCHEDULES = {
  구례: [
    [
      [
        "09:00",
        "전주 출발",
        "이동",
        "약 1시간 30분",
        "순천완주고속도로를 이용해 구례로 이동합니다.",
      ],
      [
        "10:40",
        "사성암",
        "관광",
        "약 1시간 20분",
        "오산에서 섬진강과 구례읍을 내려다보는 대표 전망 코스입니다. 방문 전 셔틀·주차 운영을 확인하세요.",
      ],
      [
        "12:20",
        "구례읍 점심",
        "식사",
        "약 1시간",
        "산채정식이나 육회비빔밥처럼 구례에서 즐기기 좋은 메뉴를 골라보세요.",
      ],
      [
        "13:40",
        "섬진강 대나무숲길",
        "산책",
        "약 40분",
        "섬진강 옆 대나무숲을 부담 없이 걷는 짧은 산책 코스입니다.",
      ],
      [
        "14:40",
        "쌍산재",
        "관광",
        "약 1시간 20분",
        "고택과 정원을 천천히 둘러봅니다. 휴무일과 입장 가능 시간을 미리 확인하세요.",
      ],
      [
        "16:30",
        "구례 전망 카페",
        "카페",
        "약 1시간",
        "섬진강이나 지리산 풍경이 보이는 카페에서 쉬어갑니다.",
      ],
      [
        "18:00",
        "구례 저녁",
        "식사",
        "약 1시간 30분",
        "섬진강 재첩 요리, 다슬기 수제비 등 지역 메뉴를 후보로 잡아두세요.",
      ],
      [
        "20:00",
        "숙소 체크인",
        "숙소",
        "",
        "화엄사·구례읍·산동면 중 다음 날 동선에 맞는 숙소를 선택하세요.",
      ],
    ],
    [
      [
        "09:00",
        "숙소 출발",
        "이동",
        "",
        "아침 식사와 체크아웃을 마치고 출발합니다.",
      ],
      [
        "09:30",
        "화엄사",
        "관광",
        "약 1시간 30분",
        "지리산 자락의 천년 사찰과 각황전 일대를 여유롭게 둘러봅니다.",
      ],
      [
        "11:20",
        "천은사 상생의 길",
        "산책",
        "약 1시간 20분",
        "천은저수지를 따라 이어지는 숲길을 걷습니다. 체력에 맞춰 일부 구간만 걸어도 좋습니다.",
      ],
      [
        "13:00",
        "구례 점심",
        "식사",
        "약 1시간",
        "전날 먹지 못한 구례 향토 메뉴나 가벼운 백반을 선택하세요.",
      ],
      [
        "14:20",
        "구례5일시장·로컬 상점",
        "쇼핑",
        "약 50분",
        "장날이 아니면 구례읍 로컬 상점과 특산품 판매점을 둘러보세요.",
      ],
      [
        "15:30",
        "마지막 카페",
        "카페",
        "약 50분",
        "귀가 전에 잠시 쉬면서 일정과 사진을 정리합니다.",
      ],
      [
        "16:30",
        "전주 출발",
        "이동",
        "약 1시간 30분",
        "교통 상황을 확인하고 전주로 출발합니다.",
      ],
      [
        "18:00",
        "전주 도착",
        "이동",
        "",
        "차량 정리와 여행 경비 기록을 마무리합니다.",
      ],
    ],
  ],
  하동: [
    [
      [
        "09:00",
        "전주 출발",
        "이동",
        "약 1시간 40분",
        "구례를 지나 섬진강 동쪽의 화개권으로 이동합니다.",
      ],
      [
        "10:40",
        "화개장터",
        "관광",
        "약 50분",
        "영호남의 물산이 모이던 장터를 가볍게 둘러봅니다.",
      ],
      [
        "11:40",
        "화개 점심",
        "식사",
        "약 1시간",
        "재첩국, 참게탕, 산채비빔밥처럼 섬진강과 지리산의 지역 메뉴를 골라보세요.",
      ],
      [
        "13:00",
        "쌍계사",
        "관광",
        "약 1시간 20분",
        "화개동천을 따라 쌍계사 경내와 차나무 시배지 주변을 둘러봅니다.",
      ],
      [
        "14:40",
        "하동야생차박물관",
        "관광",
        "약 1시간",
        "하동의 차 문화와 야생차 역사를 살펴봅니다. 체험 운영 여부는 방문 전에 확인하세요.",
      ],
      [
        "16:00",
        "화개 차 카페",
        "카페",
        "약 1시간",
        "하동 녹차나 말차 메뉴를 맛보며 쉬어갑니다.",
      ],
      [
        "18:00",
        "하동 저녁",
        "식사",
        "약 1시간 30분",
        "재첩회, 은어, 참게 등 계절에 맞는 섬진강 음식을 후보로 잡아두세요.",
      ],
      [
        "20:00",
        "숙소 체크인",
        "숙소",
        "",
        "다음 날 평사리 동선을 고려해 악양면이나 하동읍 숙소를 선택하세요.",
      ],
    ],
    [
      [
        "09:00",
        "숙소 출발",
        "이동",
        "",
        "체크아웃 후 평사리·악양권으로 이동합니다.",
      ],
      [
        "09:30",
        "최참판댁·박경리문학관",
        "관광",
        "약 1시간 30분",
        "소설 토지의 배경과 전통가옥, 평사리 풍경을 함께 둘러봅니다.",
      ],
      [
        "11:20",
        "평사리 들판·동정호",
        "산책",
        "약 50분",
        "악양 들판과 부부송을 바라보며 천천히 산책합니다.",
      ],
      [
        "12:30",
        "악양·하동읍 점심",
        "식사",
        "약 1시간",
        "재첩국이나 참게탕 등 전날 먹지 못한 향토 메뉴를 선택하세요.",
      ],
      [
        "14:00",
        "하동송림공원",
        "산책",
        "약 1시간",
        "섬진강변의 오래된 소나무 숲과 백사장을 여유롭게 걷습니다.",
      ],
      [
        "15:20",
        "섬진강 카페",
        "카페",
        "약 50분",
        "강변 풍경을 보며 귀가 전 마지막 휴식을 갖습니다.",
      ],
      [
        "16:30",
        "전주 출발",
        "이동",
        "약 1시간 40분",
        "교통 상황을 확인하고 전주로 출발합니다.",
      ],
      [
        "18:10",
        "전주 도착",
        "이동",
        "",
        "차량 정리와 여행 경비 기록을 마무리합니다.",
      ],
    ],
  ],
};
function createScheduleItem(
  time = "",
  place = "",
  type = "기타",
  duration = "",
) {
  return {
    id: makeId("schedule"),
    time,
    place,
    type,
    duration,
    address: "",
    memo: "",
    cost: 0,
    parking: "",
    mapUrl: "",
    completed: false,
  };
}

function inferProvince(name = "") {
  return DESTINATION_PROVINCES[String(name).trim()] || "기타";
}

function areaBaseName(name = "") {
  return String(name)
    .trim()
    .replace(/(특별자치시|특별시|광역시|특별자치도|도|시|군|구)$/u, "");
}

function inferMunicipality(name = "", province = "기타") {
  const baseName = areaBaseName(name);
  return (
    (MUNICIPALITIES[province] || []).find(
      (municipality) => areaBaseName(municipality) === baseName,
    ) || ""
  );
}

function createEmptyDay() {
  return {
    date: "",
    departureTime: "09:00",
    weather: "",
    note: "",
    items: [],
  };
}

function createDefaultDay(dayNumber, destinationName = "") {
  const source = DESTINATION_SCHEDULES[destinationName]?.[dayNumber - 1] || [];
  return {
    ...createEmptyDay(),
    items: source.map(([time, place, type, duration, memo = ""]) => ({
      ...createScheduleItem(time, place, type, duration),
      memo,
    })),
  };
}
function createDestination(
  name,
  id = makeId("destination"),
  province = inferProvince(name),
  municipality = inferMunicipality(name, province),
) {
  return {
    id,
    name,
    province: REGIONS.some((region) => region.name === province)
      ? province
      : "기타",
    municipality,
    basic: {
      status: "후보",
      travelDate: "",
      departure: "전주",
      people: 2,
      accommodation: "",
      budget: 0,
      memo: "",
    },
    days: [createDefaultDay(1, name), createDefaultDay(2, name)],
    candidates: { places: [], restaurants: [], cafes: [], lodgings: [] },
    costs: {
      fuel: 0,
      toll: 0,
      lodging: 0,
      food: 0,
      cafe: 0,
      admission: 0,
      shopping: 0,
      other: 0,
    },
    ledger: { day1: [], day2: [] },
    checklist: [
      "숙소 예약",
      "차량 주유",
      "휴대폰 충전기",
      "보조배터리",
      "세면도구",
      "여벌 옷",
      "우산",
      "상비약",
    ].map((text) => ({ id: makeId("check"), text, checked: false })),
    notes: "",
    activeView: "plan",
    activePlaceView: "places",
    collapsed: {
      places: false,
      restaurants: true,
      cafes: true,
      lodgings: true,
      costs: false,
      checklist: false,
      notes: false,
    },
  };
}

function createInitialState() {
  const destinations = DEFAULT_DESTINATIONS.map((name) =>
    createDestination(name),
  );
  return {
    version: DATA_VERSION,
    selectedId: destinations[0].id,
    destinations,
  };
}

const DATA_VERSION = 7;
function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}
module.exports = {
  createInitialState,
  createDestination,
  createEmptyDay,
  FIREBASE_CONFIG,
  REGIONS,
  makeId,
  MUNICIPALITIES,
  areaBaseName,
  inferMunicipality,
};
