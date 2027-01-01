import React, { useEffect, useState } from "react";
import { Animated, Easing, Platform, Text, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { TravelPassContext, roman } from "./Departure";
import { reducedMotion } from "./motion";

const ink = "#382D28", paper = "#FFFEFA", gold = "#FFCA37", coral = "#E95A47", navy = "#1C3554";
const outline = { stroke: ink, strokeWidth: 1.5, strokeLinejoin: "round", strokeLinecap: "round" };
const range = n => Array.from({ length: n }, (_, i) => i);
const center = (x, y) => ({ position: "absolute", left: "50%", marginLeft: x, top: y });

function TerminalBackdrop() {
  return <>
    <Defs>
      <LinearGradient id="busSky" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#63BDFB" />
        <Stop offset="1" stopColor="#E0F7FF" />
      </LinearGradient>
      <LinearGradient id="terminalGlass" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#467CA3" />
        <Stop offset="1" stopColor="#7BB4D4" />
      </LinearGradient>
    </Defs>
    {/* 하늘과 구름 */}
    <Rect x={-340} width={1000} height={180} fill="url(#busSky)" />
    <Path fill={paper} d="M-90 40Q-80 28-64 31Q-56 17-40 23C-29 8-4 12-1 28Q12 24 19 35Q31 34 34 40Z M228 30Q234 21 245 23Q253 12 267 19Q279 16 286 28Q298 26 303 35H224Z" />
    <Circle cx={65} cy={29} r={15} fill="#FFDA67" />
    <Path fill={paper} d="M34 41Q39 32 48 34Q58 22 68 35Q77 34 82 41Z" />
    <Path d="M177 20q5 -1 8 4q3 -5 8 -4M200 12q4 0 6 3q2 -3 6 -3" stroke={navy} strokeWidth={1.6} fill="none" />
    {/* 먼 도시 실루엣과 녹지 */}
    <Path d="M-340 112V82H-290V94H-245V74H-196V98H-148V86H-102V104H-50V76H8V92H56V80H108V96H220V74H265V88H308V68H352V94H410V78H468V96H532V82H660V112Z" fill="#9BC3D4" />
    <Path d="M-340 118Q-220 96-110 112Q-15 95 75 110Q195 94 285 109Q415 92 660 112V132H-340Z" fill="#7AB362" />

    {/* 고속버스터미널 본관 & 승차홈 캐노피 */}
    <G {...outline}>
      {/* 터미널 본관 외벽 */}
      <Rect x={-340} y={54} width={630} height={68} fill="#F5ECD8" />
      <Rect x={-340} y={64} width={610} height={38} fill="url(#terminalGlass)" />
      {/* 유리창 기둥과 빛 반사 */}
      {range(18).map(i => <Path key={i} d={`M${-300 + i * 32} 64V102`} stroke="#D5ECF7" strokeWidth={1.1} />)}
      <Path d="M-24 66H-8L-26 100H-42ZM116 66H134L114 100H96ZM216 66H228L212 100H200Z" fill="#CBEAF9" opacity={0.45} stroke="none" />
      {/* 캐노피 지붕과 지지 기둥 */}
      <Path d="M-340 44H300L314 58H-340Z" fill="#FFFAF0" />
      <Path d="M-340 53H306" stroke={coral} strokeWidth={4} />
      {[34, 152, 268].map(x => <G key={x}>
        <Rect x={x - 5} y={58} width={10} height={65} fill="#E4D6BE" />
        <Rect x={x - 7} y={115} width={14} height={8} rx={1.5} fill="#B3A390" />
      </G>)}
      <Circle cx={268} cy={79} r={14} fill={paper} strokeWidth={2.5} />
      <Path d="M268 70V79L275 82" fill="none" strokeWidth={2} />
      <Circle cx={268} cy={79} r={2} fill={coral} stroke="none" />
      {/* 승차홈 전광판 프레임 (목적지 표지판) */}
      <G transform="translate(0 -7)">
      <Path d="M98 65V66M222 65V66" strokeWidth={2.2} />
      <Rect x={86} y={64} width={148} height={34} rx={5} fill={navy} />
      <Rect x={89} y={67} width={142} height={28} rx={3} fill="none" stroke="#6FA3D6" strokeWidth={1.1} />
      </G>
      {/* 승차홈 번호표 (1번 홈) */}
      <Rect x={24} y={70} width={22} height={22} rx={4} fill={gold} />
      <Path d="M33 76L36 74V87M32 87H40" stroke={ink} strokeWidth={2.2} fill="none" />
    </G>

    {/* 승차홈 보도 및 노란 안전선 */}
    <G {...outline}>
      <Path d="M-340 120H328L318 128H-340Z" fill="#EFE4CC" />
      <Path d="M-340 128H318V134H-340Z" fill="#C9BCAA" />
      <Path d="M-340 124H314" stroke={gold} strokeWidth={2.6} strokeDasharray="10 6" />
    </G>

    {/* 터미널 아스팔트 출발 차로 */}
    <Rect x={-340} y={134} width={1000} height={46} fill="#7E7989" />
    <Path d="M-340 135H660" stroke="#5A5563" strokeWidth={2} />
    <Path d="M-340 156H660" stroke={paper} strokeWidth={2.2} strokeDasharray="24 16" />
    <Path d="M-340 174H660" stroke={paper} strokeWidth={2.6} />
    {/* 출발 방향 노면 화살표 */}
    {[240, 340, 440].map(x => (
      <Path key={x} d={`M${x} 165H${x + 26}M${x + 19} 161L${x + 26} 165L${x + 19} 169`} fill="none" stroke={paper} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
    ))}
  </>;
}

function ExpressBus() {
  return <Svg width="100%" height="100%" viewBox="0 0 216 92" style={{ position: "absolute" }}>
    <Defs>
      <LinearGradient id="busBody" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#FFFFFF" />
        <Stop offset=".65" stopColor="#F8F3E8" />
        <Stop offset="1" stopColor="#E4DAC6" />
      </LinearGradient>
      <LinearGradient id="busGlass" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#26425C" />
        <Stop offset="1" stopColor="#4A7495" />
      </LinearGradient>
    </Defs>
    {/* 차체 그림자 */}
    <Ellipse cx={108} cy={83} rx={98} ry={6.5} fill={ink} opacity={0.34} />
    {/* 헤드라이트 불빛 */}
    <Path d="M206 60L216 55V72L206 68Z" fill="#FFF2A8" opacity={0.65} />
    <G {...outline} strokeWidth={1.9}>
      {/* 지붕 에어컨 유닛 */}
      <Path d="M58 14H142Q148 14 150 20H50Q52 14 58 14Z" fill="#E8DFCE" />
      <Path d="M74 17H126" stroke="#B6A892" strokeWidth={1.6} />
      {/* 고속버스 차체 (유니버스·그랜버드 스타일 우등고속) */}
      <Path d="M12 20H184Q198 20 204 34L209 57Q210 68 204 72H14Q8 72 8 64V26Q8 20 12 20Z" fill="url(#busBody)" />
      {/* 지붕 상단 액센트 */}
      <Path d="M12 20H184Q191 20 195 25H10Q10 20 12 20Z" fill={coral} />
      {/* 파노라마 측면 창문 + 전면 유리 */}
      <Path d="M14 27H174V51H14Z" fill="url(#busGlass)" />
      <Path d="M178 27H196Q201 28 205 42L207 52H178Z" fill="url(#busGlass)" />
      {range(10).map(i => <Path key={i} d={`M${18 + i * 14} 50l-2 -10q0 -3 3 -3h3q2 0 3 4l2 9Z`} fill="#21364D" stroke="none" />)}
      {/* 유리창 기둥 및 대각선 반사 */}
      {[42, 70, 98, 126, 154].map(x => <Path key={x} d={`M${x} 27V51`} stroke={ink} strokeWidth={1.6} />)}
      <Path d="M24 28H34L22 50H15ZM80 28H92L80 50H68ZM136 28H146L134 50H124ZM184 28H193L184 50H179Z" fill="#B5E3F9" opacity={0.38} stroke="none" />
      {/* 전면 행선지 LED */}
      <Rect x={180} y={29} width={17} height={6} rx={1.5} fill="#14212E" strokeWidth={1} />
      <Path d="M183 32H194" stroke={gold} strokeWidth={2} />
      {/* 뒤에서 앞으로 흐르는 도색과 수하물 칸 */}
      <Path d="M9 53H55C83 53 99 68 137 68H161V71H9Z" fill={coral} stroke="none" />
      <Path d="M9 60H52C74 60 84 67 105 71H9Z" fill={navy} stroke="none" />
      <Path d="M9 57H51C81 57 93 72 136 70" fill="none" stroke={gold} strokeWidth={2.6} />
      <Path d="M70 54V71M98 54V71M126 54V71M82 57h5M110 57h5" stroke="#62574C" strokeWidth={1} opacity={.65} />
      <Path d="M178 53H190L207 49V57L178 65Z" fill={coral} stroke="none" />
      <Rect x={162} y={27} width={15} height={43} rx={2} fill={navy} strokeWidth={1.5} />
      <Path d="M165 30H174V58L165 62Z" fill="#639BC0" stroke="none" />
      <Path d="M166 67h7" stroke={gold} strokeWidth={1.5} />
      {/* 사이드 미러 */}
      <Path d="M201 34L212 31V41L207 41" fill="none" strokeWidth={1.8} />
      <Rect x={209} y={32} width={4} height={9} rx={1.5} fill="#2B313B" />
      {/* 헤드라이트와 후미등 */}
      <Rect x={201} y={60} width={7} height={6} rx={2} fill="#FFF3B8" strokeWidth={1.4} />
      <Rect x={8} y={58} width={5} height={9} rx={1.5} fill="#E63930" strokeWidth={1.4} />
      {/* 바퀴 2개 */}
      {[46, 145].map(cx => <G key={cx}>
        <Circle cx={cx} cy={73} r={12} fill="#2C2B30" />
        <Circle cx={cx} cy={73} r={7.5} fill="#D5DCE4" />
        <Circle cx={cx} cy={73} r={2.2} fill="#5C6470" />
      </G>)}
    </G>
  </Svg>;
}

const DEPART_MS = 2350;

export default function BusScene({ sign, height }) {
  const { onPassed, stamp, vehicleOpacity = 1 } = React.useContext(TravelPassContext) || {};
  const [width, setWidth] = useState(0);
  const [progress] = useState(() => new Animated.Value(reducedMotion() ? 1 : 0));
  const ready = width > 0;
  useEffect(() => {
    if (!ready) return;
    if (reducedMotion()) { progress.setValue(1); return; }
    const motion = Animated.timing(progress, {
      toValue: 1, duration: DEPART_MS, easing: Easing.linear,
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

  // 승차홈에서 잠시 정차한 뒤 부드럽게 가속해 오른쪽으로 출발하고, 표가 찍힌 뒤 승차홈 중앙에 온전히 대기한다.
  const startX = Math.max(-width / 2 + 114 * k, -44 * k);
  const exitX = width / 2 + 124 * k;
  const distance = (stamp ? exitX : 0) - startX;
  const busX = step(
    [0, 0.14, 0.34, 0.58, 0.82, 1, 2],
    [startX, startX, startX + distance * .06, startX + distance * .28, startX + distance * .65, startX + distance, 0],
  );
  const bounce = step([0, 0.12, 0.25, 0.45, 0.7, 1, 2], [0, 1.4 * k, 0, -1 * k, 0.8 * k, 0, 0]);
  const english = Object.hasOwn(roman, sign) ? roman[sign] : "";

  return <View aria-hidden pointerEvents="none" onLayout={e => setWidth(e.nativeEvent.layout.width)}
    style={{ height, backgroundColor: "#8ED2FA", overflow: "hidden", borderTopLeftRadius: 9, borderTopRightRadius: 9 }}>
    <Svg width="100%" height={height} viewBox="0 0 320 180" preserveAspectRatio="xMidYMid meet" style={{ position: "absolute" }}>
      <TerminalBackdrop />
    </Svg>
    {/* 승차홈 전광판 텍스트 */}
    <View style={[center(-68 * k, 60 * k), { width: 136 * k, height: 28 * k, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 * k }]}>
      <View style={{ backgroundColor: coral, borderRadius: 3 * k, paddingHorizontal: 4 * k, paddingVertical: 1 * k }}>
        <Text style={{ color: paper, fontSize: 7.5 * k, fontWeight: "900" }}>고속</Text>
      </View>
      <Text numberOfLines={1} style={{ fontFamily: "BlackHan", color: "#FFE082", fontSize: (sign.length < 4 ? 17 : sign.length < 6 ? 12.5 : 10) * k, lineHeight: 18 * k, paddingTop: 1 * k }}>
        {sign}
      </Text>
      {!!english && sign.length < 5 && (
        <Text numberOfLines={1} style={{ fontFamily: "NunitoExtraBold", fontSize: 10 * k, color: "#9CD4FF" }}>{english}</Text>
      )}
    </View>
    {ready && (
      <Animated.View style={[center(-108 * k, 80 * k), {
        width: 216 * k,
        height: 92 * k,
        opacity: vehicleOpacity,
        transform: [{ translateX: busX }, { translateY: bounce }],
      }]}>
        <ExpressBus />
      </Animated.View>
    )}
  </View>;
}
