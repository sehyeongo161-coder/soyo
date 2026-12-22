import React from "react";
import { View } from "react-native";
import Svg, { Path, Circle, Ellipse, Rect } from "react-native-svg";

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

const BG_BY_KIND = {
  bowl: "#FFF1E6",
  bread: "#FFF5DF",
  flower: "#FFF5DB",
  cherry: "#FFEFF4",
  tea: "#ECF9E8",
  coffee: "#F6EEE6",
  train: "#EAF2FF",
  firefly: "#EEF0FF",
  peaks: "#EAF7EE",
  snow: "#EAF5FF",
  jar: "#FDEEEB",
  pavilion: "#F5F1EA",
  gate: "#F2F3F6",
  orange: "#FFF2E2",
  apple: "#FFECEF",
  pear: "#FFF7DF",
  bridge: "#EAF3FF",
  tower: "#FFF0F0",
  plane: "#E9F5FF",
  whale: "#E6F6FC",
  pagoda: "#FBF2E4",
  chestnut: "#F6EFE7",
  bamboo: "#EBF8E8",
  reeds: "#FDF4E3",
  fish: "#FFF0F2",
  cheese: "#FFF7DB",
  book: "#EEF2FF",
  sea: "#E6F6FA",
  overseas: "#EAF4FF",
  default: "#EEF9E6",
};

const cityNames = Object.keys(motifs).sort((a, b) => b.length - a.length);

function motifFor(trip) {
  const name = (trip?.name || "").trim();
  const city = cityNames.find(
    (key) =>
      name === key ||
      name.startsWith(key + "시") ||
      name.startsWith(key + "군") ||
      name.startsWith(key + "도") ||
      name.startsWith(key + " ") ||
      name.startsWith(key + "광역시") ||
      name.startsWith(key + "특별")
  );
  return motifs[city] || motifs[trip?.province] || null;
}

