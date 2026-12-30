import React, { useEffect, useState } from "react";
import { Animated, Easing, Platform, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";
import { TravelPassContext } from "./Departure";
import { reducedMotion } from "./motion";

const navy = "#073961", paper = "#FFFEF8", red = "#E94E42";
const outline = { stroke: "#302D34", strokeWidth: 1.35, strokeLinejoin: "round", strokeLinecap: "round" };
const centered = { position: "absolute", left: "50%", top: 0 };
const frame = "0 0 350 178";
const row = (count, draw) => Array.from({length:count}, (_,i)=>draw(i));

function Coast({ ulleung }) {
  return <>
    <Defs>
      <LinearGradient id="ferrySky" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#48B5FC"/><Stop offset="1" stopColor="#D6F5FB"/>
      </LinearGradient>
      <LinearGradient id="ferrySea" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#0089AC"/><Stop offset="1" stopColor="#13C5BA"/>
      </LinearGradient>
    </Defs>
    <Rect x={-350} width={1050} height={178} fill="url(#ferrySky)"/>
    <Path d="M-70 54q10-9 26-5q11-16 25 0q11-3 18 5Z M6 40Q13 29 25 33Q30 22 44 25C51 8 77 9 83 28Q96 23 102 34Q111 32 118 40Z M252 57Q261 48 271 51Q275 40 291 44Q309 23 325 43Q338 39 346 49Q363 46 371 57Z" fill={paper}/>
    {ulleung ? <>
      <Path d="M199 115L224 80L241 76L253 61L268 69L281 48L297 33L303 41L312 39L328 68L345 57L366 82L385 75L402 115Z" fill="#367788"/>
      <Path d="M230 98L254 66L260 87L283 52L298 33L289 71L308 42L300 83L319 58L325 86L347 57L336 103Z" fill="#63A17F"/>
      <Path d="M223 114L250 88L279 94L303 77L316 90L339 83L373 95L394 114Z" fill="#245E55"/>
      <Path d="M280 115L301 89L308 86L304 113L321 97L326 115M330 115L338 90L343 84L349 115" fill="#63747B"/>
      <Path d="M301 107L304 92M339 108L343 91" stroke="#B9BFA9" strokeWidth={2}/>
    </> : <>
      <Path d="M145 113Q212 93 260 76L288 63L306 62L320 66Q335 81 402 95L465 115Z" fill="#4884B7"/>
      <Path d="M265 75L289 63L306 62L315 65L328 75L310 69L313 74L300 67L290 71L293 67Z" fill="#C8DFEA"/>
      <Path d="M197 110Q234 86 269 90L292 84L317 88L334 81L435 112Z" fill="#2C8990"/>
      <Path d="M198 115Q238 90 262 99Q295 76 320 94Q340 83 370 91L421 116Z" fill="#26745E"/>
      <Path d="M243 115Q285 94 306 106Q332 91 343 103Q357 89 389 106L416 115Z" fill="#54A566"/>
    </>}
    <Rect x={-350} y={113} width={1050} height={65} fill="url(#ferrySea)"/>
    <Path d="M-100 114H106M301 114H363M318 122H339M365 131H423M7 126H23M-62 133H-21M60 164H109M290 169H323M166 158H224M34 161H46M299 160H374" stroke="#70E6DC" strokeWidth={1.7} strokeLinecap="round"/>
    <Path d="M-94 166H-52M13 169H38M127 171H156M220 165H231M315 139H363M386 161H414" stroke={paper} strokeWidth={1.4} strokeLinecap="round"/>
    <G {...outline}>
      <Path d="M-119 109L-18 102H40L50 114H-119Z" fill="#A9A5A0"/>
      <Path d="M0 102H40M22 102V107M8 102V109" strokeWidth={1}/>
      <Path d="M15 102L18 79H27L30 102Z" fill={red}/>
      <Path d="M19 97L20 83" stroke="#FFAF78"/>
      <Rect x={18} y={72} width={9} height={7} fill="#FFEBAB"/>
      <Path d="M22 68V77M16 73Q22 63 29 73ZM15 77H30V80H15Z" fill={red}/>
      {row(11,i=><Ellipse key={i} cx={i*6-16} cy={i%2?112:110} rx={6} ry={4+i%3} fill={i%2?"#657282":"#435360"}/>)}
    </G>
    <Path d="M-65 116H18L24 115L38 117H58M314 115H357" stroke={paper} strokeWidth={1.8} fill="none"/>
  </>;
}

function Rail({ x, y, count }) {
  return <Path d={`M${x} ${y}h${count*5}`+row(count+1,i=>`M${x+i*5} ${y}v4`).join("")} fill="none" strokeWidth={.9}/>;
}

function Vessel() {
  return <G {...outline}>
    <Path d="M86 81L96 60L93 56L112 54L117 57L128 81Z" fill="#FFCA2D"/>
    <Path d="M93 56L112 54L117 57L119 62L95 64Z" fill={navy}/>
    <Path d="M102 67L100 72M108 67L106 72" strokeWidth={2}/>
    <Rail x={78} y={75} count={3}/>
    <Rail x={122} y={69} count={13}/>
    <Path d="M52 107L62 93H72L79 79L129 76L132 73L246 69L253 99Z" fill={paper}/>
    <Path d="M66 95H136V102H66Z" fill="#5D7481"/>
    <Rail x={62} y={96} count={15}/>
    {[86,111].map(x=><G key={x} transform={`translate(${x} 84)`}>
      <Path d="M1 12L-2 3L2 -2M20 12L23 3L20 -2" fill="none"/>
      <Rect width={21} height={9} rx={4} fill="#FF862B"/>
      <Path d="M1 6H20" stroke="#BD4826"/>
    </G>)}
    <Path d="M198 66V49M195 51H201V56H195Z M208 62L202 31H206L222 62Z" fill={paper}/>
    <Path d="M204 27V33M192 36H219M208 45H228" strokeWidth={2}/>
    <Circle cx={219} cy={36} r={2} fill={paper}/>
    <Path d="M183 66V60A5 5 0 0 1 193 60V66" fill={paper}/>
    <Rail x={178} y={58} count={16}/>
    <Path d="M177 64Q214 58 271 65L262 80L187 79Z" fill="#C9D6E1"/>
    <Path d="M181 66L268 67L263 75L186 74Z" fill={navy}/>
    <Path d="M177 67L181 61Q224 58 268 63L273 68Z" fill={paper}/>
    {row(9,i=><Path key={i} d={`M${190+i*8.4} 67l${2-i*.53} 7`} stroke={paper} strokeWidth={1.2}/>)}
    <Path d="M194 80H254L264 93H193Z" fill={paper}/>
    <Path d="M206 84h4M227 84h4M244 84h4" strokeWidth={2.5}/>
    <Rail x={258} y={88} count={10}/>
    <Path d="M51 105L137 102L146 91L213 88L220 94Q277 86 316 91Q323 92 317 99Q295 119 281 145L61 140L47 132Z" fill={paper}/>
    <G strokeWidth={.8} stroke={navy} fill="#1673AC">
      {row(8,i=><Rect key={i} x={137+i*5.9} y={79-i*.24} width={4} height={6} rx={.5}/>)}
      {row(10,i=><Rect key={i} x={150+i*6.4} y={94-i*.28} width={4.5} height={6} rx={.5}/>)}
    </G>
    <Path d="M59 112L71 112M83 111L127 110M251 101L260 100M272 99L281 98" strokeWidth={3} strokeDasharray="3 3"/>
    <Path d="M175 135Q213 130 251 118Q285 100 317 98Q294 120 281 144Z" fill="#C6D5E4" stroke="none"/>
    <Path d="M49 126C99 108 108 133 158 117C116 141 95 115 49 130Z" fill="#24BCA1" stroke="none"/>
    <Path d="M47 131C129 122 143 148 221 119Q247 108 281 113L289 133L281 145L61 140Z" stroke={navy} fill="#064882"/>
    <Path d="M99 132Q160 147 231 117Q183 142 99 132Z" fill={paper} stroke="none"/>
    <Path d="M56 138L283 143L280 147L61 142Z" fill={red} stroke="none"/>
    <Path d="M257 121h9l-3 7h-9Z" fill="#072B50" stroke={navy}/>
    <SvgText x={141} y={116} fontSize={11} fontWeight="900" fontStyle="italic" fill={navy} stroke="none" transform="rotate(-3 141 116)">SOYO FERRY</SvgText>
  </G>;
}

function Gulls() {
  return <G {...outline} fill={paper}>
    <Path d="M258 27Q265 18 275 24Q279 14 293 16Q282 18 279 26L282 28L274 29Q268 22 258 27Z"/>
    <Path d="M291 37Q295 31 302 34Q306 27 314 29Q305 31 304 36L300 37Q297 34 291 37Z"/>
  </G>;
}

const SAIL_MS = 2250;

export default function FerryScene({ height, ulleung }) {
  const { onPassed, vehicleOpacity = 1 } = React.useContext(TravelPassContext) || {};
  const [width, setWidth] = useState(0);
  const [progress] = useState(()=>new Animated.Value(reducedMotion()?1:0));
  const ready = width > 0;
  useEffect(()=>{
    if (!ready) return;
    if (reducedMotion()) { progress.setValue(1); return; }
    const motion = Animated.timing(progress, {
      toValue:1, duration:SAIL_MS, easing:Easing.linear,
      useNativeDriver:Platform.OS !== "web", isInteraction:false,
    });
    motion.start(({finished}) => { if (finished) onPassed?.(); });
    return ()=>motion.stop();
  },[progress,ready,onPassed]);
  // 같은 축척을 써서 좁은 화면에서도 선체와 뱃머리 물보라가 맞물린다.
  const k = Math.min(width/350, height/178);
  const art = {...centered, width:350*k, height:178*k, marginLeft:-175*k, top:(height-178*k)/2};
  // 선미 뒤의 포말은 배보다 넓은 영역에 그려 PC 카드에서도 끝이 잘리지 않게 한다.
  const wakeWidth = width/2 + 175*k;
  const wakeLeft = ready ? 350 - wakeWidth/k : 0;
  const step = (inputRange,outputRange,easing) => progress.interpolate({inputRange,outputRange,easing,extrapolate:"clamp"});
  const sail = step([0,1],[-width/2-155*k,0],Easing.out(Easing.quad));
  const swell = [0,.16,.32,.48,.64,.82,1];
  const bob = step(swell,[0,-2,1.7,-1.8,1.2,-1,0].map(n=>n*k));
  const pitch = step(swell,["0deg","-1deg","0.6deg","-0.8deg","0.5deg","-0.4deg","0deg"]);
  return <View pointerEvents="none" aria-hidden onLayout={e=>setWidth(e.nativeEvent.layout.width)}
    style={{height,overflow:"hidden",borderTopLeftRadius:9,borderTopRightRadius:9,backgroundColor:"#74CAF7"}}>
    {ready && <>
      <Svg width={width} height={height} viewBox={frame} preserveAspectRatio="xMidYMid meet">
        <Coast ulleung={ulleung}/>
      </Svg>
      <Animated.View style={[art,{transform:[{translateX:step([0,1],[-width*.64,0])},{translateY:step(swell,[5,-2,1,-3,2,-1,0])}]}]}>
        <Svg width="100%" height="100%" viewBox={frame}>
          <G transform={ulleung?"translate(-18 -5)":"translate(0 0)"}><Gulls/></G>
        </Svg>
      </Animated.View>
      <Animated.View style={[art,{opacity:vehicleOpacity,transform:[{translateX:sail}]}]}>
        <Svg width={wakeWidth} height={178*k} viewBox={`${wakeLeft} 0 ${350-wakeLeft} 178`} style={{position:"absolute",right:0}}>
          <Ellipse cx={171} cy={147} rx={133} ry={6} fill="#007699" opacity={.67}/>
          <Path d="M-230 133Q-95 142 56 136L155 145Q37 144 -230 153Q-89 142 -230 133Z" fill="#63DDD9"/>
          <Path d="M-201 137Q-108 143 -64 139T40 138T83 139M-175 151Q-71 147 12 145L92 144M-51 154L94 148" fill="none" stroke={paper} strokeWidth={2.3} strokeLinecap="round" strokeDasharray="22 3 7 2"/>
        </Svg>
        <Animated.View style={{flex:1,transform:[{translateY:bob},{rotate:pitch}]}}>
          <Svg width="100%" height="100%" viewBox={frame}><Vessel/></Svg>
        </Animated.View>
        <Animated.View style={{position:"absolute",width:"100%",height:"100%",transform:[{translateX:step(swell,[0,-4,2,-3,2,-2,0])},{translateY:bob}]}}>
          <Svg width="100%" height="100%" viewBox={frame}>
            <Path d="M39 140Q46 137 52 141Q58 138 65 141T89 142L231 145Q235 140 243 143Q249 135 255 140Q262 131 268 138Q276 121 285 135Q295 130 298 142Q308 138 315 146L279 149L235 147Q194 150 163 146L71 144Z" fill={paper}/>
            <Path d="M232 147Q243 143 252 146Q258 140 263 144Q272 134 282 144L299 147Z" fill="#AEECFC"/>
            <Path d="M17 143L74 141M32 149L95 146L166 148M184 150H219M258 153H306" stroke={paper} strokeDasharray="17 3 8 4" strokeWidth={1.8} fill="none"/>
            {[[244,136],[253,131],[269,126],[282,122],[293,129],[302,132]].map(([x,y],i)=>
              <Circle key={x} cx={x} cy={y} r={i%2?1.6:1} fill={paper}/>)}
          </Svg>
        </Animated.View>
      </Animated.View>
    </>}
  </View>;
}
