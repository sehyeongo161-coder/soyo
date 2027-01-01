import React, { useEffect, useState } from "react";
import { Animated, Easing, Platform, Text, View } from "react-native";
import Svg, { G, Path, Rect, Circle, Ellipse, Defs, LinearGradient, Stop } from "react-native-svg";
import { reducedMotion, useBoxWidth } from "./motion";

const ink = "#382D28", white = "#FFFEFA", gold = "#FFCA37", mint = "#68D3B4";
const outline = { stroke: ink, strokeWidth: 1.5, strokeLinejoin: "round", strokeLinecap: "round" };
export const roman = {
  구례:"Gurye", 하동:"Hadong", 곡성:"Gokseong", 무주:"Muju", 진안:"Jinan", 순창:"Sunchang", 남원:"Namwon",
  서울:"Seoul", 부산:"Busan", 대구:"Daegu", 대전:"Daejeon", 광주:"Gwangju", 울산:"Ulsan", 인천:"Incheon",
  세종:"Sejong", 전주:"Jeonju", 여수:"Yeosu", 순천:"Suncheon", 광양:"Gwangyang", 목포:"Mokpo", 담양:"Damyang",
  강릉:"Gangneung", 속초:"Sokcho", 경주:"Gyeongju", 포항:"Pohang", 춘천:"Chuncheon", 양양:"Yangyang",
  수원:"Suwon", 가평:"Gapyeong", 대천:"Daecheon", 보령:"Boryeong", 군산:"Gunsan", 익산:"Iksan", 완주:"Wanju",
  창원:"Changwon", 통영:"Tongyeong", 거제:"Geoje", 안동:"Andong", 제천:"Jecheon",
  경기:"Gyeonggi", 강원:"Gangwon", 충북:"Chungbuk", 충남:"Chungnam", 전북:"Jeonbuk", 전남:"Jeonnam", 경북:"Gyeongbuk", 경남:"Gyeongnam",
};
const range = n => Array.from({length:n}, (_,i)=>i);
const center = (x,y) => ({position:"absolute",left:"50%",marginLeft:x,top:y});

function Landscape({ flight }) {
  return <>
    <Defs>
      <LinearGradient id="departureSky" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#59B9F9"/><Stop offset="1" stopColor="#D7F6FF"/>
      </LinearGradient>
    </Defs>
    <Rect x={-340} width={1000} height={180} fill="url(#departureSky)"/>
    <Path fill={white} d="M-20 36Q-12 27 0 29Q5 17 19 22C28 4 55 9 57 24Q70 20 76 30Q90 30 92 36Z M210 26Q213 21 222 21Q232 10 242 21Q252 20 256 26Z M264 65Q270 56 281 59Q288 46 301 53Q314 35 334 57L366 65Z"/>
    <G transform={flight?"translate(0 55) scale(1 .68)":"translate(0 0)"}>
      <Path d="M-340 60L-145 35L-20 76Q16 68 40 53T85 53L137 84Q165 60 181 68Q211 46 226 50Q274 1 316 40L417 79L660 30V180H-340Z" fill="#609CB3"/>
      <Path d="M-340 74L-65 80L0 48Q12 44 33 58T86 74L137 94Q163 65 194 77L246 53Q260 52 268 58Q288 37 309 48L435 85L660 42V180H-340Z" fill={flight?"#5190AB":"#357C68"}/>
      {!flight && <Path d="M-340 64L-100 48L-5 79Q14 63 33 77Q45 68 64 92Q84 84 98 93Q125 77 146 96Q172 78 194 92Q222 71 255 77Q284 53 300 70Q316 52 347 68L660 39V180H-340Z" fill="#69AA5E"/>}
    </G>
  </>;
}

