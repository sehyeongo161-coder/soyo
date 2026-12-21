import React from "react";
import { View } from "react-native";
import Svg, { Path, Circle, Ellipse, Rect, G } from "react-native-svg";
import { AppIcon } from "./ui";

// Visual motifs, rather than official city emblems. City matches take priority
// over province defaults, including names such as "전주시" and "전주 봄 여행".
const motifs = {
  전주: ["bowl", "비빔밥", "#FFF3E6"],
  대전: ["bread", "성심당 빵", "#FFF3E6"],
  구례: ["flower", "산수유", "#FFF9DD"],
  하동: ["tea", "녹차", "#EAF5E9"],
  곡성: ["train", "기차마을", "#EAF1FA"],
  무주: ["firefly", "반딧불이", "#EDF1FC"],
  진안: ["peaks", "마이산", "#EEEFF7"],
  순창: ["jar", "고추장", "#FFF0EA"],
  남원: ["pavilion", "광한루", "#EAF5F0"],
  제주: ["orange", "감귤", "#FFF4DF"],
  서귀포: ["orange", "감귤", "#FFF4DF"],
  서울: ["tower", "남산타워", "#EDF2FA"],
  부산: ["bridge", "광안대교", "#E8F4FB"],
  인천: ["plane", "공항", "#EDF4FA"],
  수원: ["gate", "화성", "#F6F0E8"],
  강릉: ["coffee", "커피", "#F6EDE6"],
  춘천: ["bowl", "닭갈비", "#FFF0E7"],
  속초: ["fish", "오징어", "#EAF5FA"],
  평창: ["snow", "설산", "#EBF3FA"],
  경주: ["pagoda", "첨성대", "#FBF1DF"],
  안동: ["pavilion", "하회마을", "#F3EFE5"],
  통영: ["sea", "바다", "#E9F4FC"],
  거제: ["sea", "바다", "#E9F4FC"],
  여수: ["bridge", "밤바다", "#EDF0FC"],
  순천: ["reeds", "순천만 갈대", "#F7F3E5"],
  담양: ["bamboo", "대나무", "#EDF6E8"],
  보성: ["tea", "녹차", "#EAF5E9"],
  나주: ["pear", "배", "#FFF5DF"],
  광양: ["flower", "매화", "#FFF0F2"],
  고흥: ["orange", "유자", "#FFF8DC"],
  완도: ["sea", "청정 바다", "#E9F4FC"],
  진도: ["sea", "바닷길", "#E9F4FC"],
  신안: ["flower", "튤립", "#FFF0F2"],
  임실: ["cheese", "치즈", "#FFF7DD"],
  장수: ["apple", "사과", "#FFF0EB"],
  고창: ["flower", "청보리밭과 꽃", "#F0F5E6"],
  군산: ["bread", "빵", "#FFF3E6"],
  공주: ["chestnut", "밤", "#F7EDE3"],
  청송: ["apple", "사과", "#FFF0EB"],
  영주: ["apple", "사과", "#FFF0EB"],
  양양: ["sea", "서핑과 바다", "#E9F4FC"],
  울산: ["whale", "고래", "#EAF2FC"],
  대구: ["apple", "사과", "#FFF0EB"],
  광주: ["peaks", "무등산", "#EDF3EA"],
  세종: ["book", "한글", "#EDF3FA"],
  경기: ["gate", "수원화성", "#F6F0E8"],
  경기도: ["gate", "수원화성", "#F6F0E8"],
  강원: ["snow", "설산", "#EBF3FA"],
  충북: ["apple", "사과", "#FFF0EB"],
  충남: ["chestnut", "밤", "#F7EDE3"],
  경북: ["pagoda", "첨성대", "#FBF1DF"],
  경남: ["cherry", "벚꽃", "#FFF0F3"],
  전북: ["bowl", "비빔밥", "#FFF3E6"],
  전남: ["sea", "다도해", "#E9F4FC"],
};
const cityNames = Object.keys(motifs).sort((a, b) => b.length - a.length);

function motifFor(trip) {
  const name = (trip?.name || "").trim();
  const city = cityNames.find((key) => name === key || name.startsWith(key + "시") ||
    name.startsWith(key + "군") || name.startsWith(key + "도") || name.startsWith(key + " ") || name.startsWith(key + "광역시") || name.startsWith(key + "특별"));
  return motifs[city] || motifs[trip?.province] || null;
}

