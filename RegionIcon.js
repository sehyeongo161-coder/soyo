import React, { memo } from "react";
import { View } from "react-native";
import Svg, { G, Path, Circle, Rect } from "react-native-svg";
import { artworkFor } from "./regionArtwork";
import { theme } from "./ui";

const ink = theme.ink, paper = "#FFFDF3", sun = "#FFD257", coral = "#FC8265";
const pink = "#FFB0BA", mint = "#8ED8BC", pine = "#4FA28B", blue = "#83CDE9";
const line = { stroke: ink, strokeWidth: 2.15, strokeLinejoin: "round", strokeLinecap: "round" };

function Blossom({ x, y, fill = pink, scale = 1 }) {
  return <G transform={`translate(${x} ${y}) scale(${scale})`}>
    <Path d="M0-7C4-17 13-9 7-3C18-3 14 9 6 6C9 17-5 16-4 7C-13 13-18 1-8-2C-16-9-4-16 0-7Z" fill={fill}/>
    <Circle r={3.2} fill={fill === sun ? coral : sun} strokeWidth={1.65}/>
  </G>;
}

function Mountain({ snow, blossom }) {
  return <>
    <Circle cx={45} cy={16} r={8} fill={snow ? coral : sun}/>
    <Path d="M6 46L22 21L38 46Z" fill={snow ? blue : mint}/>
    <Path d="M12 48L29 16H37L56 48Z" fill={snow ? "#80AFDA" : pine}/>
    {snow && <Path d="M22 29L29 16H37L45 30L36 26L33 31L28 26Z" fill={paper}/>}
    <Path d="M8 47Q25 38 39 43L55 42L54 50H9Z" fill={snow ? mint : "#C4DD79"}/>
    {blossom && <Blossom x={19} y={39} fill={blossom} scale={1.14}/>}
  </>;
}

function Palace({ bowl = false }) {
  return <>
    <Path d="M13 26H49V49H13Z" fill="#FFCC86"/>
    <Path d="M18 31H44V48H18Z" fill={mint}/>
    <Path d="M24 31V48M37 31V48M11 37H51M10 48H52V52H10Z" fill={coral}/>
    <Path d="M6 21Q16 24 23 11H39Q46 24 56 21L51 29Q30 32 11 29Z" fill="#6DA4B0"/>
    <Path d="M20 11H42M15 24H47M27 16L23 23M35 16L39 23" fill="none"/>
    {bowl ? <G>
      <Path d="M26 41Q28 33 36 35Q45 28 49 35Q56 34 57 41Z" fill={paper}/>
      <Path d="M36 35L39 41M48 35L46 41" stroke={pine} strokeWidth={4}/>
      <Path d="M25 41H58Q55 54 42 54Q29 54 25 41Z" fill={coral}/>
      <Path d="M30 46H54" stroke={paper} strokeWidth={1.8}/>
    </G> : <Blossom x={46} y={40}/>}
  </>;
}

function Bridge({ night }) {
  return <>
    <Circle cx={32} cy={20} r={9} fill={night ? paper : "#FFAB65"}/>
    <Path d="M6 32Q12 26 16 13Q31 41 47 13Q50 24 57 31M24 24V36M32 28V36M40 24V36" fill="none"/>
    <Path d="M13 42V12H19V42M44 42V12H50V42" fill={paper}/>
    <Path d="M6 34H57V40H6Z" fill={night ? "#BCB0DE" : coral}/>
    <Path d="M6 43Q12 37 19 43T32 43T45 43T57 43V50Q51 54 45 50T32 50T19 50T6 50Z" fill={night ? "#938BD2" : blue}/>
  </>;
}

function Island() {
  return <>
    <Path d="M11 51L14 24H39L43 51Z" fill="#A4B6AD"/>
    <Path d="M9 23Q9 9 26 9Q43 9 43 23Z" fill="#82908A"/>
    <Path d="M18 29H21M31 29H34M26 27L23 36H29ZM22 41H30" fill={paper}/>
    <Path d="M14 41L9 45V51H20V45Z" fill="#BCD0C3"/>
    <Circle cx={45} cy={41} r={12} fill="#FFA335"/>
    <Path d="M44 30Q41 19 55 21Q55 30 44 30Z" fill={mint}/>
    <Path d="M38 39Q38 36 41 36" fill="none" stroke={paper}/>
  </>;
}

function Taipei() {
  return <>
    <Path d="M8 52H55V40H42L37 48H8Z" fill={blue}/>
    <Path d="M22 7V14M18 15H26V21H18Z" fill={sun}/>
    {[16, 25, 34].map(y=><Path key={y} d={`M11 ${y}l3 10h16l3-10-11 2Z`} fill={mint}/>)}
    <Path d="M14 44H30L32 52H12Z" fill={pine}/>
    <Path d="M46 11V17M46 37V46M42 43H50" fill="none"/>
    <Rect x={36} y={16} width={20} height={22} rx={9} fill={coral}/>
    <Path d="M41 16H51M41 38H51M46 21V33" stroke={ink} strokeWidth={2.8}/>
    <Path d="M41 25H51M41 29H51" stroke={sun} strokeWidth={2.3}/>
  </>;
}