function Gate() {
  return <G {...outline}>
    <Path fill="#C9CFD2" d="M-340 148L54 121V127L-340 185ZM660 148L266 121V127L660 185Z"/>
    {[42,120,200,278].map(x=><G key={x} transform={`translate(${x} 0)`}>
      <Rect x={-5} y={75} width={10} height={56} fill="#E7D9C4"/>
      <Path d="M-5 77H5V91L-5 87Z" fill="#998B83" stroke="none"/>
      <Rect x={-13} y={106} width={26} height={34} rx={3} fill="#F9F4DC"/>
      <Rect x={-11} y={110} width={22} height={18} rx={1} fill="#5494B8"/>
      <Path d="M-10 111H2L-10 123Z" fill="#99DFF6" stroke="none"/>
      <Path d="M2 111V127M-11 128H11" fill="none"/>
      <Path d="M-15 143L-12 130H12L15 143Z" fill={gold}/>
      <Path d="M-11 139L-5 133M-2 139L4 133M7 139L11 135" strokeWidth={3.2}/>
    </G>)}
    <Path d="M5 68H315L294 85H26Z" fill="#B8A99C"/>
    <Path d="M28 72L41 84M113 72L119 84M207 72L201 84M292 72L279 84" stroke="#887469"/>
    <Rect x={4} y={60} width={312} height={12} rx={2} fill="#FCF3DF"/>
    <Path d="M6 69H314" stroke="#DFCFB7" strokeWidth={3}/>
    {[81,160,239].map(x=><G key={x} transform={`translate(${x} 79)`}>
      <Rect x={-11} y={-6} width={22} height={13} rx={1.6} fill="#13222D"/>
      {x===160?<Path d="M0 -4V4M-4 0L0 4L4 0" fill="none" stroke="#42F68C" strokeWidth={2.5}/>:
        <Path d="M-4 -3L4 4M4 -3L-4 4" stroke="#FF5446" strokeWidth={2.5}/>}
    </G>)}
    <Rect x={108} y={16} width={104} height={44} rx={4} fill="#00794D"/>
    <Rect x={110.5} y={18.5} width={99} height={39} rx={2.5} fill="none" stroke={white} strokeWidth={1.2}/>
  </G>;
}

function Road() {
  return <>
    <Path fill="#478C48" d="M-340 89H-35Q-27 73-12 89Q2 74 18 89Q28 76 45 91Q67 80 74 97Q89 83 102 101Q118 87 130 105Q149 88 154 102Q175 90 189 104Q203 86 222 97Q238 79 253 90Q268 76 280 87Q295 68 304 84Q320 67 336 80L660 86V133H-340Z"/>
    <Path fill="#85BD54" d="M-340 108H-14Q1 90 16 105Q31 95 48 116Q58 101 72 112Q87 103 95 117Q109 104 120 118Q137 107 145 115Q159 106 171 116Q187 104 209 113Q230 96 245 111Q268 91 280 108Q291 86 308 101Q324 83 340 100L660 93V134H-340Z"/>
    <Path fill="#ACA7B1" d="M-340 141L55 121H265L660 141V180H-340Z"/>
    <Path fill="#86808E" d="M-340 143L38 125H282L660 143V180H-340Z"/>
    {/* 요금소 너머로 이어지는 출구 차로 */}
    <Path fill="#86808E" d="M109 126L146 100H174L211 126Z"/>
    <Path d="M121 125L148 100M199 125L172 100" stroke={white} strokeWidth={2}/>
    <Path d="M137 136H183" stroke="#645F70" strokeWidth={4}/>
    <Path d="M-90 180L46 125M410 180L274 125M56 180L133 124M264 180L187 124" stroke={white} strokeWidth={5} fill="none"/>
    <Path d="M58 180L134 124M262 180L186 124" stroke="#39B2FF" strokeWidth={3} fill="none"/>
    <Path d="M160 180V166M160 156V149M16 178L34 166M47 157L58 149M304 178L286 166M273 157L262 149" stroke={white} strokeWidth={4}/>
    <Path d="M-89 139V154M-52 132V149M-22 129V144M1 126V140M19 124V136M409 139V154M372 132V149M342 129V144M319 126V140M301 124V136" stroke={ink} strokeWidth={3}/>
    <Gate/>
  </>;
}

