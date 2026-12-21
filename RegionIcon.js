import React from "react";
import { View } from "react-native";
import Svg, { Path, Circle, Ellipse, Rect, G } from "react-native-svg";
import { AppIcon } from "./ui";

// Visual motifs, rather than official city emblems. City matches take priority
// over province defaults, including names such as "전주시" and "전주 봄 여행".
const motifs = {
  전주: ["bowl", "비빔밥"],
  대전: ["bread", "성심당 빵"],
  구례: ["flower", "산수유"],
  하동: ["tea", "녹차"],
  곡성: ["train", "기차마을"],
  무주: ["firefly", "반딧불이"],
  진안: ["peaks", "마이산"],
  순창: ["jar", "고추장"],
  남원: ["pavilion", "광한루"],
  제주: ["orange", "감귤"],
  서귀포: ["orange", "감귤"],
  서울: ["tower", "남산타워"],
  부산: ["bridge", "광안대교"],
  인천: ["plane", "공항"],
  수원: ["gate", "화성"],
  강릉: ["coffee", "커피"],
  춘천: ["bowl", "닭갈비"],
  속초: ["fish", "오징어"],
  평창: ["snow", "설산"],
  경주: ["pagoda", "첨성대"],
  안동: ["pavilion", "하회마을"],
  통영: ["sea", "바다"],
  거제: ["sea", "바다"],
  여수: ["bridge", "밤바다"],
  순천: ["reeds", "순천만 갈대"],
  담양: ["bamboo", "대나무"],
  보성: ["tea", "녹차"],
  나주: ["pear", "배"],
  광양: ["flower", "매화"],
  고흥: ["orange", "유자"],
  완도: ["sea", "청정 바다"],
  진도: ["sea", "바닷길"],
  신안: ["flower", "튤립"],
  임실: ["cheese", "치즈"],
  장수: ["apple", "사과"],
  고창: ["flower", "청보리밭과 꽃"],
  군산: ["bread", "빵"],
  공주: ["chestnut", "밤"],
  청송: ["apple", "사과"],
  영주: ["apple", "사과"],
  양양: ["sea", "서핑과 바다"],
  울산: ["whale", "고래"],
  대구: ["apple", "사과"],
  광주: ["peaks", "무등산"],
  세종: ["book", "한글"],
  경기: ["gate", "수원화성"],
  경기도: ["gate", "수원화성"],
  강원: ["snow", "설산"],
  충북: ["apple", "사과"],
  충남: ["chestnut", "밤"],
  경북: ["pagoda", "첨성대"],
  경남: ["cherry", "벚꽃"],
  전북: ["bowl", "비빔밥"],
  전남: ["sea", "다도해"],
};
const cityNames = Object.keys(motifs).sort((a, b) => b.length - a.length);

function motifFor(trip) {
  const name = (trip?.name || "").trim();
  const city = cityNames.find((key) => name === key || name.startsWith(key + "시") ||
    name.startsWith(key + "군") || name.startsWith(key + "도") || name.startsWith(key + " ") || name.startsWith(key + "광역시") || name.startsWith(key + "특별"));
  return motifs[city] || motifs[trip?.province] || null;
}

