import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  Animated,
  View,
  Text,
  ScrollView,
  PanResponder,
  Platform,
  useWindowDimensions,
} from "react-native";
import Icon from "@expo/vector-icons/Feather";
import RouteMap from "./RouteMap";
import { centers } from "./Explore";
import { theme, floatShadow, TossPressable, Badge } from "./ui";

const { locationOf, routeFor, tint } = require("./route");
export { locationOf };

function Grip({ start, move, end, step }) {
  const first = useRef(null);
  const bars = (
    <View style={{ height: 28, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: 44,
          height: 5,
          borderRadius: 999,
          backgroundColor: "#D1D6DB",
        }}
      />
    </View>
  );
  if (Platform.OS === "web")
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label="일정표 높이 조절"
        style={{
          touchAction: "none",
          cursor: "ns-resize",
          userSelect: "none",
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          first.current = e.clientY;
          start();
        }}
        onPointerMove={(e) => {
          if (first.current != null) move(e.clientY - first.current);
        }}
        onPointerUp={(e) => {
          if (first.current != null) end(e.clientY - first.current);
          first.current = null;
        }}
        onPointerCancel={() => {
          first.current = null;
          end(0, true);
        }}
        onKeyDown={(e) => {
          if (["Enter", " ", "ArrowUp", "ArrowDown"].includes(e.key)) {
            e.preventDefault();
            step(e.key);
          }
        }}
      >
        {bars}
      </div>
    );
  return <MobileGrip {...{ start, move, end }}>{bars}</MobileGrip>;
}

function MobileGrip({ start, move, end, children }) {
  const pan = PanResponder.create({
 onStartShouldSetPanResponder:()=>true,
 onPanResponderGrant:()=>start(),
 onPanResponderMove:(_,g)=>move(g.dy),
 onPanResponderRelease:(_,g)=>end(g.dy),
 onPanResponderTerminate:()=>end(0,true)
 });
  return <View {...pan.panHandlers}>{children}</View>;
}