const tailLamp = "M26 74Q46 75 77 81Q85 82 87 88H62L48 97Q24 98 24 85Q23 77 26 74Z";
// LF 쏘나타 초기형. 좌우가 같은 부품은 차체 중심을 기준으로 반사한다.
function Car() {
  return <Svg width="100%" height="100%" viewBox="0 0 240 192" preserveAspectRatio="none">
    <Defs>
      <LinearGradient id="sonataMetal" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#A6A6A9"/>
        <Stop offset=".12" stopColor="#67686D"/>
        <Stop offset=".35" stopColor="#999BA0"/>
        <Stop offset=".43" stopColor="#797A80"/>
        <Stop offset=".53" stopColor="#51535A"/>
        <Stop offset=".70" stopColor="#808186"/>
        <Stop offset=".75" stopColor="#97989C"/>
        <Stop offset=".83" stopColor="#76777C"/>
        <Stop offset="1" stopColor="#515258"/>
      </LinearGradient>
      <LinearGradient id="sonataReflection" x1="0%" y1="0%" x2="100%" y2="0%">
        <Stop offset="0" stopColor={white} stopOpacity=".08"/>
        <Stop offset=".24" stopColor={white}/>
        <Stop offset=".48" stopColor={white} stopOpacity=".08"/>
        <Stop offset=".88" stopColor={white} stopOpacity=".6"/>
        <Stop offset="1" stopColor={white} stopOpacity="0"/>
      </LinearGradient>
    </Defs>
    <Ellipse cx={120} cy={179} rx={112} ry={10} fill={ink} opacity={.4}/>
    <G {...outline} strokeWidth={3}>
      {[19,185].map(x=><G key={x}>
        <Rect x={x} y={144} width={36} height={37} rx={8} fill="#29272A"/>
        <Path d={`M${x+10} 158v19m13-19v19`} stroke="#414045" strokeWidth={2}/>
      </G>)}
      {[false,true].map(right=><G key={String(right)} transform={right?"translate(240 0) scale(-1 1)":"translate(0 0)"}>
        <Path d="M26 76L12 73Q4 71 7 62Q9 55 24 56Q31 56 32 67Z" fill="#686A70"/>
        <Path d="M25 71L13 69Q8 68 11 63Q13 59 24 60Q28 60 28 65Z" fill="#99B6C6" stroke="none"/>
        <Path d="M12 68L19 60H25L17 70Z" fill="#EDF7FB" stroke="none"/>
      </G>)}
      <Path d="M23 161H217L209 136H31Z" fill="#302F33"/>
      <Path d="M17 143Q14 119 21 82Q22 74 31 64L44 27Q47 18 58 17Q120 10 182 17Q193 18 196 27L209 64Q218 74 219 82Q226 119 223 143Q221 158 214 158H207L199 151H41L33 158H26Q19 158 17 143Z" fill="url(#sonataMetal)"/>
      <G fill="url(#sonataReflection)" stroke="none">
        <Path d="M39 46L46 26Q48 20 60 19Q120 12 181 19L192 24Q122 18 60 24Q50 25 39 46Z"/>
        <Path d="M25 76Q30 65 43 64Q120 58 199 65Q209 66 215 76Q205 69 192 70Q112 65 45 70Q31 70 25 76Z"/>
        <Path d="M20 108Q38 122 120 120Q201 122 220 108L219 112Q196 125 120 123Q44 125 21 112Z"/>
      </G>
      <Path d="M113 18L117 11Q120 8 123 11L127 18Z" fill="#77787D" strokeWidth={2.5}/>
      <Path d="M39 61L49 33Q50 29 56 29Q120 25 184 29Q190 29 191 33L201 61Q120 58 39 61Z" fill="#405970"/>
      <Path d="M63 58L97 29H111L77 58ZM81 58L115 29H121L87 58Z" fill="#64849D" stroke="none"/>
      <Path d="M55 145H185" fill="none" stroke="#CFCECC" strokeWidth={2.5}/>
      <Path d="M32 65L52 108Q55 116 64 116H176Q185 116 188 108L208 65M78 88H162" strokeWidth={2} fill="none"/>
      {[false,true].map(right=><G key={String(right)} transform={right?"translate(240 0) scale(-1 1)":"translate(0 0)"} strokeWidth={2}>
        <Path d={tailLamp} fill="#E83735"/>
        <Path d="M30 81L58 84L48 89L32 87Z" fill="#FFEEE0" stroke="none"/>
        <Path d="M36 75L45 97"/>
        <Path d="M29 136L61 139L68 143H34Z" fill="#F24B40"/>
      </G>)}
      <Rect x={91} y={92} width={58} height={17} rx={3} fill={white} strokeWidth={2.5}/>
      <Ellipse cx={120} cy={79} rx={11} ry={6} fill="#413E40" stroke="none"/>
      <G stroke={white} strokeWidth={1.8} fill="none">
        <Ellipse cx={120} cy={79} rx={10} ry={5}/>
        <Path d="M114 82L118 75M122 83L126 76M116 79H124"/>
      </G>
    </G>
  </Svg>;
}