function Artwork({ kind }) {
  switch (kind) {
    case "bowl":
      return (
        <>
          <Ellipse cx="12" cy="10.2" rx="8.2" ry="3.4" fill="#FFFDF7" />
          <Circle cx="9" cy="9.6" r="1.8" fill="#52BA41" />
          <Circle cx="15" cy="9.6" r="1.8" fill="#F2994A" />
          <Circle cx="12" cy="9.4" r="1.9" fill="#E84C3D" />
          <Circle cx="12" cy="9.2" r="0.8" fill="#FFD43B" />
          <Path d="M3.8 10.6C3.8 16.4 7.1 20.2 12 20.2C16.9 20.2 20.2 16.4 20.2 10.6H3.8Z" fill="#3F4A56" />
          <Rect x="7.8" y="19.6" width="8.4" height="1.9" rx="0.95" fill="#64707D" />
        </>
      );
    case "bread":
      return (
        <>
          <Path d="M4.2 12.2C2.2 9.4 4.8 5.2 8.2 5.8C9.8 3.2 14.6 3.4 16 6C19.6 5.4 21.8 9.6 19.6 12.4V18.8C19.6 19.9 18.7 20.8 17.6 20.8H6.4C5.2 20.8 4.2 19.9 4.2 18.8V12.2Z" fill="#DE8832" />
          <Path d="M6.2 12.4H17.8V18.8H6.2V12.4Z" fill="#F7C77E" />
          <Path d="M8.8 8.4L8.2 11.2M12.2 7.6L11.8 11.2M15.6 8.4L15.1 11.2" stroke="#9B5014" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
    case "flower":
      return (
        <>
          <Path d="M12 12.5V21" stroke="#42A636" strokeWidth="2.2" strokeLinecap="round" />
          <Path d="M12 18.2C14.8 18.2 16.8 16.6 17.2 14.6C15 14.6 13 15.8 12 18.2Z" fill="#7AD465" />
          <Circle cx="12" cy="5.8" r="2.7" fill="#FFBE2E" />
          <Circle cx="15.7" cy="8.4" r="2.7" fill="#FFBE2E" />
          <Circle cx="14.3" cy="12.4" r="2.7" fill="#FFBE2E" />
          <Circle cx="9.7" cy="12.4" r="2.7" fill="#FFBE2E" />
          <Circle cx="8.3" cy="8.4" r="2.7" fill="#FFBE2E" />
          <Circle cx="12" cy="9.4" r="2.2" fill="#E87717" />
        </>
      );
    case "cherry":
      return (
        <>
          <Path d="M12 13V21" stroke="#53B85A" strokeWidth="2" strokeLinecap="round" />
          <Circle cx="12" cy="6" r="2.9" fill="#FF92B4" />
          <Circle cx="15.8" cy="8.7" r="2.9" fill="#FFA6C2" />
          <Circle cx="14.4" cy="12.8" r="2.9" fill="#FF92B4" />
          <Circle cx="9.6" cy="12.8" r="2.9" fill="#FFA6C2" />
          <Circle cx="8.2" cy="8.7" r="2.9" fill="#FF92B4" />
          <Circle cx="12" cy="9.7" r="2.1" fill="#E5487B" />
        </>
      );
    case "tea":
      return (
        <>
          <Path d="M4.5 9.5H16.5V15.2C16.5 18 14.2 20.2 11.4 20.2H9.6C6.8 20.2 4.5 18 4.5 15.2V9.5Z" fill="#46A83A" />
          <Path d="M16.5 10.8H18C19.4 10.8 20.4 11.9 20.4 13.3C20.4 14.7 19.4 15.8 18 15.8H16.5V14H17.8C18.2 14 18.6 13.7 18.6 13.3C18.6 12.9 18.2 12.6 17.8 12.6H16.5V10.8Z" fill="#9CE084" />
          <Rect x="4" y="8" width="13" height="2.2" rx="1.1" fill="#A6E691" />
          <Path d="M8.4 14.2C9.6 12.6 11.6 12.6 12.8 14.2C11.5 16.2 9.6 16.2 8.4 14.2Z" fill="#DDF7D2" />
          <Path d="M8.5 5.6C8.5 4.7 9.2 4.1 9.2 3.5M12.3 5.6C12.3 4.7 13 4.1 13 3.5" stroke="#8AD674" strokeWidth="1.7" strokeLinecap="round" />
        </>
      );
    case "coffee":
      return (
        <>
          <Path d="M4.5 9.5H16.5V15.2C16.5 18 14.2 20.2 11.4 20.2H9.6C6.8 20.2 4.5 18 4.5 15.2V9.5Z" fill="#8C522A" />
          <Path d="M16.5 10.8H18C19.4 10.8 20.4 11.9 20.4 13.3C20.4 14.7 19.4 15.8 18 15.8H16.5V14H17.8C18.2 14 18.6 13.7 18.6 13.3C18.6 12.9 18.2 12.6 17.8 12.6H16.5V10.8Z" fill="#D5A379" />
          <Rect x="4" y="8" width="13" height="2.2" rx="1.1" fill="#DDB089" />
          <Path d="M8.5 5.6C8.5 4.7 9.2 4.1 9.2 3.5M12.3 5.6C12.3 4.7 13 4.1 13 3.5" stroke="#CFA07A" strokeWidth="1.7" strokeLinecap="round" />
        </>
      );
    case "train":
      return (
        <>
          <Path d="M7.5 18.5L5.2 21.5M16.5 18.5L18.8 21.5M7 20.5H17" stroke="#5C6E82" strokeWidth="1.9" strokeLinecap="round" />
          <Rect x="5.2" y="3.2" width="13.6" height="15.2" rx="3.4" fill="#2A7BE4" />
          <Rect x="7.2" y="5.8" width="9.6" height="5.4" rx="1.6" fill="#A9D4FF" />
          <Circle cx="8.6" cy="14.6" r="1.3" fill="#FFD147" />
          <Circle cx="15.4" cy="14.6" r="1.3" fill="#FFD147" />
          <Rect x="10.2" y="3.8" width="3.6" height="1.2" rx="0.6" fill="#8CC4FF" />
        </>
      );
    case "firefly":
      return (
        <>
          <Ellipse cx="7.4" cy="10.8" rx="4.2" ry="2.2" transform="rotate(-24 7.4 10.8)" fill="#A5B4FC" />
          <Ellipse cx="16.6" cy="10.8" rx="4.2" ry="2.2" transform="rotate(24 16.6 10.8)" fill="#A5B4FC" />
          <Rect x="9.2" y="5.4" width="5.6" height="9.2" rx="2.8" fill="#434FA6" />
          <Path d="M9.4 13.6H14.6V17.4C14.6 19 13.4 20.2 12 20.2C10.6 20.2 9.4 19 9.4 17.4V13.6Z" fill="#FFD43B" />
          <Circle cx="12" cy="17.2" r="1.3" fill="#FFF3BF" />
          <Path d="M10.4 5.5L8.8 3.2M13.6 5.5L15.2 3.2" stroke="#434FA6" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
    case "peaks":
      return (
        <>
          <Circle cx="17.8" cy="5.8" r="2.2" fill="#FFCA47" />
          <Path d="M11 20L16.5 8.5L22 20H11Z" fill="#7BC995" />
          <Path d="M2 20L9.2 5L16.4 20H2Z" fill="#2E9655" />
        </>
      );
    case "snow":
      return (
        <>
          <Path d="M11.5 20L16.8 8.2L22 20H11.5Z" fill="#82BCEF" />
          <Path d="M2 20L9.2 4.8L16.4 20H2Z" fill="#3F7CC4" />
          <Path d="M9.2 4.8L12.1 10.9L10.3 10.2L9.2 11.4L8.1 10.2L6.3 10.9L9.2 4.8Z" fill="#FFFFFF" />
        </>
      );
    case "jar":
      return (
        <>
          <Path d="M6.2 7.2H17.8L19.6 15.6C20.2 19.2 17.6 21.2 12 21.2C6.4 21.2 3.8 19.2 4.4 15.6L6.2 7.2Z" fill="#A64B2A" />
          <Rect x="5.4" y="4" width="13.2" height="3.4" rx="1.4" fill="#7D341A" />
          <Rect x="8.2" y="11.4" width="7.6" height="5.2" rx="1.4" fill="#E8533F" />
          <Path d="M9.8 14H14.2" stroke="#FFD6CE" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
    case "pavilion":
      return (
        <>
          <Path d="M2.2 10.4L6.8 5.2H17.2L21.8 10.4H2.2Z" fill="#475A6E" />
          <Rect x="5" y="10.4" width="14" height="8.6" fill="#F2DEC2" />
          <Rect x="5.4" y="10.4" width="2.1" height="8.6" fill="#C4743B" />
          <Rect x="16.5" y="10.4" width="2.1" height="8.6" fill="#C4743B" />
          <Rect x="10.9" y="10.4" width="2.2" height="8.6" fill="#C4743B" />
          <Rect x="3.2" y="18.6" width="17.6" height="2.2" rx="1.1" fill="#8C99A6" />
        </>
      );
    case "gate":
      return (
        <>
          <Path d="M2.8 9.8L7.2 5H16.8L21.2 9.8H2.8Z" fill="#3F4D5C" />
          <Rect x="4.5" y="9.8" width="15" height="10.6" rx="1.2" fill="#9AA5B1" />
          <Path d="M9 20.4V15.4C9 13.7 10.3 12.4 12 12.4C13.7 12.4 15 13.7 15 15.4V20.4H9Z" fill="#52606D" />
          <Rect x="3.2" y="9.6" width="17.6" height="1.8" rx="0.9" fill="#C4783F" />
        </>
      );
    case "orange":
      return (
        <>
          <Circle cx="12" cy="13.8" r="7.2" fill="#FF8C21" />
          <Circle cx="9.6" cy="11.4" r="1.6" fill="#FFC987" />
          <Path d="M12 6.8V4.2" stroke="#6E4B2A" strokeWidth="1.8" strokeLinecap="round" />
          <Path d="M12.2 5.4C14.8 3.2 17.6 3.8 18 6C15.8 7.4 13.4 7 12.2 5.4Z" fill="#3FA634" />
        </>
      );
    case "apple":
      return (
        <>
          <Path d="M12 8.2C7.4 6.2 4 9.6 4.8 14.8C5.5 19 8.4 21 10.6 20.6C11.4 20.4 12.6 20.4 13.4 20.6C15.6 21 18.5 19 19.2 14.8C20 9.6 16.6 6.2 12 8.2Z" fill="#E83E50" />
          <Circle cx="9.2" cy="12" r="1.5" fill="#FF9AA6" />
          <Path d="M12 8V4.4" stroke="#6E4B2A" strokeWidth="1.8" strokeLinecap="round" />
          <Path d="M12.2 5.8C14.8 3.6 17.4 4.2 17.8 6.4C15.6 7.8 13.4 7.4 12.2 5.8Z" fill="#3FA634" />
        </>
      );
    case "pear":
      return (
        <>
          <Path d="M12 7C9.6 7 8.8 9.2 8.2 11.4C7.2 13.4 5.6 14.8 6.4 17.8C7.2 20.2 9.4 21.2 12 21.2C14.6 21.2 16.8 20.2 17.6 17.8C18.4 14.8 16.8 13.4 15.8 11.4C15.2 9.2 14.4 7 12 7Z" fill="#E5B43B" />
          <Circle cx="9.8" cy="15.2" r="1.4" fill="#FFE699" />
          <Path d="M12 7V4.2" stroke="#7A5229" strokeWidth="1.8" strokeLinecap="round" />
          <Path d="M12.2 5.4C14.6 3.4 17 4 17.4 6C15.4 7.2 13.4 6.8 12.2 5.4Z" fill="#46A83A" />
        </>
      );
    case "bridge":
      return (
        <>
          <Path d="M2.5 8.5Q12 16.5 21.5 8.5" stroke="#7EB4FA" strokeWidth="1.8" fill="none" />
          <Rect x="5.4" y="4.5" width="2.4" height="12.5" rx="1.2" fill="#2A6CE0" />
          <Rect x="16.2" y="4.5" width="2.4" height="12.5" rx="1.2" fill="#2A6CE0" />
          <Rect x="2.2" y="15" width="19.6" height="2.2" rx="1.1" fill="#3B82F6" />
          <Path d="M2.5 20Q6 18.2 9.5 20T16.5 20T21.5 20" stroke="#22A6B3" strokeWidth="2.1" strokeLinecap="round" fill="none" />
        </>
      );
    case "tower":
      return (
        <>
          <Path d="M4.5 21C6.2 18.2 8.8 17 12 17C15.2 17 17.8 18.2 19.5 21H4.5Z" fill="#5DC268" />
          <Path d="M10.4 11H13.6L14.4 18.2H9.6L10.4 11Z" fill="#64748B" />
          <Rect x="11.2" y="2.2" width="1.6" height="5" rx="0.8" fill="#475569" />
          <Rect x="7.6" y="6.8" width="8.8" height="4.4" rx="1.8" fill="#E85858" />
          <Rect x="9.4" y="8.2" width="5.2" height="1.5" rx="0.75" fill="#FFD1D1" />
        </>
      );
    case "plane":
      return (
        <>
          <Path d="M20.2 4.2C20.8 4.8 20.6 6 19.6 7L15.4 11.2L17.6 18.4L15.6 20.2L12.2 14.4L8.6 18L8.9 20.4L7.3 21.6L5.7 18.3L2.4 16.7L3.6 15.1L6 15.4L9.6 11.8L3.8 8.4L5.6 6.4L12.8 8.6L17 4.4C18 3.4 19.6 3.6 20.2 4.2Z" fill="#1E88E5" />
          <Path d="M12.8 8.6L5.6 6.4L3.8 8.4L9.6 11.8L12.8 8.6Z" fill="#8CCBFF" />
        </>
      );
    case "whale":
      return (
        <>
          <Path d="M9.6 6.5V3.8M9.6 5.2L7.4 3.6M9.6 5.2L11.8 3.6" stroke="#48BFE3" strokeWidth="1.7" strokeLinecap="round" />
          <Path d="M3.2 13.8C4 8.6 9.8 7.8 14.2 10.6C16.6 12.2 18.8 11.8 20.6 9.2C21.6 13.4 18.8 19.4 12 19.8C6.2 20.2 2.6 17.6 3.2 13.8Z" fill="#2388C9" />
          <Path d="M4.2 16.2C6.4 18.4 10.6 19 14.4 18.2C12.2 16 8.2 15.4 4.2 16.2Z" fill="#9ED9F7" />
          <Circle cx="7.4" cy="13.4" r="1" fill="#FFFFFF" />
        </>
      );
    case "pagoda":
      return (
        <>
          <Rect x="4.5" y="19.4" width="15" height="2" rx="1" fill="#966A38" />
          <Path d="M6.4 19.4L8.8 8H15.2L17.6 19.4H6.4Z" fill="#CF9C5E" />
          <Rect x="6.6" y="4.4" width="10.8" height="3.6" rx="1.2" fill="#A6743D" />
          <Rect x="10.4" y="11" width="3.2" height="3.6" rx="0.8" fill="#5E401F" />
          <Path d="M7.6 15.8H16.4" stroke="#E8C699" strokeWidth="1.2" />
        </>
      );
    case "chestnut":
      return (
        <>
          <Path d="M12 4C9.5 7.4 4.2 8.6 4.2 14.6C4.2 19.2 7.6 20.8 12 20.8C16.4 20.8 19.8 19.2 19.8 14.6C19.8 8.6 14.5 7.4 12 4Z" fill="#8C4E29" />
          <Path d="M5 16.2C7.4 14.4 16.6 14.4 19 16.2C18.2 19.4 15.4 20.8 12 20.8C8.6 20.8 5.8 19.4 5 16.2Z" fill="#D9A776" />
        </>
      );
    case "bamboo":
      return (
        <>
          <Rect x="7.2" y="3.5" width="3" height="17.5" rx="1.5" fill="#349E44" />
          <Rect x="14.2" y="7" width="3" height="14" rx="1.5" fill="#52BA59" />
          <Path d="M6.4 9.5H11M6.4 15.2H11M13.4 13.2H18" stroke="#9EE38C" strokeWidth="1.6" strokeLinecap="round" />
          <Path d="M7.4 6.6C4.6 5.2 3.2 6.8 3.8 8.4C5.4 8.8 6.8 8 7.4 6.6Z" fill="#85DB72" />
          <Path d="M17.2 10C19.8 8.6 21.2 10.2 20.6 11.8C19 12.2 17.6 11.4 17.2 10Z" fill="#85DB72" />
        </>
      );
    case "reeds":
      return (
        <>
          <Path d="M6.5 21V10.5M12 21V8.5M17.5 21V12" stroke="#8C9948" strokeWidth="1.8" strokeLinecap="round" />
          <Rect x="4.8" y="4.2" width="3.4" height="7" rx="1.7" fill="#E0A534" />
          <Rect x="10.3" y="2.4" width="3.4" height="7.2" rx="1.7" fill="#CFA034" />
          <Rect x="15.8" y="6" width="3.4" height="6.8" rx="1.7" fill="#EBB954" />
        </>
      );
    case "fish":
      return (
        <>
          <Path d="M7.5 13.5C6.8 8.8 9.2 4.2 12 3C14.8 4.2 17.2 8.8 16.5 13.5H7.5Z" fill="#EC6B7A" />
          <Path d="M9 13.5V19.6M11 13.5V20.6M13 13.5V20.6M15 13.5V19.6" stroke="#FF9FA9" strokeWidth="1.8" strokeLinecap="round" />
          <Circle cx="10.2" cy="10.8" r="1" fill="#334155" />
          <Circle cx="13.8" cy="10.8" r="1" fill="#334155" />
        </>
      );
    case "cheese":
      return (
        <>
          <Path d="M3.5 13L16.2 5L20.5 13H3.5Z" fill="#FFE27A" />
          <Rect x="3.5" y="12.6" width="17" height="7.6" rx="1.8" fill="#F5B81A" />
          <Circle cx="8.6" cy="16.4" r="1.5" fill="#D48806" />
          <Circle cx="15.8" cy="15.8" r="1.2" fill="#D48806" />
          <Circle cx="13.2" cy="9.8" r="1" fill="#E5A20C" />
        </>
      );
    case "book":
      return (
        <>
          <Path d="M3.2 5.4C6.4 4.8 9.6 5.4 12 7.2C14.4 5.4 17.6 4.8 20.8 5.4V19.2C17.6 18.6 14.4 19.2 12 20.8C9.6 19.2 6.4 18.6 3.2 19.2V5.4Z" fill="#3B6BE8" />
          <Path d="M5 7C7.4 6.6 9.8 7.1 11.4 8.4V18.4C9.6 17.3 7.2 16.9 5 17.3V7Z" fill="#FFFFFF" />
          <Path d="M19 7C16.6 6.6 14.2 7.1 12.6 8.4V18.4C14.4 17.3 16.8 16.9 19 17.3V7Z" fill="#EBF2FF" />
        </>
      );
    case "sea":
      return (
        <>
          <Circle cx="17.2" cy="6.6" r="2.6" fill="#FFB830" />
          <Path d="M2.5 14Q6 11.2 9.5 14T16.5 14T21.5 14" stroke="#1E90D6" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <Path d="M2.5 18.6Q6 15.8 9.5 18.6T16.5 18.6T21.5 18.6" stroke="#6AC8F2" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </>
      );
    case "overseas":
      return (
        <>
          <Circle cx="12" cy="12" r="8.2" fill="#2A7EE6" />
          <Path d="M7.8 8.2C9.6 7.4 11.4 8.4 11.2 10.2C11 11.6 9.4 12.2 8.4 13.4C7.2 12.2 6.6 9.8 7.8 8.2Z" fill="#70D98E" />
          <Path d="M13.6 9.6C15.4 9.2 17.2 10.4 17.4 12.4C16.4 14.6 14.6 15.8 13 15.4C12.4 13.6 12.6 11 13.6 9.6Z" fill="#70D98E" />
        </>
      );
    default:
      return (
        <>
          <Circle cx="12" cy="12" r="8.2" fill="#49B838" />
          <Path d="M15.4 8.6L13.2 13.2L8.6 15.4L10.8 10.8L15.4 8.6Z" fill="#FFFFFF" />
          <Circle cx="12" cy="12" r="1.2" fill="#389928" />
        </>
      );
  }
}

export default function RegionIcon({ trip, size = 44 }) {
  const motif = motifFor(trip);
  const kind = motif ? motif[0] : trip?.scope === "overseas" ? "overseas" : "default";
  const bg = BG_BY_KIND[kind] || BG_BY_KIND.default;
  return (
    <View
      accessible
      accessibilityLabel={motif ? `${motif[1]} 아이콘` : "여행지 아이콘"}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <Svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" accessible={false}>
        <Artwork kind={kind} />
      </Svg>
    </View>
  );
}
