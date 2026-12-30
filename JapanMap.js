import React, { useEffect, useRef, useState } from "react";
import { View, Text, Platform } from "react-native";
import Svg, { G, Path, Rect, Text as SvgText } from "react-native-svg";
import { theme, TossPressable, TossButton, CategoryStrip } from "./ui";

// Simplified Natural Earth 1:10m Admin 1 boundaries (public domain).
// https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/
// 오키나와는 작은 화면에서 선택할 수 있도록 확대해 왼쪽 위로 옮겼다.
const shapes = require("./japanPrefectures.json");
const { regions, prefectures } = require("./japan");
const row = { flexDirection: "row", alignItems: "center" };
const labels = {
  홋카이도:[309,64], 도쿄도:[303,253], 오사카부:[215,316], 후쿠오카현:[47,246],
  아이치현:[261,296], 히로시마현:[110,223], 미야기현:[322,184], 오키나와현:[76,32],
};
function focusBox(names) {
  const boxes = names.map(name => shapes[name].bounds);
  const edges = boxes[0].map((_, i) => (i < 2 ? Math.min : Math.max)(...boxes.map(b => b[i])));
  const [x,y,r,b] = edges;
  return [x-6,y-6,r-x+12,b-y+12].join(" ");
}

export default function JapanMap({ stats, selected, onPick, onMark, marked, Viewport }) {
  const [region, setRegion] = useState("");
  const [hover, setHover] = useState(null);
  const suppress = useRef(false);
  const action = useRef(null);
  useEffect(() => {
    if (Platform.OS !== "web" || !selected) return;
    const frame = requestAnimationFrame(() => action.current?.scrollIntoView?.({block:"nearest"}));
    return () => cancelAnimationFrame(frame);
  }, [selected]);
  const visited = prefectures.filter(name => stats[name].visited).length;
  const active = region ? Object.keys(regions[region]) : prefectures;
  const fill = name => stats[name].visited ? theme.green : stats[name].planned ? theme.coral : theme.surface;
  const current = selected && stats[selected];
  return <View style={{gap:10}}>
    <View style={{...row, justifyContent:"space-between"}}>
      <Text style={{fontSize:16,fontWeight:"800",color:theme.ink}}>일본 여행 지도</Text>
      <Text style={{fontWeight:"800",color:theme.greenDark}}>{visited} / 47 방문</Text>
    </View>
    <View style={{height:7,backgroundColor:theme.inputBg,borderRadius:5}}>
      <View style={{height:7,width:visited/47*100+"%",backgroundColor:theme.green,borderRadius:5}}/>
    </View>
    <View style={{...row,gap:12}}>
      {[["방문",theme.green],["예정",theme.coral],["미방문",theme.surface]].map(([text,color]) =>
        <View key={text} style={{...row,gap:4}}>
          <View style={{width:12,height:12,borderRadius:4,backgroundColor:color,borderWidth:1,borderColor:theme.inkSub}}/>
          <Text style={{fontSize:12,color:theme.inkSub}}>{text}</Text>
        </View>)}
    </View>
    <CategoryStrip prevLabel="이전 지방" nextLabel="다음 지방">
      {["",...Object.keys(regions)].map(key => <TossPressable key={key || "all"}
        accessibilityLabel={(key || "일본 전체")+" 지도"} accessibilityState={{selected:key===region}}
        onPress={()=>{setRegion(key);setHover(null);onPick(null);}}
        style={{paddingHorizontal:12,minHeight:40,borderRadius:12,justifyContent:"center",backgroundColor:key===region?theme.greenDark:theme.inputBg}}>
        <Text style={{fontWeight:"700",color:key===region?"white":theme.ink}}>{key || "전체"}</Text>
      </TossPressable>)}
    </CategoryStrip>
    <Viewport key={region} height={region ? 280 : 340} isFull={false} suppressClickRef={suppress}
      hoverTooltip={hover ? {text:hover,statusColor:fill(hover)} : null}>
      <Svg width="100%" height="100%" viewBox={region ? focusBox(active) : "0 0 400 400"}>
        {!region && <Rect x={13} y={12} width={147} height={109} rx={14} fill="#E1F1F3" stroke="#A3BFC3" strokeDasharray="4 4"/>}
        {[...active].sort((a,b)=>Number(a===selected)-Number(b===selected)).map(name=>{
          const pick = () => { if (!suppress.current) onPick(name); };
          const focused = selected===name || hover===name;
          return <Path key={name} d={shapes[name].d}
            fill={focused && !stats[name].visited && !stats[name].planned ? theme.gold : fill(name)}
            stroke={focused?theme.ink:"#857562"} strokeLinejoin="round"
            strokeWidth={(region ? .35 : 1) * (focused ? 2.8 : 1.15)}
            {...(Platform.OS==="web" ? {onPress:null,onClick:pick,style:{cursor:"pointer"},
              onMouseEnter:()=>setHover(name),onMouseLeave:()=>setHover(null)} : {onPress:pick})}/>;
        })}
        {!region && Object.entries(labels).map(([name,[x,y]])=>{
          const shape=shapes[name];
          const pick=()=>{if(!suppress.current)onPick(name);};
          return <G key={name} {...(Platform.OS==="web"?{onPress:null,onClick:pick,style:{cursor:"pointer"}}:{onPress:pick})}>
            {name!=="홋카이도" && <Path d={`M${shape.x} ${shape.y}L${x} ${y}`} stroke={theme.inkSub} strokeWidth={1.2}/>}
            <Rect x={x-39} y={y-12} width={78} height={24} rx={9} fill={name===selected?theme.gold:theme.surface} stroke={theme.line}/>
            <SvgText x={x} y={y+5} textAnchor="middle" fontSize={14} fontWeight="bold" fill={theme.ink}>{name}</SvgText>
          </G>;
        })}
      </Svg>
    </Viewport>
    {region && <View style={{...row,flexWrap:"wrap",gap:5}}>
      {active.map(name=><TossPressable key={name} onPress={()=>onPick(name)} accessibilityState={{selected:name===selected}}
        style={{...row,gap:5,minHeight:40,paddingHorizontal:9,borderRadius:10,backgroundColor:name===selected?theme.gold:theme.inputBg}}>
        <View style={{width:10,height:10,borderRadius:5,backgroundColor:fill(name)}}/>
        <Text style={{fontWeight:"700",color:theme.ink,fontSize:13}}>{name}</Text>
      </TossPressable>)}
    </View>}
    {current ? <View ref={action} style={{...row,justifyContent:"space-between",gap:6,...(Platform.OS==="web"?{scrollMarginBottom:100}:{})}}>
      <Text style={{flex:1,fontWeight:"800",color:theme.ink}}>{selected}</Text>
      {onMark && (marked || !current.visited) ?
        <TossButton small solid={!marked} icon={marked?"check":"plus"} title={marked?"색칠 취소":"다녀왔어요"}
          onPress={()=>onMark("일본:"+selected,{markOnly:!marked})} style={{minHeight:44}}/>
        : <Text style={{color:theme.greenDark,fontWeight:"700"}}>방문 기록으로 색칠됨</Text>}
    </View> : <Text style={{fontSize:13,color:theme.inkSub}}>지도의 지역을 눌러 다녀온 곳을 색칠하세요.</Text>}
  </View>;
}