function BrakeLights({ opacity }) {
  return <Animated.View style={{position:"absolute",left:0,top:0,width:"100%",height:"100%",opacity}}>
    <Svg width="100%" height="100%" viewBox="0 0 240 192" preserveAspectRatio="none">
      {[false,true].map(right=><G key={String(right)} transform={right?"translate(240 0) scale(-1 1)":"translate(0 0)"}>
        <Path d={tailLamp} fill="#FF2318" stroke="#FF291D" strokeWidth={15} strokeLinejoin="round" strokeOpacity={.22}/>
        <Path d="M29 80L56 83L47 91L31 88Z" fill="#FFF3C6"/>
        <Path d="M52 80L78 85" stroke="#FFB15C" strokeWidth={4} strokeLinecap="round"/>
      </G>)}
      <Rect x={95} y={49} width={50} height={10} rx={4} fill="#FF3829" stroke="#FF2214" strokeWidth={7} strokeOpacity={.28}/>
      <Rect x={100} y={52} width={40} height={4} rx={2} fill="#FFE3A8"/>
    </Svg>
  </Animated.View>;
}

// 더 뉴 아반떼(CN7) 후면. 좌우 제동등과 차폭등을 분리해 중앙 띠의 밝기는 유지한다.
const cn7Lamp = "M20 91L21 79L66 80H174L219 79L220 91";
const cn7Brake = "M22 75L45 78M195 78L218 75";
const cn7Sides = ["translate(0 0)", "translate(240 0) scale(-1 1)"];

