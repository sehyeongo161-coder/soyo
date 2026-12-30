import React, { useEffect, useState } from "react";
import { Animated, Easing, Platform, Text, useWindowDimensions, View } from "react-native";
import Svg, { G, Circle, Ellipse, Path, Rect } from "react-native-svg";
import { AppIcon, TossPressable, theme as c, cardShadow } from "./ui";
import { Departure } from "./Departure";
import { reducedMotion } from "./motion";

const { isOverseasTrip, roadScene } = require("./model");

const ink = "#392F26", cream = "#FFF9E7", yellow = "#FFDA70", red = "#FA7767";
const stroke = { stroke: ink, strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" };
const row = { flexDirection: "row", alignItems: "center" };
const center = { alignItems: "center", justifyContent: "center" };
export const display = { fontFamily: "BlackHan", color: ink, letterSpacing: -0.7 };
const print = { fontFamily: "NunitoExtraBold", letterSpacing: .4, color: ink };

function Jet() {
  return <G {...stroke}>
    <Path d="M38 23L17 3L30 2L63 22" fill="#A9CBEB"/>
    <Path d="M10 27L3 10L12 10L25 22L78 22Q91 22 96 31Q96 37 83 37H20Q9 36 10 27Z" fill="#FFFEF5"/>
    <Path d="M12 31H95Q95 37 81 37H22Q14 37 12 31Z" fill="#A9CBEB" strokeWidth={1.3}/>
    <Path d="M49 32L26 54H40L69 32Z" fill="#C7DEEF"/>
    <Path d="M26 29L11 39H2L12 29" fill="#C7DEEF"/>
    <Path d="M31 46L42 46L39 53H25Z M5 15H15L12 10H3Z" fill={red} strokeWidth={1}/>
    <Path d="M81 23L78 28H92" fill="#64C1D8"/>
    {[34,41,48,55,62,69].map(x=><Path key={x} d={`M${x} 26v2`} />)}
  </G>;
}
export function Plane({size=48}) {
  return <Svg width={size} height={size*.78} viewBox="0 0 104 80"><G transform="translate(0 26) rotate(-15)"><Jet/></G></Svg>;
}
function Globe({gold=false}) {
  return <G {...stroke} strokeWidth={1.65}>
    <Circle r={31} fill={gold?yellow:"#75D4E6"}/>
    <Ellipse rx={14} ry={31} fill="none"/>
    <Path d="M0 -30V30M-30 0H30M-27 -15Q0 -10 27 -15M-27 15Q0 10 27 15" fill="none"/>
    {gold&&<Path fill={ink} d="M-28 -12L-17 -22L-11 -19L-9 -24L-1 -27L-2 -19L-9 -14L-14 -7L-17 -8L-15 -2L-9 2L-6 0L2 5L1 10L-6 18L-8 26L-12 15L-16 9L-15 4L-24 0ZM7 -20L20 -20L28 -8L21 -6L15 -12L9 -9L3 -12ZM7 -6L15 -7L22 2L14 18L8 14L7 6L3 4L2 -2Z" strokeWidth={1}/>}
  </G>;
}
export function Passport({width=86}) {
  return <View style={{ ...center,width,height:width*1.36,borderRadius:8,backgroundColor:cream,borderColor:ink,borderWidth:2,gap:width*.067 }}>
    <Text style={{...print,fontSize:width*.14,letterSpacing:width*.004}}>PASSPORT</Text>
    <Svg width={width*.67} height={width*.67} viewBox="-33 -33 66 66"><Globe gold/></Svg>
    <Text style={{color:ink,fontWeight:"900",fontSize:width*.115}}>여   권</Text>
  </View>;
}
export function Barcode({width=32}) {
  return <Svg width={width} height={72} viewBox="0 0 32 72" preserveAspectRatio="none">
    {[0,5,9,15,19,22,29,32,37,42,49,54,58,61,68].map((y,i)=><Rect key={y} x={0} y={y} width={32} height={[3,1.5,4,2,1,5][i%6]} fill={ink}/>)}
  </Svg>;
}
function Airport() {
  return <G {...stroke} strokeWidth={1.6}>
    <Path d="M0 145H390V188H0Z" fill="#CBBB9E"/>
    <Path d="M0 165H390" stroke="#FFF9E7" strokeWidth={3} strokeDasharray="15 8"/>
    <Path d="M0 95H48V150H0M340 102H390V150H340Z" fill="#8BD9EE"/>
    <Path d="M0 104H49V112H0M340 114H390V121H340M0 132H48V137H0M340 133H390V139H340" fill={cream}/>
    <Path d="M9 95V104M26 95V104M10 112V132M30 112V132M368 121V133M384 121V133M381 102V114" />
    <Path d="M0 89H53V95H0M345 96H390V102H345M355 96L361 79H387L390 96" fill="#FFFDF8"/>
    <Path d="M15 89V69H26V89M10 69L5 53H36L31 69Z" fill="#8CD7EC"/>
    <Path d="M5 53L11 47H30L36 53ZM15 76H26V89H15Z" fill={cream}/>
    <Path d="M20 47V33M11 61H33M16 53V69M24 53V69"/>
    <Circle cx={20} cy={32} r={3} fill={red}/>
  </G>;
}
export function Suitcase({width=390,title="우리의 여행일지",subtitle="SOYO TRAVEL DIARY",brand}) {
  const w=Math.min(width,540), k=w/390;
  return <View style={{width:w,height:184*k,alignSelf:"center"}} accessible accessibilityLabel={brand ? `${brand} - ${title}` : title}>
    <Svg width="100%" height="100%" viewBox="0 0 390 184">
      <Path d="M0 32Q2 19 15 20C21 2 47 6 48 21Q62 18 66 32ZM254 21Q254 13 265 13Q274 -2 286 12Q299 10 300 21ZM327 51Q336 32 355 39Q373 20 390 42V51Z" fill="#FFFDF5"/>
      <Airport/>
      <G {...stroke}>
        <Path d="M134 47V30Q134 16 148 16H242Q256 16 256 30V47H249V31Q249 23 241 23H149Q141 23 141 31V47Z" fill={cream}/>
        <Rect x={153} y={13} width={84} height={12} rx={4} fill={ink}/>
        <Rect x={38} y={47} width={315} height={128} rx={13} fill={ink}/>
        <Rect x={36} y={42} width={318} height={129} rx={13} fill={cream} strokeWidth={2.5}/>
        {[60,312].map(x=><G key={x}>
          <Rect x={x} y={40} width={18} height={134} rx={3} fill="#DCC6A5"/>
          {[57,142].map(y=><Rect key={y} x={x-4} y={y} width={26} height={10} rx={3} fill="#AA9273"/>)}
          <Path d={`M${x+9} 72v65`} stroke="#B1997D" strokeDasharray="3 5" strokeWidth={1.3}/>
        </G>)}
        <G transform="translate(349 41) rotate(22) scale(.83)"><Globe/>
          <Path d="M9 -24C-13 -48 19 -59 20 -41Q21 -35 9 -24Z" fill={red}/><Circle cx={10} cy={-41} r={4} fill={cream}/>
        </G>
        <G transform="translate(258 37) rotate(-41)">
          <Path d="M0 10L10 0H22L32 10V54H0Z" fill={yellow} strokeWidth={1.6}/>
          <Circle cx={16} cy={10} r={3.6} fill={cream}/><Path d="M16 9L19 -12M9 23V45M16 23V37" strokeWidth={1.5}/>
        </G>
        <G transform="translate(54 20) rotate(-10) scale(.67)"><Jet/></G>
        <Rect x={110} y={126} width={170} height={22} rx={4} fill="white" strokeWidth={1.5}/>
        <Path d="M115 132H126M115 137H126M115 142H126M264 132H275M264 137H275M264 142H275" strokeWidth={1.1}/>
        <Path d="M97 107l2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM295 100l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill={yellow} strokeWidth={1.2}/>
      </G>
    </Svg>
    <View style={{position:"absolute",top:53*k,width:"100%",...center}}>
      {brand ? <Text style={{color:ink,fontSize:16*k,lineHeight:19*k,fontWeight:"700"}}>{brand}</Text>
        : <Text style={{...print,fontSize:12*k,letterSpacing:1.2*k}}>SOYO</Text>}
      <Text numberOfLines={1} style={{...display,fontSize:32*k,lineHeight:43*k,marginTop:7*k,letterSpacing:-1.3*k}}>{title}</Text>
    </View>
    <View style={{position:"absolute",top:126*k,height:22*k,width:"100%",...center}}>
      <Text style={{...print,fontSize:10.5*k,letterSpacing:.35*k}}>{subtitle}</Text>
    </View>
  </View>;
}

// 작은 투어링 카. 접힌 지도와 도로 장면이 함께 쓴다.
function Car({ transform }) {
  return <G {...stroke} strokeWidth={2.5} transform={transform}>
    <Path d="M27 78V73H63V78M40 62V58H51V62" fill="none"/>
    <Rect x={30} y={62} rx={3} width={30} height={12} fill={yellow}/>
    <Path d="M37 63V73M53 63V73" strokeWidth={1.7}/>
    <Path d="M9 111V92Q9 78 21 78H58Q65 78 70 86L79 98Q94 99 94 108V115H6V111Z" fill="#55B7A1"/>
    <Path d="M16 96V88Q16 84 21 84H33V96ZM39 84H54V96H39ZM60 84Q64 84 73 96H60Z" fill="#D9F4FA" strokeWidth={1.8}/>
    <Path d="M9 101H91M42 105H48" strokeWidth={1.7}/>
    <Rect x={5} y={104} width={8} height={6} rx={2} fill={red} strokeWidth={1.6}/>
    <Circle cx={91} cy={106} r={4} fill={yellow} strokeWidth={1.6}/>
    <Rect x={4} y={112} width={93} height={6} rx={3} fill={cream}/>
    {[24,74].map(x=><G key={x}>
      <Circle cx={x} cy={116} r={10} fill={ink}/>
      <Circle cx={x} cy={116} r={5} fill={cream} strokeWidth={1}/>
    </G>)}
  </G>;
}

// Folded map, with a little touring car straddling the bottom fold.
function RoadMap({ width }) {
  return <Svg width={width} height={width * 1.32} viewBox="0 0 100 132" aria-hidden>
    <G {...stroke} strokeWidth={2.3}>
      <Path d="M5 14L34 5L63 14L93 5V94L63 104L34 95L5 104Z" fill={cream}/>
      <Path d="M34 5L63 14V104L34 95Z" fill="#F8E6B9"/>
      <Path d="M6 49L19 36L28 43L45 24L59 45L75 34L92 51V66L63 74L34 62L6 70Z" fill={c.mint} strokeWidth={1.7}/>
      <Path d="M35 35L45 24L53 36L47 34L44 38L40 34Z" fill={cream} strokeWidth={1.4}/>
      <Circle cx={19} cy={24} r={6} fill={yellow} strokeWidth={1.7}/>
      <Path d="M34 7V93M63 15V101" strokeDasharray="3 4" strokeWidth={1.1} opacity={0.45}/>
      <Path d="M14 77C17 46 56 73 49 54S77 62 77 33" strokeDasharray="4 5" fill="none"/>
      <Path d="M77 40C73 35 64 26 64 18A13 13 0 1 1 90 18Q90 26 77 40Z" fill={red}/>
      <Circle cx={77} cy={18} r={5} fill={cream}/>
    </G>
    <Car transform="rotate(6 50 100)"/>
  </Svg>;
}

function RouteStub({ width }) {
  return <Svg width={width} height={72} viewBox="0 0 28 72" aria-hidden>
    <G {...stroke}>
      <Path d="M8 64C30 46 23 40 13 41C-3 44 5 30 15 21" fill="none" strokeDasharray="3 4"/>
      <Circle cx={8} cy={64} r={4} fill={c.mint}/>
      <Path d="M16 24Q7 14 7 10A9 9 0 0 1 25 10Q25 14 16 24Z" fill={red}/>
      <Circle cx={16} cy={10} r={3} fill={cream} strokeWidth={1.5}/>
    </G>
  </Svg>;
}

const green = "#195951", sky = "#D9F4FA", sea = "#8BD9EE";
const layer = { position: "absolute", left: 0, top: 0, right: 0, bottom: 0 };
const fromCenter = (x, top) => ({ position: "absolute", left: "50%", marginLeft: x, top });

// 카드 폭이 달라져도 찌그러지지 않도록 넓게 그려 두고 가운데만 보여 준다.
function Backdrop({ children }) {
  return <Svg width="100%" height="100%" viewBox="0 0 640 96" preserveAspectRatio="xMidYMax slice" style={layer}>
    <G {...stroke} strokeWidth={1.6}>{children}</G>
  </Svg>;
}
const cloud = <Path d="M196 27Q196 19 206 20Q211 9 223 17Q236 14 237 27Z M424 36Q425 29 433 30Q439 22 447 29Q456 28 457 36Z" fill={cream}/>;

// 지명 길이에 맞춰 글자를 줄인다. 웹은 adjustsFontSizeToFit을 지원하지 않는다.
function SignText({ text, k, style }) {
  const size = text.length <= 5 ? 16 : text.length <= 7 ? 13 : 11;
  return <View style={[style, center]}>
    <Text numberOfLines={1} adjustsFontSizeToFit style={{...display,color:cream,fontSize:size*k,lineHeight:22*k,letterSpacing:0,maxWidth:"100%",paddingHorizontal:3*k}}>{text}</Text>
  </View>;
}

const sceneSize = (ferry, small) => ferry ? (small ? 84 : 96) : small ? 148 : 178;
const sceneFrame = height => ({ height, overflow: "hidden", backgroundColor: sky, borderTopLeftRadius: 9, borderTopRightRadius: 9, borderBottomWidth: 1.7, borderColor: ink });

function FerryScene({ trip, small }) {
  const { sign } = roadScene(trip);
  const height = sceneSize(true, small), k = height / 96;
  const { width: screen } = useWindowDimensions();
  const web = Platform.OS === "web";
  const [progress] = useState(() => new Animated.Value(reducedMotion() ? 1 : 0));
  useEffect(() => {
    if (reducedMotion()) { progress.setValue(1); return; }
    const motion = Animated.timing(progress, { toValue: 1, duration: 2200, easing: Easing.linear, useNativeDriver: !web, isInteraction: false });
    motion.start();
    return () => motion.stop();
  }, [progress, web]);
  const step = (inputRange, outputRange, easing) => progress.interpolate({ inputRange, outputRange, easing, extrapolate: "clamp" });
  // 네이티브 드라이버는 %를 보간하지 못해 화면 폭만큼 왼쪽에서 출발한다.
  const enter = step([0, 1], [web ? "-100%" : -screen, web ? "0%" : 0], Easing.out(Easing.cubic));
  const frame = sceneFrame(height);

  return <View pointerEvents="none" aria-hidden style={frame}>
    <Backdrop>
      {cloud}
      <Path d="M0 64Q200 58 250 64Q300 38 356 64H640V96H0Z" fill={c.mint}/>
      <Path d="M0 64H640V96H0Z" fill={sea}/>
      <Path d="M150 72h14M246 70h12M330 75h16M430 71h14" fill="none" stroke={cream}/>
    </Backdrop>
    <Svg width={100*k} height={height} viewBox="0 0 100 96" style={{position:"absolute",left:0,top:0}}>
      <G {...stroke} strokeWidth={1.6}>
        <Path d="M39 38V68" strokeWidth={4}/>
        <Rect x={12} y={14} width={54} height={25} rx={4} fill={green}/>
        <Path d="M-4 66H78V100H-4Z" fill="#CBBB9E"/>
        <Path d="M-4 73H78M18 73V84M50 73V84M34 84V96M-4 84H78" fill="none" strokeWidth={1.1}/>
        <Path d="M64 66V58H72V66" fill={red}/>
      </G>
    </Svg>
    <SignText text={sign} k={k} style={{position:"absolute",left:12*k,width:54*k,top:14*k,height:25*k}}/>
    <Animated.View style={[layer, { transform: [{ translateX: enter }, { translateY: step([0, .2, .4, .6, .8, 1], [0, -2*k, 1.5*k, -1.5*k, k, 0]) }] }]}>
      <Svg width={136*k} height={70*k} viewBox="0 0 136 70" style={fromCenter(-56*k, 22*k)}>
        <G {...stroke}>
          <Path d="M31 12V2H43V12" fill={red}/>
          <Rect x={24} y={11} width={30} height={12} rx={3} fill={cream}/>
          <Rect x={13} y={22} width={52} height={23} rx={3} fill="#FFFEF5"/>
          {[20,34,48].map(x=><Rect key={x} x={x} y={28} width={9} height={8} rx={2} fill={sea} strokeWidth={1.4}/>)}
        </G>
        <Car transform="translate(70 -17) scale(.5)"/>
        <G {...stroke}>
          <Path d="M4 44H132Q127 60 113 66H23Q10 60 4 44Z" fill="#FFFEF5"/>
          <Path d="M9 54H127Q122 62 113 66H23Q14 62 9 54Z" fill={red}/>
        </G>
      </Svg>
    </Animated.View>
    <Backdrop>
      <Path d="M0 83Q10 78 20 83T40 83T60 83T80 83T100 83T120 83T140 83T160 83T180 83T200 83T220 83T240 83T260 83T280 83T300 83T320 83T340 83T360 83T380 83T400 83T420 83T440 83T460 83T480 83T500 83T520 83T540 83T560 83T580 83T600 83T620 83T640 83V100H0Z" fill="#55B7A1"/>
    </Backdrop>
  </View>;

}

// 통행권이 크게 쿵 떨어지고(0.25초) 잠깐 머문 뒤 작아지며 비켜난다. scale과 aside는 떨어진 크기와 최종 자리 기준이다.
const STAMP_MS = 2000, STAMP_SMALL = .47;
const STAMP = Array.from({ length: 101 }, (_, i) => {
  const ms = i * STAMP_MS / 100, part = (a, b) => Math.min(1, Math.max(0, (ms - a) / (b - a)));
  const fall = part(0, 240) ** 2, hit = part(240, 660), go = part(1400, 1900), aside = go * go * (3 - 2 * go);
  const wobble = hit > 0 && hit < 1 ? 1 - hit : 0;
  return { t: i / 100, aside, opacity: part(0, 80),
    scale: 1.9 - .9 * fall - .07 * Math.sin(hit * Math.PI * 2) * wobble - (1 - STAMP_SMALL) * aside,
    tilt: -14 + 20 * fall - 12 * aside, shake: 7 * Math.sin(hit * Math.PI * 3) * wobble };
});

// 표가 찍힌 뒤 여행 정보 옆으로 이동한다. 승선권은 기존 위치에 둔다.
function StampCard({ trip, from, small, style, children }) {
  const { kind, sign } = roadScene(trip);
  const ferry = kind === "ferry", flight = kind === "flight", sceneHeight = sceneSize(ferry, small);
  const [width, setWidth] = useState(0);
  const [progress] = useState(() => new Animated.Value(reducedMotion() ? 1 : 0));
  useEffect(() => {
    if (reducedMotion()) { progress.setValue(1); return; }
    // 차가 요금소에 다다르거나 배가 멈추거나 비행기가 이륙한 뒤 떨어진다.
    const motion = Animated.timing(progress, { toValue: 1, duration: STAMP_MS, delay: ferry ? 2100 : flight ? 2200 : 1800,
      easing: Easing.linear, useNativeDriver: Platform.OS !== "web", isInteraction: false });
    motion.start();
    return () => motion.stop();
  }, [progress, ferry, flight]);
  const times = STAMP.map(f => f.t);
  const at = pick => progress.interpolate({ inputRange: times, outputRange: STAMP.map(pick), extrapolate: "clamp" });
  const w = small ? 218 : 246, h = ferry ? 92 : 128, letters = from.length + sign.length;
  const size = letters <= 4 ? 36 : letters <= 5 ? 31 : letters <= 6 ? 27 : flight && letters > 7 ? 20 : 22;
  const place = (text, shrink) => <Text numberOfLines={1} style={{...display,fontSize:size,lineHeight:46,letterSpacing:0,flexShrink:shrink}}>{text}</Text>;
  const dx = width / 2 - w * STAMP_SMALL / 2 - (ferry ? -7 : 12);
  const dy = ferry ? sceneHeight * .36 : sceneHeight / 2 + 53;
  return <Animated.View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={[style, { transform: [{ translateY: at(f => f.shake) }] }]}>
    {children}
    {width > 0 && <Animated.View pointerEvents="none" aria-hidden style={{ position: "absolute", left: (width - w) / 2, top: (sceneHeight - h) / 2, width: w, height: h,
      backgroundColor: cream, borderWidth: 2.4, borderColor: ink, borderRadius: 8, ...(Platform.OS === "web" ? { boxShadow: "3px 5px 0 rgba(57,47,38,0.4)" } : null),
      opacity: at(f => f.opacity), transform: [{ translateX: at(f => f.aside * dx) }, { translateY: at(f => f.aside * dy) }, { rotate: at(f => f.tilt + "deg") }, { scale: at(f => f.scale) }] }}>
      <View style={{...row,justifyContent:!flight&&!ferry?"center":"space-between",height:ferry?27:34,paddingHorizontal:10,backgroundColor:flight ? yellow : c.mint,borderBottomWidth:2,borderColor:ink,borderTopLeftRadius:5,borderTopRightRadius:5}}>
        <Text numberOfLines={1} style={{fontSize:flight?19:ferry?16:24,lineHeight:ferry?21:30,fontWeight:"900",color:ink}}>{ferry ? "승선권" : flight ? "SOYO AIR" : "통행권"}</Text>
        {(flight||ferry)&&<Text numberOfLines={1} style={{...print,fontSize:small?11:13,letterSpacing:0}}>{flight ? "BOARDING PASS" : "SOYO"}</Text>}
      </View>
      <View style={{...row,flex:1,justifyContent:"center",gap:flight ? 6 : 10,paddingHorizontal:ferry?10:16,paddingRight:flight?24:16}}>
        {place(from, 1)}
        {flight ? <Svg width={32} height={32} viewBox="0 0 32 32" style={{flexShrink:0}}><Path fill={ink} d="M1 10H4L8 14H14L9 2H13L22 14H28Q34 16 28 18H22L13 30H9L14 18H8L4 22H1L3 16Z"/></Svg>
          : <Svg width={26} height={18} viewBox="0 0 26 18" style={{flexShrink:0}}><Path d="M2 9H23M16 3L23 9L16 15" fill="none" {...stroke} stroke={c.greenDark} strokeWidth={3.4}/></Svg>}
        {place(sign, sign.length > 4 ? 1 : 0)}
      </View>
      {!ferry && <View style={{alignItems:"center",paddingBottom:11}}>
        <Svg width={w-58} height={24} viewBox="0 0 170 24" preserveAspectRatio="none">
          {Array.from({length:34},(_,i)=><Rect key={i} x={5*i} width={[2,4,1,2,3,1,4][i%7]} height={24} fill={ink}/>)}
        </Svg>
      </View>}
      {flight && <View style={{position:"absolute",top:34,bottom:0,right:17,borderLeftWidth:2,borderStyle:"dashed",borderColor:ink}}/>}
      {!ferry && ["left","right"].map(edge=><View key={edge} style={{position:"absolute",[edge]:-3,top:53,width:12,height:20,backgroundColor:"#FFFEF9",borderWidth:2.4,borderColor:ink,
        ...(edge==="left"?{borderLeftWidth:0,borderTopRightRadius:10,borderBottomRightRadius:10}:{borderRightWidth:0,borderTopLeftRadius:10,borderBottomLeftRadius:10})}}/>)}
    </Animated.View>}
  </Animated.View>;
}

export function TravelPass({trip,metrics,onPress,small,overseas = false}) {
  const flight = trip ? isOverseasTrip(trip) : overseas;
  const book=small?70:89;
  // 여행이 있으면 여권·접힌 지도 대신 상단 장면(비행 또는 도로)을 싣고 카드 폭을 모두 쓴다.
  const from=trip?String(trip.basic?.departure||"").trim():"";
  const Body=from?StampCard:View;
  const scene = trip && roadScene(trip);
  const ferry = scene?.kind === "ferry";
  const ticket = from && !ferry;
  const key=trip?trip.id+":"+roadScene(trip).kind:"empty";
  return <TossPressable accessibilityLabel={trip?trip.name+" 일정 열기":"새 여행 만들기"} onPress={onPress} style={{...row,...(!trip&&{paddingLeft:book-6,marginLeft:5}),marginVertical:6}}>
    <Body key={key} {...(from?{trip,from,small}:null)} style={{...cardShadow,flex:1,backgroundColor:"#FFFEF9",borderRadius:11}}>
      {trip ? (ferry ? <FerryScene trip={trip} small={small}/> : <Departure flight={flight} sign={scene.sign} height={sceneSize(false, small)}/>) : <View style={{...row,backgroundColor:flight ? yellow : c.mint,borderTopLeftRadius:9,borderTopRightRadius:9,borderBottomWidth:1.7,borderColor:ink,paddingVertical:6,paddingLeft:18,paddingRight:12,justifyContent:"space-between"}}>
        <Text style={{...print,fontSize:11}}>{flight ? "BOARDING PASS" : "ROAD TRIP"}</Text>
        <Text style={{...print,fontSize:10}}>SOYO</Text>
      </View>}
      <View style={{...row,paddingLeft:small?12:16,minHeight:ticket?106:undefined,paddingRight:ticket?(small?120:134):0}}>
        <View style={{flex:1,gap:4,paddingVertical:11,paddingRight:ticket?6:from?16:6}}>
          <View style={{...row,gap:7}}>
            <Text numberOfLines={1} style={{...display,fontSize:small?24:29,flexShrink:1}}>{trip?.name||"새 여행 만들기"}</Text>
            {trip&&trip.basic?.travelDate&&<Text numberOfLines={1} style={{fontSize:12,fontWeight:"900",color:c.danger}}>{metrics.ddayLabel}</Text>}
          </View>
          <Text style={{fontSize:ticket&&small?11:12,color:c.inkSub,fontWeight:"700"}}>{trip?[trip.basic?.travelDate?.replace(/-/g,".")||"날짜 미정",metrics.duration,(trip.basic?.people||2)+"명"].join(" / "):"어디로 떠날까요?"}</Text>
          {trip&&<View style={{...row,borderTopWidth:1,borderStyle:"dashed",borderColor:c.line,paddingTop:6,gap:4,marginTop:3}}>
            <AppIcon name="map-pin" size={13} color={c.greenDark}/>
            <Text numberOfLines={1} style={{flex:1,fontSize:12,fontWeight:"600",color:c.inkSub}}>{metrics.isCompleted ? "여행 기록 보기" : [metrics.nextTime,metrics.nextPlace].filter(Boolean).join("  ")||"일정 보기"}</Text>
            <AppIcon name="chevron-right" size={13} color={ink}/>
          </View>}
        </View>
        {!from&&<View style={{paddingHorizontal:small?7:11,borderLeftWidth:1,borderStyle:"dashed",borderColor:c.line}}>{flight ? <Barcode width={small?20:29}/> : <RouteStub width={small?20:29}/>}</View>}
      </View>
    </Body>
    {!trip&&<View style={{position:"absolute",left:0,transform:[{rotate:"-6deg"}]}}>
      {flight ? <>
        <Passport width={book}/>
        <View style={{position:"absolute",right:-18,top:-17}}><Plane size={44}/></View>
      </> : <RoadMap width={book}/>}
    </View>}
  </TossPressable>;
}

export function Strip({title,code,icon="airplane",color=yellow}) {
  return <View style={{...row,justifyContent:"space-between",gap:8,paddingVertical:10,paddingHorizontal:15,borderRadius:11,backgroundColor:color,...cardShadow}}>
    <View style={{...row,gap:9,flex:1}}><AppIcon name={icon} size={24} color={ink}/><Text style={{color:ink,fontSize:20,fontWeight:"800"}}>{title}</Text></View>
    <Text style={{...print,fontSize:10}}>{code}</Text>
  </View>;
}
