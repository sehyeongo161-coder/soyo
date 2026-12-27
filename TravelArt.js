import React from "react";
import { Platform, Text, View } from "react-native";
import Svg, { G, Circle, Ellipse, Path, Rect } from "react-native-svg";
import { AppIcon, TossPressable, theme as c, cardShadow } from "./ui";

const ink = "#392F26", cream = "#FFF9E7", yellow = "#FFDA70", red = "#FA7767";
const stroke = { stroke: ink, strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" };
const row = { flexDirection: "row", alignItems: "center" };
const center = { alignItems: "center", justifyContent: "center" };
export const display = { fontFamily: "BlackHan", color: ink, letterSpacing: -0.7 };
const print = { fontFamily: Platform.OS === "ios" ? "Courier" : "monospace", fontWeight: "900", letterSpacing: 1, color: ink };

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
    <Text style={{...print,fontSize:width*.14,letterSpacing:.6}}>PASSPORT</Text>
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
export function Suitcase({width=390,title="우리의 여행일지",subtitle="SOYO TRAVEL DIARY"}) {
  const w=Math.min(width,540), k=w/390;
  return <View style={{width:w,height:184*k,alignSelf:"center"}} accessible accessibilityLabel={title}>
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
      <Text style={{...print,fontSize:10*k,letterSpacing:2*k}}>S O Y O</Text>
      <Text numberOfLines={1} style={{...display,fontSize:32*k,lineHeight:43*k,marginTop:7*k,letterSpacing:-1.3*k}}>{title}</Text>
    </View>
    <View style={{position:"absolute",top:126*k,height:22*k,width:"100%",...center}}>
      <Text style={{...print,fontSize:10*k,letterSpacing:.8*k}}>{subtitle}</Text>
    </View>
  </View>;
}

export function BoardingPass({trip,metrics,onPress,small}) {
  const book=small?70:89;
  return <TossPressable accessibilityLabel={trip?trip.name+" 일정 열기":"새 여정 만들기"} onPress={onPress} style={{...row,paddingLeft:book-6,marginLeft:5,marginVertical:6}}>
    <View style={{...cardShadow,flex:1,backgroundColor:"#FFFEF9",borderRadius:11}}>
      <View style={{...row,backgroundColor:yellow,borderTopLeftRadius:9,borderTopRightRadius:9,borderBottomWidth:1.7,borderColor:ink,paddingVertical:6,paddingLeft:18,paddingRight:12,justifyContent:"space-between"}}>
        <Text style={{...print,fontSize:11}}>BOARDING PASS</Text>
        <Text style={{...print,fontSize:10}}>SOYO</Text>
      </View>
      <View style={{...row,paddingLeft:18}}>
        <View style={{flex:1,gap:4,paddingVertical:11,paddingRight:6}}>
          <View style={{...row,gap:7}}>
            <Text numberOfLines={1} style={{...display,fontSize:small?21:25,flexShrink:1}}>{trip?.name||"새 여정 만들기"}</Text>
            {trip&&trip.basic?.travelDate&&<Text numberOfLines={1} style={{fontSize:12,fontWeight:"900",color:c.danger}}>{metrics.ddayLabel}</Text>}
          </View>
          <Text style={{fontSize:12,color:c.inkSub,fontWeight:"700"}}>{trip?[trip.basic?.travelDate?.replace(/-/g,".")||"날짜 미정",metrics.duration,(trip.basic?.people||2)+"명"].join(" · "):"어디로 떠날까요?"}</Text>
          {trip&&<View style={{...row,borderTopWidth:1,borderStyle:"dashed",borderColor:c.line,paddingTop:6,gap:4,marginTop:3}}>
            <AppIcon name="map-pin" size={13} color={c.greenDark}/>
            <Text numberOfLines={1} style={{flex:1,fontSize:12,fontWeight:"600",color:c.inkSub}}>{[metrics.nextTime,metrics.nextPlace].filter(Boolean).join("  ")||"일정 보러 가기"}</Text>
            <AppIcon name="chevron-right" size={13} color={ink}/>
          </View>}
        </View>
        <View style={{paddingHorizontal:small?7:11,borderLeftWidth:1,borderStyle:"dashed",borderColor:c.line}}><Barcode width={small?20:29}/></View>
      </View>
    </View>
    <View style={{position:"absolute",left:0,transform:[{rotate:"-6deg"}]}}><Passport width={book}/><View style={{position:"absolute",right:-18,top:-17}}><Plane size={44}/></View></View>
  </TossPressable>;
}

export function Strip({title,code,icon="airplane",color=yellow}) {
  return <View style={{...row,justifyContent:"space-between",gap:8,paddingVertical:10,paddingHorizontal:15,borderRadius:11,backgroundColor:color,...cardShadow}}>
    <View style={{...row,gap:9,flex:1}}><AppIcon name={icon} size={19} color={ink}/><Text style={{...display,fontSize:21,paddingTop:4}}>{title}</Text></View>
    <Text style={{...print,fontSize:10}}>{code}</Text>
  </View>;
}