function Cn7Car() {
  return <Svg width="100%" height="100%" viewBox="0 0 240 192" preserveAspectRatio="none">
    <Defs>
      <LinearGradient id="cn7White" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#F7FAFF"/>
        <Stop offset=".35" stopColor="#FFFFFF"/>
        <Stop offset=".47" stopColor="#C6D1E4"/>
        <Stop offset=".72" stopColor="#F4F7FF"/>
        <Stop offset="1" stopColor="#A9B7CC"/>
      </LinearGradient>
      <LinearGradient id="cn7Glass" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#233144"/>
        <Stop offset=".64" stopColor="#66849C"/>
        <Stop offset="1" stopColor="#34455A"/>
      </LinearGradient>
      <LinearGradient id="cn7Trim" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#404859"/>
        <Stop offset="1" stopColor="#151925"/>
      </LinearGradient>
    </Defs>
    <Ellipse cx={120} cy={178} rx={116} ry={11} fill={ink} opacity={.46}/>
    <G {...outline} strokeWidth={2.7}>
      <Path d="M13 138H227V159L205 166Q120 170 35 166L13 159Z" fill="#171920"/>
      {cn7Sides.map(transform => <G key={transform} transform={transform}>
        <Rect x={10} y={136} width={29} height={48} rx={5} fill="#20212A"/>
        <Path d="M16 157V180M32 159V180" stroke="#393E49" strokeWidth={2}/>
        <Path d="M34 63L12 61L8 55L13 51L30 50Z" fill="#202634"/>
        <Path d="M12 55L16 53H28L24 58H14Z" fill="#536071" stroke="none"/>
      </G>)}
      <Path d="M9 146Q4 110 18 71L31 57L46 22Q50 11 61 9Q120 3 179 9Q190 11 194 22L209 57L222 71Q236 110 231 146L223 153H17Z" fill="url(#cn7White)"/>
      <Path d="M49 48Q39 33 49 22Q55 15 68 15Q120 11 172 15Q185 15 191 22Q201 33 191 48Z" fill="url(#cn7Glass)" stroke="#283141"/>
      <G stroke="none">
        <Path d="M54 41Q49 26 62 25Q120 20 178 25Q191 26 186 41Z" fill="#91ADBF"/>
        <Path d="M64 42Q67 32 77 33Q87 32 90 42M150 42Q153 32 163 33Q173 32 176 42M96 42Q100 36 120 36Q140 36 144 42" fill="#37455A"/>
        <Path d="M56 39L78 16H88L65 39ZM70 39L93 16H97L75 39Z" fill="#FFF" opacity={.18}/>
        <Path d="M115 14L119 5H121L125 14L120 21Z" fill="#222734"/>
        <Path d="M31 60L43 34L49 48L64 60ZM209 60L197 34L191 48L176 60Z" fill="#CED8E9"/>
        <Path d="M22 69L47 58Q120 52 193 58L218 69Z" fill="#FFFFFF"/>
      </G>
      {/* 검은 트렁크 가니시와 그 아래로 이어지는 얇은 램프 */}
      <Path d="M19 69L32 60Q120 52 208 60L221 69L195 77H45Z" fill="url(#cn7Trim)" stroke="#1B202C" strokeWidth={1.6}/>
      <Path d="M48 59L68 73M192 59L172 73" stroke="#707B91" strokeWidth={1.4}/>
      <Ellipse cx={120} cy={67} rx={9.5} ry={4.4} fill="none" stroke="#B6C1CE" strokeWidth={1.5}/>
      <Path d="M114 70L118 64M122 70L126 64M116 67H124" stroke="#B6C1CE" strokeWidth={1.8}/>
      <Path d="M19 70L46 74H194L221 70L222 94L216 89L165 81H75L24 89L18 94Z" fill="#271E2D" stroke="#171C27" strokeWidth={1.6}/>
      <Path d={cn7Brake} fill="none" stroke="#A73547" strokeWidth={4}/>
      <Path d={cn7Lamp} fill="none" stroke="#E93046" strokeWidth={3.3}/>
      <Path d="M27 85L51 82H62L26 87ZM213 85L189 82H178L214 87Z" fill="#BDD0DB" stroke="none"/>
      <Path d="M44 72L56 95L65 103H175L184 95L196 72" fill="none" stroke="#424959" strokeWidth={1.4}/>
      <Path d="M58 96H182L175 103H65Z" fill="url(#cn7Trim)" stroke="none"/>
      {/* AVANTE */}
      <Path d="M83 92L85 89L87 92M84 91H86M97 89L99 92L101 89M111 92L113 89L115 92M112 91H114M125 92V89L129 92V89M139 89H143M141 89V92M157 89H153V92H157M153 90.5H156" stroke="#738196" fill="none" strokeWidth={1.25}/>
      {/* 반사등 옆 사선과 중앙이 솟은 범퍼 테두리 */}
      <Path d="M10 128L18 113Q20 110 26 110H214Q220 110 222 113L230 128L226 150L218 156H22L14 150Z" fill="#171B24"/>
      <Path d="M20 114H220L225 135L215 148Q120 130 25 148L15 135Z" fill="url(#cn7Trim)" stroke="none"/>
      {cn7Sides.map(transform => <G key={transform} transform={transform} stroke="none">
        <Path d="M18 115H57L74 130L67 138L17 146Z" fill="#171A22"/>
        <Path d="M21 125H65L70 129H22Z" fill="#D92537"/>
        <Path d="M24 125.6H64" stroke="#FF837B" strokeWidth={1.1}/>
        <Path d="M48 146V153M85 141V151" stroke="#393F4B" strokeWidth={2}/>
      </G>)}
      <Path d="M18 115L13 128L16 146Q17 151 24 149L72 141H168L216 149Q223 151 224 146L227 128L222 115" fill="none" stroke="#AAB5C2" strokeWidth={2}/>
      <Rect x={85} y={115} width={70} height={16} rx={2} fill={white} stroke="#111621" strokeWidth={2}/>
      <Path d="M88 117V129" stroke="#275A9C" strokeWidth={4}/>
      <Path d="M96 123H109M116 123H121M128 123H148" stroke="#475361" strokeWidth={3.5}/>
    </G>
  </Svg>;
}

function Cn7BrakeLights({ opacity }) {
  return <Animated.View style={{position:"absolute",left:0,top:0,width:"100%",height:"100%",opacity}}>
    <Svg width="100%" height="100%" viewBox="0 0 240 192" preserveAspectRatio="none">
      <G fill="none" strokeLinecap="round">
        <Path d={cn7Brake} stroke="#FF3021" strokeWidth={15} strokeOpacity={.36}/>
        <Path d={cn7Brake} stroke="#FF241A" strokeWidth={7}/>
        <Path d={cn7Brake} stroke="#FFCAA1" strokeWidth={2.4}/>
      </G>
      <Rect x={102} y={38} width={36} height={4} rx={2} fill="#FF3829" stroke="#FF2214" strokeWidth={5} strokeOpacity={.32}/>
      <Rect x={105} y={39} width={30} height={1.8} rx={1} fill="#FFE5A8"/>
    </Svg>
  </Animated.View>;
}

