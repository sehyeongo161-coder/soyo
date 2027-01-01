import React, { useEffect, useState } from "react";
import { Animated, Easing, Platform, Text, View } from "react-native";
import Svg, { G, Circle, Ellipse, Path, Rect } from "react-native-svg";
import { AppIcon, TossPressable, theme as c, cardShadow } from "./ui";
import FerryScene from "./FerryScene";
import BusScene from "./BusScene";
import TrainScene from "./TrainScene";
import { Departure, TravelPassContext } from "./Departure";
import { reducedMotion } from "./motion";

const { roadScene, ticketRoute } = require("./model");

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
export function Suitcase({width=390,title="우리의 여행일지",subtitle="SOYO TRAVEL DIARY",brand,standalone=false}) {
  const w=Math.min(width,540), k=w/390;
  return <View style={{width:w,height:184*k,alignSelf:"center"}} accessible accessibilityLabel={brand ? `${brand} - ${title}` : title}>
    <Svg width="100%" height="100%" viewBox="0 0 390 184">
      <Path d="M0 32Q2 19 15 20C21 2 47 6 48 21Q62 18 66 32ZM254 21Q254 13 265 13Q274 -2 286 12Q299 10 300 21ZM327 51Q336 32 355 39Q373 20 390 42V51Z" fill="#FFFDF5"/>
      {!standalone && <Airport/>}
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
      <Text numberOfLines={1} style={{...display,fontSize:(standalone?29:32)*k,lineHeight:43*k,marginTop:7*k,letterSpacing:-1.3*k}}>{title}</Text>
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

const sceneSize = small => small ? 148 : 178;

function FerryIcon() {
  return <Svg width={32} height={32} viewBox="0 0 32 32" style={{flexShrink:0}}>
    <Path fill="#073961" d="M13 2H19V6H25V14L16 11L7 14V6H13ZM1 18L16 13L31 18L26 25Q23 25 21 23Q16 27 11 23Q8 26 6 25Z"/>
    <Path d="M10 9H14M18 9H22" stroke={cream} strokeWidth={2}/>
    <Path d="M2 28Q6 31 11 28Q16 31 21 28Q26 31 30 28" fill="none" stroke="#073961" strokeWidth={2.5} strokeLinecap="round"/>
  </Svg>;
}

function BusIcon() {
  return <Svg width={30} height={30} viewBox="0 0 32 32" style={{flexShrink:0}}>
    <Rect x={5} y={4} width={22} height={21} rx={4} fill={ink}/>
    <Rect x={8} y={8} width={16} height={8} rx={1.5} fill={cream}/>
    <Circle cx={10.5} cy={20.5} r={2} fill={yellow}/>
    <Circle cx={21.5} cy={20.5} r={2} fill={yellow}/>
    <Path d="M8 25V28M24 25V28" stroke={ink} strokeWidth={3} strokeLinecap="round"/>
  </Svg>;
}

function TrainIcon() {
  return <Svg width={30} height={30} viewBox="0 0 32 32" style={{flexShrink:0}}>
    <Path fill="#143666" d="M10 3H22Q26 3 26 8V20Q26 24 22 24H10Q6 24 6 20V8Q6 3 10 3Z"/>
    <Rect x={9} y={7} width={14} height={8} rx={2} fill={cream}/>
    <Circle cx={11.5} cy={19.5} r={1.8} fill={yellow}/>
    <Circle cx={20.5} cy={19.5} r={1.8} fill={yellow}/>
    <Path d="M10 24L7 29M22 24L25 29M9 27H23" stroke="#143666" strokeWidth={2.2} strokeLinecap="round"/>
  </Svg>;
}

// 통행권이 크게 쿵 떨어지고(0.25초) 잠깐 머문 뒤 작아지며 비켜난다. scale과 aside는 떨어진 크기와 최종 자리 기준이다.
const STAMP_MS = 2000, STAMP_SMALL = .47, VEHICLE_FADE_MS = 480;
const STAMP = Array.from({ length: 101 }, (_, i) => {
  const ms = i * STAMP_MS / 100, part = (a, b) => Math.min(1, Math.max(0, (ms - a) / (b - a)));
  const fall = part(0, 240) ** 2, hit = part(240, 660), go = part(1400, 1900), aside = go * go * (3 - 2 * go);
  const wobble = hit > 0 && hit < 1 ? 1 - hit : 0;
  return { t: i / 100, aside, opacity: part(0, 80),
    scale: 1.9 - .9 * fall - .07 * Math.sin(hit * Math.PI * 2) * wobble - (1 - STAMP_SMALL) * aside,
    shake: 7 * Math.sin(hit * Math.PI * 3) * wobble };
});

// 표가 찍힌 뒤 여행 정보 옆으로 이동한다.
function StampCard({ kind, from, to, small, style, children }) {
  const ferry = kind === "ferry", flight = kind === "flight", bus = kind === "bus", train = kind === "train";
  const stub = ferry || flight || bus || train;
  const sceneHeight = sceneSize(small);
  // 표는 1에서 멈추고 남은 시간에는 차, 버스, 기차, 비행기, 여객선이 다시 나타난다.
  const duration = STAMP_MS + VEHICLE_FADE_MS;
  const end = duration / STAMP_MS;
  const [width, setWidth] = useState(0);
  const [progress] = useState(() => new Animated.Value(reducedMotion() ? end : 0));
  const [passed, setPassed] = useState(false);
  const onPassed = React.useCallback(() => setPassed(true), []);
  useEffect(() => {
    if (reducedMotion()) { progress.setValue(end); return; }
    // 도로는 실제 주행 완료 후 한 박자 쉬고 통행권을 찍는다.
    if (!passed) return;
    const motion = Animated.timing(progress, { toValue: end, duration, delay: kind === "tollgate" ? 140 : 0,
      easing: Easing.linear, useNativeDriver: Platform.OS !== "web", isInteraction: false });
    motion.start();
    return () => motion.stop();
  }, [progress, kind, passed, duration, end]);
  const vehicleOpacity = progress.interpolate({
    inputRange:[0,.08,.15,1,end], outputRange:[1,1,0,0,1], extrapolate:"clamp"
  });
  const times = STAMP.map(f => f.t);
  const at = pick => progress.interpolate({ inputRange: times, outputRange: STAMP.map(pick), extrapolate: "clamp" });
  const w = small ? 218 : 246, h = 128;
  const gap = 5, right = stub ? 23 : 14;
  // 테두리, 절취선, 아이콘과 간격을 뺀 실제 폭을 두 지명이 함께 쓴다.
  const available = w - 6 - 14 - right - (stub ? 32 : 26) - 2 * gap;
  const units = text => Array.from(text).length;
  const count = units(from) + units(to);
  const stacked = count * 19 > available;
  const size = stacked ? Math.min(22, Math.floor(available / Math.max(units(from), units(to))))
    : Math.min(36, Math.floor(available / count));
  const place = text => <Text numberOfLines={1} maxFontSizeMultiplier={1}
    style={{...display,fontSize:Math.max(15,size),lineHeight:stacked?25:46,letterSpacing:0,textAlign:"center"}}>{text}</Text>;
  const dx = width / 2 - w * STAMP_SMALL / 2 - 12;
  const dy = sceneHeight / 2 + 53;
  const headerBg = flight ? yellow : ferry ? "#92D7FF" : bus ? "#FFAE84" : train ? "#B3D4FF" : c.mint;
  const headerFg = ferry ? "#073961" : train ? "#143666" : ink;
  const headerTitle = ferry ? "SOYO FERRY" : flight ? "SOYO AIR" : bus ? "SOYO BUS" : train ? "SOYO RAIL" : "통행권";
  const headerBadge = flight ? "BOARDING PASS" : ferry ? "승선권" : bus || train ? "승차권" : "";
  return <Animated.View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={[style, { transform: [{ translateY: at(f => f.shake) }] }]}>
    <TravelPassContext.Provider value={{onPassed, stamp:progress, vehicleOpacity}}>{children}</TravelPassContext.Provider>
    {width > 0 && <Animated.View pointerEvents="none" aria-hidden style={{ position: "absolute", left: (width - w) / 2, top: (sceneHeight - h) / 2, width: w, height: h,
      backgroundColor: cream, borderWidth: 2.4, borderColor: ink, borderRadius: 8, ...(Platform.OS === "web" ? { boxShadow: "3px 5px 0 rgba(57,47,38,0.4)" } : null),
      opacity: at(f => f.opacity), transform: [{ translateX: at(f => f.aside * dx) }, { translateY: at(f => f.aside * dy) }, { rotate: "-6deg" }, { scale: at(f => f.scale) }] }}>
      <View style={{...row,justifyContent:!stub?"center":"space-between",height:34,paddingHorizontal:10,backgroundColor:headerBg,borderBottomWidth:2,borderColor:ink,borderTopLeftRadius:5,borderTopRightRadius:5}}>
        <Text numberOfLines={1} style={{fontSize:stub?18.5:24,lineHeight:30,fontWeight:"900",color:headerFg,fontStyle:ferry||train?"italic":"normal"}}>{headerTitle}</Text>
        {!!headerBadge&&<Text numberOfLines={1} style={flight?{...print,fontSize:small?11:13,letterSpacing:0}:{fontSize:17,fontWeight:"900",color:headerFg}}>{headerBadge}</Text>}
      </View>
      <View style={{...row,flex:1,justifyContent:"center",gap,paddingLeft:14,paddingRight:right}}>
        {!stacked && place(from)}
        {ferry ? <FerryIcon/> : bus ? <BusIcon/> : train ? <TrainIcon/> : flight ? <Svg width={32} height={32} viewBox="0 0 32 32" style={{flexShrink:0}}><Path fill={ink} d="M1 10H4L8 14H14L9 2H13L22 14H28Q34 16 28 18H22L13 30H9L14 18H8L4 22H1L3 16Z"/></Svg>
          : <Svg width={26} height={18} viewBox="0 0 26 18" style={{flexShrink:0}}><Path d="M2 9H23M16 3L23 9L16 15" fill="none" {...stroke} stroke={c.greenDark} strokeWidth={3.4}/></Svg>}
        {stacked ? <View style={{maxWidth:available}}>{place(from)}{place(to)}</View> : place(to)}
      </View>
      <View style={{alignItems:"center",paddingBottom:11,paddingRight:stub?12:0}}>
        <Svg width={w-58} height={24} viewBox="0 0 170 24" preserveAspectRatio="none">
          {Array.from({length:34},(_,i)=><Rect key={i} x={5*i} width={[2,4,1,2,3,1,4][i%7]} height={24} fill={ink}/>)}
        </Svg>
      </View>
      {stub && <View style={{position:"absolute",top:34,bottom:0,right:17,borderLeftWidth:2,borderStyle:"dashed",borderColor:ink}}/>}
      {["left","right"].map(edge=><View key={edge} style={{position:"absolute",[edge]:-3,top:53,width:12,height:20,backgroundColor:"#FFFEF9",borderWidth:2.4,borderColor:ink,
        ...(edge==="left"?{borderLeftWidth:0,borderTopRightRadius:10,borderBottomRightRadius:10}:{borderRightWidth:0,borderTopLeftRadius:10,borderBottomLeftRadius:10})}}/>)}
    </Animated.View>}
  </Animated.View>;
}

export function TravelPass({trip,trips,metrics,onPress,small,overseas = false}) {
  const scene = trip && roadScene(trip, trips);
  const flight = scene ? scene.kind === "flight" : overseas;
  const book=small?70:89;
  // 여행이 있으면 여권·접힌 지도 대신 상단 장면(비행·배·버스·기차·도로)을 싣고 카드 폭을 모두 쓴다.
  const {from, to}=trip?ticketRoute(trip,scene):{};
  const Body=from?StampCard:View;
  const ferry = scene?.kind === "ferry";
  const bus = scene?.kind === "bus";
  const train = scene?.kind === "train";
  const ticket = !!from;
  const key=trip?[trip.id,scene.kind,scene.vehicle||""].join(":"):"empty";
  return <TossPressable accessibilityLabel={trip?trip.name+" 일정 열기":"새 여행 만들기"} onPress={onPress} style={{...row,...(!trip&&{paddingLeft:book-6,marginLeft:5}),marginVertical:6}}>
    <Body key={key} {...(from?{kind:scene.kind,from,to,small}:null)} style={{...cardShadow,flex:1,backgroundColor:"#FFFEF9",borderRadius:11}}>
      {trip ? (ferry ? <FerryScene height={sceneSize(small)} ulleung={scene.sign==="울릉"}/>
        : bus ? <BusScene sign={scene.sign} height={sceneSize(small)}/>
        : train ? <TrainScene sign={scene.sign} height={sceneSize(small)}/>
        : <Departure flight={flight} vehicle={scene.vehicle} sign={scene.sign} height={sceneSize(small)}/>) : <View style={{...row,backgroundColor:flight ? yellow : c.mint,borderTopLeftRadius:9,borderTopRightRadius:9,borderBottomWidth:1.7,borderColor:ink,paddingVertical:6,paddingLeft:18,paddingRight:12,justifyContent:"space-between"}}>
        <Text style={{...print,fontSize:11}}>{flight ? "BOARDING PASS" : "ROAD TRIP"}</Text>
        <Text style={{...print,fontSize:10}}>SOYO</Text>
      </View>}
      <View style={{...row,paddingLeft:small?12:16,minHeight:ticket?106:undefined,paddingRight:ticket?(small?120:134):0}}>
        <View style={{flex:1,gap:4,paddingVertical:11,paddingRight:6}}>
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