export default function MapHome({trip,day,changeDay,focus,reset,edit,subtitle,dday,children,scroll,toolbar,footer,showMap=true}){
 const {width,height:viewportHeight}=useWindowDimensions(), desktop=width>=900;
 const [index,I]=useState(1),[reload,L]=useState(0);
 const [size]=useState(()=>new Animated.Value(360));
 const current=useRef(360),startAt=useRef(360),activeStep=useRef(1);
 const available=Math.max(200,viewportHeight-60);
 const stops=useMemo(()=>[84,Math.min(available-24,Math.max(180,Math.round(available*.62))),Math.max(160,available-24)],[available]);
 useEffect(()=>{const l=size.addListener(({value})=>current.current=value);return ()=>size.removeListener(l)},[size]);
 const snap=useCallback(i=>{activeStep.current=i;I(i);Animated.timing(size,{toValue:stops[i],duration:220,useNativeDriver:false}).start()},[size,stops]);
 useEffect(()=>{size.stopAnimation();size.setValue(stops[activeStep.current])},[size,stops,width]);
 useEffect(()=>{scroll.current?.scrollTo({y:0,animated:false})},[day,scroll]);
 const item=trip.days[day].items.find(v=>v.id===focus?.id),pin=locationOf(trip,item);
 const hasPin=!!pin;
 useEffect(()=>{if(hasPin&&!desktop){const timer=setTimeout(()=>snap(0),0);return ()=>clearTimeout(timer)}},[focus,desktop,hasPin,snap]);
 const center=pin||centers[trip.name]||centers[trip.province]||[36.3,127.8],route=routeFor(trip,day),color=tint(day);
 const step=k=>snap(k==="ArrowUp"?Math.min(2,index+1):k==="ArrowDown"?Math.max(0,index-1):index===2?0:index+1);
 const start=()=>{size.stopAnimation();startAt.current=current.current};
 const move=dy=>size.setValue(Math.max(stops[0],Math.min(stops[2],startAt.current-dy)));
 const end=(dy,cancel)=>{
 if(cancel)return snap(index);
 if(Math.abs(dy)<5)return step();
 let near=stops.reduce((best,v,i)=>Math.abs(v-(startAt.current-dy))<Math.abs(stops[best]-(startAt.current-dy))?i:best,0);
 if(near===index&&Math.abs(dy)>40)near=Math.max(0,Math.min(2,index-Math.sign(dy)));
 snap(near);
 };
 const info=<View style={{paddingHorizontal:20,paddingTop:desktop?18:0,paddingBottom:desktop?14:8,gap:6,backgroundColor:"white"}}>
 <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}>
 <View style={{flex:1,minWidth:0,flexDirection:"row",gap:8,alignItems:"center"}}>
 <Text numberOfLines={1} style={{fontSize:desktop?21:18,fontWeight:"800",letterSpacing:-.5,color:theme.ink,flexShrink:1}}>{day+1}일차 일정</Text>
 <Badge label={dday} tone="green"/>
 </View>
 <TossPressable accessibilityLabel="여행 수정" onPress={edit} style={{padding:7,borderRadius:10}}><Icon name="edit-2" size={16} color={theme.inkSub}/></TossPressable>
 {!desktop&&<TossPressable accessibilityLabel={index===2?"일정표 접기":"일정표 펼치기"} onPress={()=>snap(index===2?0:2)} style={{padding:7,borderRadius:10,backgroundColor:theme.greenSoft}}><Icon name={index===2?"chevrons-down":"chevrons-up"} size={18} color={theme.green}/></TossPressable>}
 </View>
 {desktop&&<Text style={{fontSize:12,color:theme.inkSub}}>{subtitle}</Text>}
 {!desktop&&index===0&&<Text style={{fontSize:12,color:theme.inkSub}}>{day+1}일차 · {trip.days[day].items.length}개 일정 · 위로 올려 일정 보기</Text>}
 </View>;
 const map=<View style={{flex:1,minWidth:0,minHeight:0,overflow:"hidden",backgroundColor:"#e6eee9"}}>
 <RouteMap key={reload} stops={route} center={center} zoom={pin?16:centers[trip.name]?13:9} day={day} tint={color} focus={pin?trip.days[day].items.indexOf(item)+1:0}/>
 <View pointerEvents="box-none" style={{position:"absolute",top:16,left:16,right:56,flexDirection:"row",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
 <TossPressable accessibilityLabel="전체 동선 보기" onPress={()=>{reset();L(v=>v+1)}} style={{backgroundColor:"white",borderRadius:14,paddingHorizontal:14,paddingVertical:11,gap:7,flexDirection:"row",alignItems:"center",...floatShadow,maxWidth:"65%"}}>
 <Icon name="maximize" size={15} color={color}/><Text numberOfLines={1} style={{fontSize:13,fontWeight:"700",color:theme.ink}}>{pin?"전체 동선":trip.name+" · "+(day+1)+"일차"}</Text></TossPressable>
 <View style={{flexDirection:"row",alignItems:"center",backgroundColor:"white",borderRadius:14,...floatShadow}}>
 {[-1,1].map(dir=><TossPressable key={dir} accessibilityLabel={dir<0?"이전 일차":"다음 일차"} onPress={()=>changeDay((day+dir+trip.days.length)%trip.days.length)} style={{padding:12}}><Icon name={dir<0?"chevron-left":"chevron-right"} size={17} color={color}/></TossPressable>)}
 </View></View>
 {desktop&&<View pointerEvents="none" style={{position:"absolute",left:16,bottom:30,backgroundColor:"#ffffffee",paddingHorizontal:14,paddingVertical:10,borderRadius:12,flexDirection:"row",alignItems:"center",gap:8,...floatShadow}}><View style={{width:8,height:8,borderRadius:4,backgroundColor:color}}/><Text style={{fontSize:12,fontWeight:"600",color:theme.inkSub}}>{day+1}일차 · {route.length}곳 표시 · 점선은 방문 순서</Text></View>}
 </View>;
 const content=<ScrollView ref={scroll} style={{flex:1,minHeight:0}} contentContainerStyle={{paddingHorizontal:20,paddingBottom:28}} showsVerticalScrollIndicator={true}>{children}</ScrollView>;

 if(!showMap)return <View style={{flex:1,backgroundColor:theme.bg,minHeight:0}}>
 <View style={{flex:1,width:"100%",maxWidth:760,alignSelf:"center",minHeight:0}}>
 <View style={{backgroundColor:"white",borderBottomLeftRadius:desktop?24:0,borderBottomRightRadius:desktop?24:0,overflow:"hidden"}}>{toolbar}</View>
 <ScrollView ref={scroll} style={{flex:1,minHeight:0}} contentContainerStyle={{paddingHorizontal:desktop?0:16,paddingVertical:16,paddingBottom:28}} showsVerticalScrollIndicator={true}>{children}</ScrollView>
 {footer&&<View style={{paddingHorizontal:desktop?0:16,paddingBottom:16,paddingTop:8,backgroundColor:theme.bg}}>{footer}</View>}
 </View>
 </View>;
 if(desktop)return <View style={{flex:1,minHeight:0}}>
 <View style={{flex:1,minHeight:0,flexDirection:"row"}}>
 <View style={{width:width>=1200?400:360,backgroundColor:"white",borderRightWidth:1,borderColor:theme.line}}>
 {toolbar}{content}{footer&&<View style={{paddingHorizontal:20,paddingVertical:14,borderTopWidth:1,borderColor:theme.line,backgroundColor:"white"}}>{footer}</View>}
 </View>{map}
 </View></View>;
 return <View style={{flex:1,overflow:"hidden"}}>
 {map}
 <Animated.View style={{height:size,flexShrink:0,backgroundColor:"white",borderTopLeftRadius:26,borderTopRightRadius:26,overflow:"hidden",boxShadow:"0 -6px 24px #1234261a",marginTop:-20}}>
 <Grip {...{start,move,end,step}}/>{info}{index!==0&&toolbar}{index!==0&&content}{index!==0&&footer&&<View style={{paddingHorizontal:20,paddingVertical:12,borderTopWidth:1,borderColor:theme.line,backgroundColor:"white"}}>{footer}</View>}
 </Animated.View>
 </View>
}