function Airport() {
  return <>
    <Rect x={-340} y={124} width={1000} height={56} fill="#9BC752"/>
    <Rect x={-340} y={136} width={1000} height={36} fill="#807D90"/>
    <Path d="M-340 136H660M-340 170H660" stroke={white} strokeWidth={2}/>
    <Path d="M-340 151H660" stroke={white} strokeWidth={2} strokeDasharray="32 20"/>
    {range(5).map(i=><Path key={i} d={`M${54-i*6} ${141+i*5}h40l-3 3h-40Z`} fill={white}/>)}
    <G {...outline} strokeWidth={1.2}>
      <Path d="M-340 105H18Q70 71 135 102T260 105H660V130H-340Z" fill="#3C83AF"/>
      <Path d="M-340 115H660M-340 121H660M27 104H138M52 98H120" stroke="#9AD7ED" strokeWidth={.8}/>
      <Path d={range(49).map(i=>`M${i*10-80} ${i>=11&&i<21?96:110}V129`).join("")} stroke="#AFE1F1" strokeWidth={.8}/>
      <Path d="M-340 100H18Q70 66 135 97T260 100H660V106H260Q200 134 135 103T18 106H-340Z" fill={white}/>
      <Path d="M-340 130H660" strokeWidth={2}/>
      {[60,181].map(x=><G key={x} transform={`translate(${x} 109)`}>
        <Path d="M2 19V7H35V19M14 19V7" fill="none" strokeWidth={2}/>
        <Rect y={4} width={36} height={7} fill="#DACFC1"/>
        <Path d="M4 5V10M9 5V10M14 5V10M19 5V10M24 5V10" stroke="#998E86"/>
        <Rect x={30} y={2} width={8} height={10} rx={1} fill="#F2E9DB"/>
        <Path d="M38 16V21M59 16V21M55 16V21" strokeWidth={2}/>
        <Path d="M69 13L78 0H84L81 15" fill={mint}/>
        <Path d="M28 15Q29 10 38 10H85Q77 18 69 18H38Q29 18 28 15Z" fill={white}/>
        <Path d="M36 13H65" strokeDasharray="1 2"/>
        <Path d="M49 15L65 13L72 14L55 18Z" fill="#B2B9CA"/>
      </G>)}
      <G transform="translate(29 0)" strokeWidth={1.6}>
        <Path d="M0 10V43M-8 21V38M7 16V35"/>
        <Path d="M-7 58H7L11 130H-11Z" fill="#F9F0DA"/>
        <Path d="M3 59H7L11 129H5Z" stroke="none" fill="#A6B1BB"/>
        <Path d="M-19 39H19L12 57H-12Z" fill="#4993C6"/>
        <Path d="M-15 43H15M-12 51H12" stroke="#B9E8FA"/>
        <Path d="M-10 40L-7 55M0 40V55M10 40L7 55"/>
        <Path d="M-20 40V34Q0 28 20 34V40ZM-14 56H14L9 62H-9Z" fill={white}/>
        <Rect x={-10} y={26} width={20} height={6} rx={2} fill="#E7D6BE"/>
      </G>
      {range(17).map(i=><Circle key={i} cx={i*36-110} cy={173} r={2.6} fill={gold}/>)}
    </G>
  </>;
}

// 진입하면서 감속하고, 브레이크를 놓은 뒤에도 부스 사이로 계속 굴러간다.
// 바퀴의 접지점이 소실선(y=94)에 가까워지는 만큼 차와 그림자도 함께 줄인다.
const BRAKE_RELEASE = .48;
const drive = range(61).map(i => {
  const t = i / 60, remaining = 1 - t;
  const exit = Math.max(0, (t - BRAKE_RELEASE) / (1 - BRAKE_RELEASE));
  const wheelY = 114 + 60 * remaining ** 1.5 + 168 * remaining ** 8
    + 23 * (1 - exit * exit * (3 - 2 * exit));
  const scale = (wheelY - 94) / 126;
  // 96 높이의 차에서 뒷바퀴는 확대·축소 중심보다 43 아래에 있다.
  return { t, top: wheelY - 48 - 43 * scale, scale };
});
drive.push({ t: 2, top: 87, scale: .9 }); // 통행권 뒤에서 원래 대기 위치로 복귀
const driveTimes = drive.map(f => f.t);
const driveScale = drive.map(f => f.scale);

