import React, { useEffect, useState } from "react";
import { Animated, Easing, Platform, Text, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { TravelPassContext, roman } from "./Departure";
import { reducedMotion } from "./motion";

const ink = "#382D28", paper = "#FFFEFA", gold = "#FFCA37", railBlue = "#1A5699", mint = "#68D3B4";
const outline = { stroke: ink, strokeWidth: 1.45, strokeLinejoin: "round", strokeLinecap: "round" };
const range = n => Array.from({ length: n }, (_, i) => i);
const center = (x, y) => ({ position: "absolute", left: "50%", marginLeft: x, top: y });

function StationBackdrop() {
  return <>
    <Defs>
      <LinearGradient id="trainSky" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#58B6F7" />
        <Stop offset="1" stopColor="#DCF6FF" />
      </LinearGradient>
    </Defs>
    {/* 하늘과 구름 */}
    <Rect x={-340} width={1000} height={180} fill="url(#trainSky)" />
    <Path fill={paper} d="M-40 34Q-30 22-14 25Q-6 12 10 17C20 3 44 7 47 22Q58 19 65 29Q78 29 81 34Z M232 28Q238 19 249 22Q257 12 271 18Q284 15 292 27Q304 26 309 34H228Z" />
    {/* 완만한 산과 숲 */}
    <Path d="M-340 86L-180 56L-40 82Q20 62 78 78Q145 50 218 76Q295 48 380 72L660 54V126H-340Z" fill="#6AA1B3" />
    <Path d="M-340 98Q-160 72 0 92Q110 74 220 94Q360 70 660 92V128H-340Z" fill="#4D9468" />

    {/* 전차선 기둥과 상부 가선 */}
    <G stroke="#55616E" strokeWidth={1.6}>
      {[-220, -60, 100, 260, 420].map(x => <G key={x}>
        <Path d={`M${x} 36V128`} strokeWidth={2.2} />
        <Path d={`M${x} 42H${x + 26}M${x} 52L${x + 20} 42`} fill="none" strokeWidth={1.4} />
      </G>)}
      <Path d="M-340 44H660" stroke="#45505C" strokeWidth={1.3} />
      <Path d="M-340 79H660" stroke="#45505C" strokeWidth={1.8} />
    </G>

    {/* 한국 기차역 승강장 지붕과 기둥 */}
    <G {...outline}>
      <Path d="M-340 16H360L346 30H-340Z" fill="#F8F1E1" />
      <Path d="M-340 26H348" stroke={railBlue} strokeWidth={3.5} />
      {[-120, 46, 274].map(x => <Rect key={x} x={x - 4} y={30} width={8} height={90} fill="#DED5C6" />)}
      {/* KORAIL 스타일 매달린 역명판 */}
      <Path d="M116 30V40M204 30V40" strokeWidth={2} />
      <Rect x={92} y={38} width={136} height={36} rx={18} fill={railBlue} />
      <Rect x={96} y={42} width={128} height={28} rx={14} fill={paper} stroke="none" />
      <Circle cx={108} cy={56} r={3.5} fill={railBlue} stroke="none" />
      <Circle cx={212} cy={56} r={3.5} fill={railBlue} stroke="none" />
    </G>

    {/* 승강장 바닥과 노란 점자블록 */}
    <G {...outline}>
      <Rect x={-340} y={114} width={1000} height={14} fill="#E9E0CE" />
      <Path d="M-340 120H660" stroke={gold} strokeWidth={3.2} strokeDasharray="10 4" />
      <Rect x={-340} y={128} width={1000} height={12} fill="#B8AF9F" />
    </G>

    {/* 자갈 노반, 침목, 강철 레일 */}
    <Rect x={-340} y={140} width={1000} height={40} fill="#968D84" />
    <Path d="M-340 144H660" stroke="#756C63" strokeWidth={2} />
    {/* 침목 */}
    {range(44).map(i => (
      <Path key={i} d={`M${-320 + i * 22} 148L${-326 + i * 22} 169`} stroke="#5C4E44" strokeWidth={4.5} strokeLinecap="round" />
    ))}
    {/* 철길 레일 2줄 */}
    <Path d="M-340 151H660" stroke="#4D545E" strokeWidth={3.6} />
    <Path d="M-340 150H660" stroke="#E2E8F0" strokeWidth={1.3} />
    <Path d="M-340 160H660" stroke="#4D545E" strokeWidth={4.2} />
    <Path d="M-340 158.5H660" stroke="#EDF2F7" strokeWidth={1.5} />
  </>;
}

function KtxTrain() {
  return <Svg width="100%" height="100%" viewBox="0 0 360 98" style={{ position: "absolute" }}>
    <Defs>
      <LinearGradient id="ktxBody" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#FFFFFF" />
        <Stop offset=".68" stopColor="#F1F5FA" />
        <Stop offset="1" stopColor="#CFD8E5" />
      </LinearGradient>
      <LinearGradient id="ktxNose" x1="0%" y1="0%" x2="100%" y2="0%">
        <Stop offset="0" stopColor="#1D56A6" />
        <Stop offset="1" stopColor="#2E74CE" />
      </LinearGradient>
    </Defs>
    {/* 열차 그림자 */}
    <Ellipse cx={175} cy={90} rx={165} ry={6} fill={ink} opacity={0.34} />
    {/* 전조등 빛 */}
    <Path d="M342 66L360 58V78L342 74Z" fill="#FFF4B8" opacity={0.7} />

    <G {...outline} strokeWidth={1.75}>
      {/* 팬터그래프 (전차선 접촉) */}
      <Path d="M167 28L194 19L178 11M166 11H191M163 28H195" fill="none" stroke="#49535E" strokeWidth={2} />

      {/* 뒷 객차 */}
      <Rect x={6} y={28} width={140} height={54} rx={5} fill="url(#ktxBody)" />
      {/* 연결부 */}
      <Rect x={144} y={32} width={12} height={48} fill="#3F4752" />

      {/* 객차와 출입문 */}
      <Path d="M7 31H145" stroke={railBlue} strokeWidth={5} />
      <Rect x={7} y={40} width={116} height={18} fill="#20344B" />
      {[12, 35, 58, 81, 104].map(x => <G key={x}>
        <Rect x={x} y={43} width={17} height={12} rx={3} fill="#77B7D9" stroke="none" />
        <Path d={`M${x+7} 44h6l-5 10h-6Z`} fill="#C9EEFF" opacity={.6} stroke="none" />
      </G>)}
      <Path d="M7 63H145" stroke={railBlue} strokeWidth={6} />
      <Path d="M7 68H145" stroke={mint} strokeWidth={2} />
      <Rect x={126} y={36} width={15} height={42} rx={3} fill="#E1EBF4" stroke="#637486" strokeWidth={1.2} />
      <Rect x={129} y={41} width={9} height={15} rx={2} fill="#365875" stroke="none" />

      {/* 낮게 뻗는 선두부와 독립된 운전실 */}
      <Path d="M156 28H252C281 28 290 44 313 52C337 60 352 65 350 72Q348 82 321 82H156Z" fill="url(#ktxBody)" />
      <Path d="M157 29H252C281 29 290 45 313 53L290 49Q267 34 240 34H157Z" fill={railBlue} stroke="none" />
      <Path d="M261 36Q279 36 300 49L316 55L280 53Q269 51 261 36Z" fill="#162D47" />
      <Path d="M273 40Q284 42 298 50L284 49Z" fill="#90D4F4" stroke="none" />
      <Path d="M157 60H211C241 60 256 73 289 70L347 66Q354 76 333 80H157Z" fill="url(#ktxNose)" stroke="none" />
      <Path d="M157 68H219Q243 68 261 78Q234 71 213 71H157Z" fill={mint} stroke="none" />
      <Path d="M157 80H325Q338 80 345 76" stroke="#27384D" strokeWidth={4} />
      <Path d="M316 60L339 65L327 68L321 67Z" fill="#FFF5AC" strokeWidth={1.4} />
      <Rect x={164} y={37} width={14} height={40} rx={3} fill="#EAF1F6" stroke="#637486" strokeWidth={1.2} />
      <Rect x={167} y={41} width={8} height={13} rx={2} fill="#365875" stroke="none" />
      {range(7).map(i => <Path key={i} d={`M${188+i*4} 40l-2 12`} stroke="#61778A" strokeWidth={2} />)}
      <Path d="M222 52L250 41L239 52L260 48L233 61L243 49Z" fill={railBlue} stroke="none" />

      {/* 대차(바퀴) */}
      {[34, 112, 186, 286].map(x => <G key={x}>
        <Rect x={x - 14} y={78} width={28} height={8} rx={3} fill="#363B44" />
        <Circle cx={x - 7} cy={85} r={5.5} fill="#252830" />
        <Circle cx={x + 7} cy={85} r={5.5} fill="#252830" />
        <Circle cx={x - 7} cy={85} r={2.2} fill="#B8C4D4" />
        <Circle cx={x + 7} cy={85} r={2.2} fill="#B8C4D4" />
      </G>)}
    </G>
  </Svg>;
}

const RAIL_MS = 2300;

export default function TrainScene({ sign, height }) {
  const { onPassed, stamp, vehicleOpacity = 1 } = React.useContext(TravelPassContext) || {};
  const [width, setWidth] = useState(0);
  const [progress] = useState(() => new Animated.Value(reducedMotion() ? 1 : 0));
  const ready = width > 0;
  useEffect(() => {
    if (!ready) return;
    if (reducedMotion()) { progress.setValue(1); return; }
    const motion = Animated.timing(progress, {
      toValue: 1, duration: RAIL_MS, easing: Easing.linear,
      useNativeDriver: Platform.OS !== "web", isInteraction: false,
    });
    motion.start(({ finished }) => { if (finished) onPassed?.(); });
    return () => motion.stop();
  }, [progress, ready, onPassed]);

  const k = height / 180;
  const phase = stamp ? Animated.add(progress, stamp.interpolate({
    inputRange: [0.2, 0.3], outputRange: [0, 1], extrapolate: "clamp",
  })) : progress;
  const step = (inputRange, outputRange) => phase.interpolate({ inputRange, outputRange, extrapolate: "clamp" });

  // 승강장에서 출발해 점점 빨라지며 오른쪽으로 달리고, 승차권이 찍힌 뒤 KTX 선두차가 역명판 아래 온전히 보이게 정차한다.
  const restX = Math.min(0, width / 2 - 196 * k);
  const startX = restX - 74 * k;
  const exitX = width / 2 + 195 * k;
  const distance = (stamp ? exitX : restX) - startX;
  const trainX = step(
    [0, 0.16, 0.36, 0.62, 0.84, 1, 2],
    [startX, startX + distance * .025, startX + distance * .12, startX + distance * .37, startX + distance * .7, startX + distance, restX],
  );
  const english = Object.hasOwn(roman, sign) ? roman[sign] : "";

  return <View aria-hidden pointerEvents="none" onLayout={e => setWidth(e.nativeEvent.layout.width)}
    style={{ height, backgroundColor: "#8ED2FA", overflow: "hidden", borderTopLeftRadius: 9, borderTopRightRadius: 9 }}>
    <Svg width="100%" height={height} viewBox="0 0 320 180" preserveAspectRatio="xMidYMid meet" style={{ position: "absolute" }}>
      <StationBackdrop />
    </Svg>
    {/* 역명판 지명 */}
    <View style={[center(-54 * k, 41 * k), { width: 108 * k, height: 30 * k, alignItems: "center", justifyContent: "center" }]}>
      <Text numberOfLines={1} style={{ fontFamily: "BlackHan", color: "#14345C", fontSize: (sign.length < 4 ? 16 : sign.length < 6 ? 12 : 9.5) * k, lineHeight: 16 * k, paddingTop: 1 * k }}>
        {sign}
      </Text>
      {!!english && (
        <Text numberOfLines={1} style={{ fontFamily: "NunitoExtraBold", fontSize: 9 * k, lineHeight: 9 * k, color: railBlue }}>{english}</Text>
      )}
    </View>
    {ready && (
      <Animated.View style={[center(-180 * k, 68 * k), {
        width: 360 * k,
        height: 98 * k,
        opacity: vehicleOpacity,
        transform: [{ translateX: trainX }],
      }]}>
        <KtxTrain />
      </Animated.View>
    )}
  </View>;
}