function Artwork({ kind }) {
  switch (kind) {
    case "bowl": return <><Ellipse cx="12" cy="10" rx="8" ry="3" /><Path d="M4 10C4 16 7 20 12 20S20 16 20 10M8 21H16M8 9L10 7M14 7L16 9" /><Circle cx="12" cy="10" r="1.5" /></>;
    case "bread": return <><Path d="M5 12C1 8 5 4 8 5C10 1 16 2 17 6C22 5 24 10 20 13V20H5Z" /><Path d="M9 9L8 13M14 8L13 13M18 10L17 14M8 17H17" /></>;
    case "flower": case "cherry": return <><Path d="M12 14V22M12 18L17 15M12 20L7 17M12 4V1M12 12V15M8 8H5M19 8H16M9 5L7 3M15 11L17 13M15 5L17 3M9 11L7 13" /><Circle cx="12" cy="8" r="3" /></>;
    case "tea": case "coffee": return <><Path d="M4 9H17V15A6.5 6.5 0 0 1 4 15ZM17 10H19A3 3 0 0 1 19 16H17M3 22H20M8 5V2M13 5V2" />{kind === "tea" && <Path d="M8 13Q11 11 14 13Q12 17 8 13Z" />}</>;
    case "train": return <><Rect x="5" y="3" width="14" height="16" rx="3" /><Path d="M5 11H19M12 3V11M8 19L5 22M16 19L19 22M9 21H15" /><Circle cx="8.5" cy="15" r="0.7" /><Circle cx="15.5" cy="15" r="0.7" /></>;
    case "firefly": return <><Path d="M10 5L8 2M14 5L16 2M12 9V21M9 12C0 10 4 2 10 8M15 12C24 10 20 2 14 8M9 16H15M4 17H2M22 17H20" /><Rect x="9" y="5" width="6" height="16" rx="3" /></>;
    case "peaks": case "snow": return <><Path d="M2 20L9 4L16 20ZM13 13L17 6L23 20H16" />{kind === "snow" && <Path d="M6 11L9 13L12 11" />}</>;
    case "jar": return <><Path d="M6 7H18L20 16C21 20 18 22 12 22S3 20 4 16ZM5 3H19V7H5ZM8 12H16V17H8Z" /></>;
    case "pavilion": case "gate": return <><Path d="M2 10H22M3 10L7 5H17L21 10M12 5V2M5 11V20M19 11V20M3 21H21" />{kind === "pavilion" ? <Path d="M9 11V19M15 11V19M5 18H19" /> : <Path d="M9 21V16A3 3 0 0 1 15 16V21" />}</>;
    case "orange": case "apple": case "pear": return <><Path d={kind === "pear" ? "M10 7C6 10 9 12 5 16C0 23 24 23 19 16C15 12 18 10 14 7Z" : "M12 8C3 3 0 13 6 20C8 23 11 21 12 21C14 21 17 23 20 18C25 9 19 3 12 8Z"} /><Path d="M12 8V3M12 5Q16 0 19 3Q17 7 12 5" /></>;
    case "bridge": return <><Path d="M2 16H22M6 3V19M18 3V19M2 7Q12 18 22 7M3 8V16M10 12V16M14 12V16M21 8V16M2 22H22" /></>;
    case "tower": return <><Path d="M12 1V6M8 6H16V11H8ZM10 11L8 21M14 11L16 21M6 22H18M9 17H15" /></>;
    case "plane": return <Path d="M11 3L13 3L14 10L22 15V18L14 15V20L17 22L12 21L7 22L10 20V15L2 18V15L10 10Z" />;
    case "whale": return <><Path d="M3 13C5 6 13 7 16 12C19 14 21 11 22 8C24 16 18 21 12 21C6 21 2 19 3 13ZM9 5V2M9 4L6 2M9 4L12 2" /><Circle cx="7" cy="13" r="0.6" /></>;
    case "pagoda": return <><Path d="M6 21L9 8H15L18 21ZM6 4H18V8H6ZM4 22H20M8 13H16M7 17H17M11 10H13V13H11Z" /></>;
    case "chestnut": return <><Path d="M12 3C9 8 3 8 3 15C3 24 21 24 21 15C21 8 15 8 12 3ZM3 16Q12 12 21 16" /></>;
    case "bamboo": return <><Path d="M8 2V22M16 7V22M5 8H11M5 15H11M13 13H19M13 20H19M8 6Q2 1 2 5Q3 9 8 6M16 11Q22 5 22 9Q21 13 16 11" /></>;
    case "reeds": return <><Path d="M6 22V8M12 22V5M18 22V10M3 22H21" /><Rect x="4.5" y="3" width="3" height="7" rx="1.5" /><Rect x="10.5" y="1" width="3" height="7" rx="1.5" /><Rect x="16.5" y="5" width="3" height="7" rx="1.5" /></>;
    case "fish": return <><Path d="M8 13C6 8 9 3 12 2C15 3 18 8 16 13ZM8 13C4 15 10 18 6 21M11 13V22M14 13C17 17 11 19 16 22M16 13C20 15 17 18 21 20" /></>;
    case "cheese": return <><Path d="M3 14L17 4L22 14V21H3ZM3 14H22" /><Circle cx="9" cy="18" r="1.2" /><Circle cx="17" cy="17" r="0.8" /><Ellipse cx="15" cy="10" rx="1.5" ry="1" /></>;
    case "book": return <><Path d="M3 4Q8 3 12 6Q16 3 21 4V20Q16 19 12 22Q8 19 3 20ZM12 6V22M6 9H9V13H6M17 8V15M15 11H19" /></>;
    default: return <><Path d="M2 12Q5 8 9 12T16 12T23 12M2 19Q5 15 9 19T16 19T23 19" /><Circle cx="17" cy="4" r="2" /></>;
  }
}

export default function RegionIcon({ trip, size = 44 }) {
  const motif = motifFor(trip);
  return <View accessible accessibilityLabel={motif ? `${motif[1]} 아이콘` : "여행지 아이콘"}
    style={{ width: size, height: size, borderRadius: 12, backgroundColor: "#F2F5F4", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
    {motif ? <Svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24" accessible={false}>
      <G fill="none" stroke="#536B61" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><Artwork kind={motif[0]} /></G>
    </Svg> : <AppIcon name={trip?.scope === "overseas" ? "globe" : "compass"} size={size * 0.5} color="#536B61" />}
  </View>;
}