const FLIGHT_MS = 2115;
// 마지막 2는 항공권이 찍힌 뒤 출발선에 대기하는 상태다.
const flightFrames = (...ms) => [0, ...ms.map(t => t / FLIGHT_MS), 1, 2];
const run = flightFrames(338, 646, 862, 1215, 1600, 1877);
const noseGear = flightFrames(923, 1054, 1385, 1515);
const mainGear = flightFrames(1000, 1131, 1462, 1592);

// 회전축을 동체 안에 두고 바퀴 위에 기체를 그려 수납되는 깊이를 표현한다.
function LandingGear({ nose, k, step }) {
  const hinge = nose ? 159 : 84;
  const angle = nose ? "90deg" : "-90deg";
  const rotate = step(
    nose ? noseGear : mainGear,
    ["0deg","0deg",nose?"12deg":"-12deg",nose?"78deg":"-78deg",angle,angle,"0deg"]
  );
  return <Animated.View style={{position:"absolute",left:(hinge-26)*k,top:10*k,
    width:52*k,height:52*k,transform:[{rotate}]}}>
    <Svg width="100%" height="100%" viewBox="0 0 52 52">
      <G {...outline}>
        <Path d={nose ? "M26 26V46" : "M24 26V46M29 26V46"} strokeWidth={2}/>
        {(nose ? [26] : [22,30]).map(x=><Circle key={x} cx={x} cy={46} r={3.4} fill="#4E4D5A"/>)}
      </G>
    </Svg>
  </Animated.View>;
}

function Airliner() {
  return <Svg width="100%" height="100%" viewBox="0 0 188 64" style={{position:"absolute"}}>
    <G {...outline}>
      <Path d="M83 32L54 11H64L115 32" fill="#CBD6E3"/>
      <Path d="M24 35L6 4H19L49 32" fill={mint}/>
      <Path d="M11 30L154 24Q169 23 175 30Q194 40 171 44Q135 49 58 45Q28 43 11 30Z" fill={white}/>
      <Path d="M32 38Q93 43 180 37Q183 45 115 45Q50 46 32 38Z" fill="#DCE1ED" stroke="none"/>
      <Path d="M27 36Q74 41 162 34" stroke={gold} strokeWidth={2.4} fill="none"/>
      <Path d="M42 33L150 29" strokeWidth={2} strokeDasharray="0.5 3.7"/>
      <Path d="M164 28L171 28L176 32L165 32Z" fill="#415D79"/>
      <Path d="M39 36L10 24H3L19 36ZM86 37L44 51H62L123 37Z" fill="#B9C6D9"/>
      <Path d="M95 41L111 40V52H96Q91 46 95 41Z" fill={white}/>
      <Ellipse cx={111} cy={46} rx={4} ry={6} fill="#4F637B"/>
    </G>
  </Svg>;
}

// All moving parts use the same 180-unit vertical canvas. Keep the key features
// in the centre on wide cards and extend the landscape to the edges.
export const TravelPassContext = React.createContext(null);