function Artwork({ kind }) {
  const leaf = <Path d="M17 13C16 5 23 4 26 5C25 11 22 14 17 13Z" fill="#67A573" />;
  switch (kind) {
    case "bowl": return <>
      <Ellipse cx="20" cy="20" rx="15" ry="8" fill="#E4B587" />
      <Ellipse cx="20" cy="19" rx="12" ry="5.5" fill="#FFF9EA" />
      <Path d="M5 21Q8 34 20 34Q32 34 35 21Z" fill="#C98D66" />
      <Path d="M10 18L16 15M11 21L17 18" stroke="#74A56E" strokeWidth="3" strokeLinecap="round" />
      <Path d="M24 15L30 18M24 19L29 21" stroke="#DF7B59" strokeWidth="3" strokeLinecap="round" />
      <Ellipse cx="20" cy="19" rx="5" ry="4" fill="white" /><Circle cx="20" cy="19" r="2.4" fill="#F3C65A" />
    </>;
    case "bread": return <>
      <Path d="M7 19C4 11 10 7 16 9C20 3 28 6 28 11C36 10 38 18 33 22V31Q20 36 7 31Z" fill="#D99F60" />
      <Path d="M10 20C8 14 12 11 17 13C20 8 25 9 26 15C31 12 34 17 31 21V28Q20 32 10 28Z" fill="#F5CE8D" />
      <Path d="M16 18L14 23M23 17L21 23M29 19L27 24" stroke="#CB8B4C" strokeWidth="2" strokeLinecap="round" />
    </>;
    case "flower": case "cherry": return <>
      <Path d="M20 34V18M20 27L11 22M20 24L28 17" stroke="#7BA079" strokeWidth="2.5" strokeLinecap="round" />
      {[[-6,-2],[0,-7],[6,-2],[4,5],[-4,5]].map(([x,y],i)=><Circle key={i} cx={20+x} cy={15+y} r="5" fill={kind === "cherry" ? "#EDA8BB" : "#EAC64C"} />)}
      <Circle cx="20" cy="15" r="3" fill={kind === "cherry" ? "#D87592" : "#D89934"} />
      <Path d="M20 31Q29 24 31 28Q27 35 20 31" fill="#8EAF81" />
    </>;
    case "tea": case "coffee": return <>
      <Path d="M9 17H29V26Q29 33 19 33Q9 33 9 26Z" fill={kind === "tea" ? "#90B89A" : "#C19477"} />
      <Path d="M29 20H31Q38 24 29 28" fill="none" stroke={kind === "tea" ? "#6B9B77" : "#A97F64"} strokeWidth="3" />
      <Ellipse cx="19" cy="17" rx="10" ry="3" fill={kind === "tea" ? "#507C55" : "#755442"} />
      <Path d="M15 11Q12 8 15 5M22 11Q19 8 22 5" fill="none" stroke="#B1BEB2" strokeWidth="2" strokeLinecap="round" />
    </>;
    case "train": return <>
      <Rect x="8" y="8" width="24" height="24" rx="7" fill="#7399BE" />
      <Rect x="11" y="12" width="18" height="10" rx="3" fill="#E6F0F8" />
      <Path d="M20 12V22M13 34L10 37M27 34L30 37" stroke="#526F8C" strokeWidth="2.5" strokeLinecap="round" />
      <Circle cx="14" cy="27" r="2" fill="#F7D57D" /><Circle cx="26" cy="27" r="2" fill="#F7D57D" />
    </>;
    case "firefly": return <>
      <Ellipse cx="20" cy="26" rx="9" ry="10" fill="#F4E6A1" opacity="0.6" />
      <Ellipse cx="15" cy="19" rx="6" ry="9" transform="rotate(-30 15 19)" fill="#B8C8E2" />
      <Ellipse cx="25" cy="19" rx="6" ry="9" transform="rotate(30 25 19)" fill="#B8C8E2" />
      <Rect x="17" y="13" width="6" height="18" rx="3" fill="#627794" />
      <Circle cx="20" cy="28" r="4.5" fill="#EBCB5C" /><Circle cx="20" cy="11" r="4" fill="#627794" />
      <Path d="M18 8L15 5M22 8L25 5" stroke="#627794" strokeWidth="1.5" strokeLinecap="round" />
    </>;
    case "peaks": case "snow": return <>
      <Path d="M3 32L14 9Q16 5 18 10L27 32Z" fill="#90A5A0" />
      <Path d="M16 32L25 11Q27 6 30 12L38 32Z" fill="#B5C5B4" />
      {kind === "snow" && <Path d="M10 17L14 9Q16 5 18 10L21 18L17 16L14 19Z" fill="#F7FCFF" />}
    </>;
    case "jar": return <>
      <Path d="M10 14H30L33 26Q34 34 27 35H13Q6 34 7 26Z" fill="#A65F48" />
      <Ellipse cx="20" cy="14" rx="12" ry="4" fill="#7C4D3F" /><Ellipse cx="20" cy="11" rx="13" ry="4" fill="#BB7D60" />
      <Rect x="13" y="22" width="14" height="8" rx="3" fill="#F5D8B5" />
      <Path d="M17 26Q22 20 25 24Q22 29 17 26" fill="#C95043" />
    </>;
    case "pavilion": case "gate": return <>
      <Rect x="9" y="21" width="22" height="12" rx="1" fill="#C7A17B" />
      <Path d="M5 21Q12 18 14 12H26Q28 18 35 21Z" fill="#5B8880" />
      <Path d="M3 22H37" stroke="#446D66" strokeWidth="2" strokeLinecap="round" />
      {kind === "pavilion" ? <Path d="M13 24V32M20 24V32M27 24V32" stroke="#8B624C" strokeWidth="2" /> : <Path d="M16 33V28A4 4 0 0 1 24 28V33" fill="#775D4D" />}
      <Path d="M6 35H34" stroke="#B4C1B4" strokeWidth="2.5" strokeLinecap="round" />
    </>;
    case "orange": case "apple": case "pear": return <>
      <Path d={kind === "pear" ? "M17 12Q12 12 13 19C1 34 13 37 20 36C34 36 36 29 27 18Q27 11 23 12Z" : "M20 14C5 5 2 24 11 32Q17 37 20 33Q26 37 31 30C39 17 31 7 20 14Z"}
        fill={kind === "orange" ? "#F0AB49" : kind === "apple" ? "#DD7F73" : "#D7B96C"} />
      <Path d="M20 14V8" stroke="#916D49" strokeWidth="2.5" strokeLinecap="round" />{leaf}
      <Path d="M11 20Q8 24 12 28" fill="none" stroke="white" strokeWidth="2" opacity="0.5" strokeLinecap="round" />
    </>;
    case "bridge": return <>
      <Path d="M3 30Q9 27 15 30T27 30T39 30" fill="none" stroke="#93BCD2" strokeWidth="3" />
      <Path d="M4 25H36M11 9V29M29 9V29" stroke="#6E91AD" strokeWidth="2.5" strokeLinecap="round" />
      <Path d="M4 17Q20 31 36 17M5 18V25M17 23V25M23 23V25M35 18V25" fill="none" stroke="#8EA9BD" strokeWidth="1.5" />
    </>;
    case "tower": return <>
      <Path d="M20 4V11M17 23L14 35H26L23 23" stroke="#8197AF" strokeWidth="2.5" fill="#B2C5D4" strokeLinecap="round" />
      <Rect x="12" y="13" width="16" height="9" rx="4" fill="#8197AF" /><Path d="M15 16H25" stroke="#E4EFF7" strokeWidth="2" />
      <Path d="M6 36Q20 28 34 36" fill="#A2BCA0" />
    </>;
    case "plane": return <Path d="M18 6Q20 2 22 6L23 17L35 24V28L23 24V31L28 34V37L20 35L12 37V34L17 31V24L5 28V24L17 17Z" fill="#86A7C5" />;
    case "whale": return <>
      <Path d="M6 20Q12 9 25 16L30 22Q36 23 37 15Q40 28 30 31Q12 39 6 27Z" fill="#87AACB" />
      <Circle cx="12" cy="22" r="1.5" fill="#49627C" /><Path d="M14 10V5M14 8L9 6M14 8L19 5" stroke="#92BDCF" strokeWidth="2" strokeLinecap="round" />
    </>;
    case "pagoda": return <>
      <Path d="M12 33L16 14H24L28 33Z" fill="#C6AD7B" /><Rect x="12" y="9" width="16" height="5" rx="1" fill="#B59C6D" />
      <Rect x="8" y="33" width="24" height="3" rx="1.5" fill="#B59C6D" /><Path d="M15 21H25M14 27H26" stroke="#EAD8B6" strokeWidth="2" />
      <Rect x="18" y="17" width="4" height="5" fill="#816E4B" />
    </>;
    case "chestnut": return <>
      <Path d="M20 6Q16 11 10 15C-1 28 11 36 20 35C33 37 40 25 30 16Q24 11 20 6" fill="#A67451" />
      <Path d="M7 26Q20 22 33 26Q31 36 20 35Q9 35 7 26" fill="#DABB92" />
      <Path d="M13 16L11 20" stroke="#D0A07A" strokeWidth="2" strokeLinecap="round" />
    </>;
    case "bamboo": return <>
      <Path d="M15 35V7M25 35V13" stroke="#86AA79" strokeWidth="5" strokeLinecap="round" />
      <Path d="M12 16H18M12 25H18M22 22H28M22 31H28" stroke="#CCE0B7" strokeWidth="2" />
      <Path d="M25 18Q31 8 36 12Q34 20 25 18M15 12Q5 5 4 11Q7 17 15 12" fill="#719E72" />
    </>;
    case "reeds": return <>
      {[11,20,29].map((x,i)=><G key={x}><Path d={`M${x} 35V${12+i*3}`} stroke="#A5A36B" strokeWidth="2" /><Ellipse cx={x} cy={10+i*3} rx="3" ry="6" fill="#C8B783" /></G>)}
      <Path d="M5 35Q20 31 35 35" fill="none" stroke="#91B5BA" strokeWidth="3" />
    </>;
    case "fish": return <>
      <Path d="M8 23Q19 8 30 22L37 16V30L30 25Q19 37 8 23" fill="#8DB8CA" />
      <Circle cx="15" cy="22" r="1.7" fill="#4D798F" /><Path d="M20 17L22 12L27 19" fill="#6E9FAE" />
    </>;
    case "cheese": return <>
      <Path d="M6 22L27 8L35 22V33H6Z" fill="#EEC968" /><Path d="M6 22H35L27 8Z" fill="#F7DF93" />
      <Circle cx="15" cy="27" r="3" fill="#D5A950" /><Circle cx="28" cy="28" r="2" fill="#D5A950" /><Circle cx="24" cy="17" r="2" fill="#E8BE5D" />
    </>;
    case "book": return <>
      <Path d="M6 9Q14 7 20 12Q27 7 34 9V32Q26 30 20 35Q14 30 6 32Z" fill="#9CB6CD" /><Path d="M20 12V35" stroke="#EEF5FB" strokeWidth="2" />
      <Path d="M11 16H16V22H11M26 15V25M23 20H30" fill="none" stroke="#F5FAFF" strokeWidth="2" strokeLinecap="round" />
    </>;
    default: return <>
      <Circle cx="29" cy="11" r="5" fill="#EBCB7A" /><Path d="M3 22Q9 16 15 22T27 22T39 22M3 29Q9 23 15 29T27 29T39 29" fill="none" stroke="#83B1CD" strokeWidth="3.5" strokeLinecap="round" />
    </>;
  }
}

export default function RegionIcon({ trip, size = 44 }) {
  const motif = motifFor(trip);
  return <View accessible accessibilityLabel={motif ? `${motif[1]} 아이콘` : "여행지 아이콘"}
    style={{ width: size, height: size, borderRadius: Math.round(size * 0.34), backgroundColor: motif?.[2] || "#EDF2F6", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
    {motif ? <Svg width={size * 0.84} height={size * 0.84} viewBox="0 0 40 40" accessible={false}><Artwork kind={motif[0]} /></Svg> :
      <AppIcon name={trip?.scope === "overseas" ? "globe" : "compass"} size={size * 0.46} color="#8293A3" />}
  </View>;
}