function ScenicSticker({ motif, label }) {
  switch (motif) {
    case "flower": return <Mountain blossom={label === "산수유" ? sun : pink}/>;
    case "snow": return <Mountain snow/>;
    case "fuji": return <Mountain snow blossom={pink}/>;
    case "peaks": return <Mountain/>;
    case "pavilion": return <Palace/>;
    case "bowl": return <Palace bowl/>;
    case "bridge": return <Bridge night={label === "밤바다"}/>;
    case "orange": return <Island/>;
    case "taipei": return <Taipei/>;
    case "tower": return <>
      <Circle cx={42} cy={20} r={9} fill={sun}/>
      <Path d="M25 6V16M22 25L20 47H31L28 25Z" fill={paper}/>
      <Path d="M16 15H34L32 26H18Z" fill={coral}/>
      <Path d="M17 18H33V22H17Z" fill={blue} strokeWidth={1.4}/>
      <Path d="M6 50Q16 31 34 42Q48 34 56 50Z" fill={mint}/>
      <Path d="M14 51Q38 42 54 51Z" fill={pine}/>
    </>;
    case "sea": return <>
      <Circle cx={33} cy={20} r={10} fill={sun}/>
      <Path d="M7 37Q16 11 31 33Q43 21 56 37Z" fill={mint}/>
      <Path d="M6 37Q12 31 19 37T32 37T45 37T57 37V49Q51 53 45 49T32 49T19 49T6 49Z" fill={blue}/>
      <Path d="M14 42Q19 39 23 42M32 44H42" stroke={paper} fill="none"/>
    </>;
    case "cherry": return <>
      <Path d="M29 45Q44 23 55 33Q54 51 29 45Z" fill={mint}/>
      <Blossom x={26} y={30} scale={1.58}/>
      <Blossom x={44} y={19} scale={0.78} fill="#FFE0D6"/>
    </>;
    default: return null;
  }
}

// The backing follows each illustration's contour, like the cut edge of a sticker.
const cuts = {
  mountain: "M6 50L5 39L18 19L24 20L30 13L36 14Q48 0 55 14L51 25L58 46L55 52H27L17 55L8 52Z",
  pavilion: "M8 53V31L4 20L15 18L22 9H41L48 17L58 20L54 31L59 41L55 54H41L35 52Z",
  bridge: "M5 51V30L12 20V11H21V16Q32 3 42 16V11H52V21L58 31V51Q48 55 37 52L19 54Z",
  orange: "M7 53V43L12 25L7 24Q7 6 26 7Q41 6 45 20L56 19V28L53 32Q69 52 43 55Z",
  taipei: "M6 53V46H12L10 15H18L22 6L26 14H35L34 21L46 10L57 18V32L53 39L57 40V53Z",
  tower: "M5 51L12 41L19 37V29L14 15L22 13L25 5L30 13Q49 1 53 18L51 28L42 33L51 39L57 51Z",
  sea: "M5 51V34L11 24L20 23L27 10L40 10L46 24L57 33V51Z",
  cherry: "M6 32L9 15L23 9L35 13L43 8L55 14L54 24L50 30L56 33L51 44L37 49L22 52L10 47Z",
};
const silhouettes = { ...cuts, flower: cuts.mountain, snow: cuts.mountain, fuji: cuts.mountain, peaks: cuts.mountain, bowl: cuts.pavilion };

const colors = {
  apple: coral, bread: "#FFBE70", tea: mint, coffee: "#E4A877", cheese: sun,
  forest: mint, teaField: mint, bamboo: mint, reeds: sun,
  fish: blue, sail: blue, wave: blue, tide: blue, whale: blue,
  chestnut: "#E6A671", rice: sun, bowl: coral, orange: "#FFB23F", maple: coral,
  crown: sun, lantern: coral, tulip: pink, pagoda: "#E9BD80", pagodaTemple: "#FFC479",
  tokyo: coral, castle: mint, hotel: blue, skyline: blue, hat: sun, globe: blue,
  gate: mint, train: mint, plane: blue, cliff: "#EEBA88", pear: sun, vase: mint,
  sunset: coral, flower: pink, squid: pink, butterfly: pink, jar: coral, dome: "#EEBA88",
};

function Sticker({ art, size, faded }) {
  const { d, motif, label } = art;
  const scenic = (motif !== "orange" || label === "감귤") && (motif !== "bowl" || label === "비빔밥");
  const cut = scenic && silhouettes[motif];
  const edge = cut || d;
  const fill = colors[motif] || "#C6B7E9";
  return (
    <View accessible accessibilityLabel={label + " 스티커"} style={{ width: size, height: size, flexShrink: 0, opacity: faded ? 0.38 : 1 }}>
      <Svg width={size} height={size} viewBox={cut ? "-2 -3 68 68" : "-2 -2 28 28"} aria-hidden>
        <G strokeLinejoin="round" strokeLinecap="round" fill={paper}>
          <Path d={edge} stroke="#B99568" strokeWidth={cut ? 9 : 5.2} transform={cut ? "translate(0 1.2)" : "translate(0 .6)"}/>
          <Path d={edge} stroke={paper} strokeWidth={cut ? 7 : 4.4}/>
        </G>
        {cut ? <G {...line}><ScenicSticker motif={motif} label={label}/></G> : <>
          <Path {...line} d={d} strokeWidth={1.32} fill={fill}/>
          <Path d="M19 1L20 4L23 5L20 6L19 9L18 6L15 5L18 4Z" fill={sun} stroke={ink} strokeWidth={0.85} strokeLinejoin="round"/>
        </>}
      </Svg>
    </View>
  );
}

const MemoSticker = memo(Sticker);

export default function RegionIcon({ trip, size = 44, faded = false }) {
  return <MemoSticker art={artworkFor(trip)} size={size} faded={faded}/>;
}