export function Departure({ flight, vehicle = "lf", sign, height }) {
  const {onPassed, stamp, vehicleOpacity = 1} = React.useContext(TravelPassContext) || {};
  const [width,widthBox] = useBoxWidth();
  const [progress] = useState(()=>new Animated.Value(reducedMotion()?1:0));
  const ready = width>0;
  useEffect(()=>{
    if (!ready || reducedMotion()) { if (ready) progress.setValue(1); return; }
    const motion = Animated.timing(progress,{toValue:1,duration:flight?FLIGHT_MS:2750,easing:Easing.linear,useNativeDriver:Platform.OS!=="web",isInteraction:false});
    motion.start(({finished}) => {
      if (finished) onPassed?.();
    });
    return ()=>motion.stop();
  },[ready,progress,flight,onPassed]);
  const k = height/180;
  // 0~1은 주행 또는 이륙, 2는 표 뒤에서 되돌린 최종 대기 위치다.
  const phase = stamp ? Animated.add(progress, stamp.interpolate({
    inputRange:[.2,.3],outputRange:[0,1],extrapolate:"clamp"
  })) : progress;
  const step = (inputRange,outputRange)=>phase.interpolate({inputRange,outputRange,extrapolate:"clamp"});
  const exit = width/2 + 100*k;
  // 활주로 왼쪽 흰 줄에 주륜을 맞추되 좁은 카드에서도 꼬리가 잘리지 않게 한다.
  const startLine = Math.min(0, Math.max(-70*k, 102*k-width/2));
  // 주바퀴까지 수납한 뒤에만 오른쪽으로 빠르게 빠져나간다.
  const advance = step(run,[-width/2-96*k,-width*.46,-width*.29,-width*.17,
    -width*.02,stamp ? width*.16 : width*.09,stamp ? width*.39 : width*.14,
    stamp ? exit : width*.17,startLine]);
  const english = Object.hasOwn(roman,sign) ? roman[sign] : "";
  return <View aria-hidden pointerEvents="none" {...widthBox}
    style={{height,backgroundColor:"#91D7FF",overflow:"hidden",borderTopLeftRadius:9,borderTopRightRadius:9}}>
    <Svg width="100%" height={height} viewBox="0 0 320 180" preserveAspectRatio="xMidYMid meet" style={{position:"absolute"}}>
      <Landscape flight={flight}/>
      {flight?<Airport/>:<Road/>}
    </Svg>
    {flight ? ready && <Animated.View style={{position:"absolute",width:"100%",height,opacity:vehicleOpacity}}>
      {/* 활주 중에는 그림자를 유지하고 주바퀴 수납이 끝날 때 사라진다. */}
      <Animated.View style={[center(-67*k,153*k),{
        opacity:step(run,[.38,.38,.38,.36,.19,0,0,0,.38]),
        transform:[{translateX:advance},{scale:step(run,[1,1,1,.96,.62,.18,.18,.18,1])}],
      }]}>
        <Svg width={134*k} height={9*k}><Ellipse cx={67*k} cy={4*k} rx={66*k} ry={4*k} fill={ink}/></Svg>
      </Animated.View>
      <Animated.View style={[center(-94*k,96*k),{width:188*k,height:64*k,transform:[
        {translateX:advance},{translateY:step(run,[0,0,0,-4*k,-23*k,-50*k,stamp ? -79*k : -66*k,stamp ? -105*k : -76*k,0])},
        {rotate:step(run,["0deg","0deg","0deg","-9deg","-13deg","-16deg","-17deg","-15deg","0deg"])},
      ]}]}>
        <LandingGear nose k={k} step={step}/>
        <LandingGear k={k} step={step}/>
        <Airliner/>
      </Animated.View>
    </Animated.View> : <>
      <View style={[center(-47*k,19*k),{width:94*k,height:38*k,alignItems:"center",justifyContent:"center"}]}>
        <Text numberOfLines={1} style={{fontFamily:"BlackHan",color:white,fontSize:(sign.length<4?24:sign.length<5?21:sign.length<7?14:11)*k,lineHeight:25*k,paddingTop:3*k}}>{sign}</Text>
        {!!english&&<Text style={{fontFamily:"NunitoExtraBold",fontSize:11*k,lineHeight:12*k,color:white}}>{english}</Text>}
      </View>
      <Animated.View style={[center(-64*k,0),{width:128*k,height:96*k,opacity:vehicleOpacity,transform:[
        {translateY:step(driveTimes,drive.map(f=>f.top*k))},
        {scale:step(driveTimes,driveScale)},
      ]}]}>
        {vehicle === "cn7" ? <>
          <Cn7Car/>
          <Cn7BrakeLights opacity={step([0,.18,.22,BRAKE_RELEASE-.05,BRAKE_RELEASE,1],[0,0,1,1,0,0])}/>
        </> : <>
          <Car/>
          <BrakeLights opacity={step([0,.18,.22,BRAKE_RELEASE-.05,BRAKE_RELEASE,1],[0,0,1,1,0,0])}/>
        </>}
      </Animated.View>
    </>}
  </View>;
}
