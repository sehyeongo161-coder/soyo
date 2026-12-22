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
import RouteMap from "./RouteMap";
import { centers } from "./Explore";
import { theme, floatShadow, TossPressable, AppIcon as Icon } from "./ui";

const { locationOf, routeFor, tint } = require("./route");
export { locationOf };

function Grip({ start, move, end, step, label }) {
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
        aria-label={label}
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


export default function MapHome({trip,day,changeDay,focus,reset,children,scroll,toolbar,footer,showMap=true,mode="일정",scrollInfo,scrollEnabled=true}){
 const {width,height:viewportHeight}=useWindowDimensions(), desktop=width>=900;
 const [index,I]=useState(1),[reload,L]=useState(0);
 const [size]=useState(()=>new Animated.Value(360));
 const current=useRef(360),startAt=useRef(360),activeStep=useRef(1);
 const viewport=useRef(null);
 const measureViewport=()=>viewport.current?.measureInWindow((x,y,w,h)=>{if(scrollInfo)Object.assign(scrollInfo.current,{top:y,height:h})});
 const available=Math.max(200,viewportHeight-60);
 const stops=useMemo(()=>[96,Math.min(available-24,Math.max(240,Math.round(available*.52))),Math.max(160,available-24)],[available]);
 useEffect(()=>{const l=size.addListener(({value})=>current.current=value);return ()=>size.removeListener(l)},[size]);
 const snap=useCallback(i=>{activeStep.current=i;I(i);Animated.timing(size,{toValue:stops[i],duration:220,useNativeDriver:false}).start()},[size,stops]);
 useEffect(()=>{size.stopAnimation();size.setValue(stops[activeStep.current])},[size,stops,width]);
 useEffect(()=>{scroll.current?.scrollTo({y:0,animated:false})},[day,mode,scroll]);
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
 const info=<View style={{paddingHorizontal:24,paddingBottom:14,backgroundColor:"white"}}>
 <TossPressable accessibilityLabel={mode+" 펼치기"} onPress={()=>snap(1)} style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",minHeight:48,gap:12}}>
 <View style={{gap:5,flex:1}}><Text style={{fontSize:18,fontWeight:"700",letterSpacing:-.5,color:theme.ink}}>{mode==="준비물"?"준비물":(day+1)+"일차 "+mode}</Text>
 <Text style={{fontSize:12,color:theme.inkSub}}>{mode==="일정"?trip.days[day].items.length+"개 일정":mode==="준비물"?trip.checklist.length+"개 준비물":(trip.ledger["day"+(day+1)]||[]).length+"개 지출"} · 위로 올려서 보기</Text></View>
 <Icon name="chevron-up" size={19} color={theme.inkSub}/>
 </TossPressable></View>;
 const map=<View style={{flex:1,minWidth:0,minHeight:0,overflow:"hidden",backgroundColor:"#e6eee9"}}>
 <RouteMap key={reload} stops={route} center={center} zoom={pin?16:centers[trip.name]?13:9} day={day} tint={color} focus={pin?trip.days[day].items.indexOf(item)+1:0}/>
 <View pointerEvents="box-none" style={{position:"absolute",top:20,left:20,right:56,flexDirection:"row",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
 <TossPressable accessibilityLabel="전체 동선 보기" onPress={()=>{reset();L(v=>v+1)}} style={{backgroundColor:"white",borderRadius:14,paddingHorizontal:14,paddingVertical:13,gap:7,flexDirection:"row",alignItems:"center",...floatShadow,maxWidth:"65%"}}>
 <Icon name="maximize" size={15} color={theme.inkSub}/><Text numberOfLines={1} style={{fontSize:13,fontWeight:"700",color:theme.ink}}>{pin?"전체 동선":trip.name+" · "+(day+1)+"일차"}</Text></TossPressable>
 <View style={{flexDirection:"row",alignItems:"center",backgroundColor:"white",borderRadius:14,...floatShadow}}>
 {[-1,1].map(dir=><TossPressable key={dir} accessibilityLabel={dir<0?"이전 일차":"다음 일차"} onPress={()=>changeDay((day+dir+trip.days.length)%trip.days.length)} style={{padding:14}}><Icon name={dir<0?"chevron-left":"chevron-right"} size={17} color={theme.inkSub}/></TossPressable>)}
 </View></View>
 {desktop&&<View pointerEvents="none" style={{position:"absolute",left:16,bottom:30,backgroundColor:"#ffffffee",paddingHorizontal:14,paddingVertical:10,borderRadius:12,flexDirection:"row",alignItems:"center",gap:8,...floatShadow}}><View style={{width:8,height:8,borderRadius:4,backgroundColor:color}}/><Text style={{fontSize:12,fontWeight:"600",color:theme.inkSub}}>{day+1}일차 · {route.length}곳 표시 · 점선은 방문 순서</Text></View>}
 </View>;
 const content=(full=false)=><View ref={viewport} onLayout={measureViewport} style={{flex:1,minHeight:0}}>
 <ScrollView ref={scroll} scrollEnabled={scrollEnabled} style={{flex:1,minHeight:0}} scrollEventThrottle={16}
 onScroll={e=>{if(scrollInfo)Object.assign(scrollInfo.current,{offset:e.nativeEvent.contentOffset.y,height:e.nativeEvent.layoutMeasurement.height})}}
 onContentSizeChange={(w,h)=>{if(scrollInfo)scrollInfo.current.contentHeight=h}}
 contentContainerStyle={full?{paddingHorizontal:desktop?32:16,paddingVertical:16,paddingBottom:28}:{paddingHorizontal:20,paddingBottom:24}}
 showsVerticalScrollIndicator={true}>{children}</ScrollView></View>;

 if(!showMap)return <View style={{flex:1,backgroundColor:theme.bg,minHeight:0}}>
 <View style={{flex:1,width:"100%",minHeight:0}}>
 <View style={{backgroundColor:"white",borderBottomLeftRadius:desktop?24:0,borderBottomRightRadius:desktop?24:0,overflow:"hidden"}}>{toolbar}</View>
 {content(true)}
 {footer&&<View style={{paddingHorizontal:desktop?32:16,paddingBottom:16,paddingTop:8,backgroundColor:theme.bg}}>{footer}</View>}
 </View>
 </View>;
 if(desktop)return <View style={{flex:1,minHeight:0}}>
 <View style={{flex:1,minHeight:0,flexDirection:"row"}}>
 <View style={{width:width>=1200?392:352,backgroundColor:"white",borderRightWidth:1,borderColor:theme.line}}>
 {toolbar}{content()}{footer&&<View style={{paddingHorizontal:24,paddingVertical:16,backgroundColor:"white"}}>{footer}</View>}
 </View>{map}
 </View></View>;
 return <View style={{flex:1,overflow:"hidden"}}>
 {map}
 <Animated.View style={{height:size,flexShrink:0,backgroundColor:"white",borderTopLeftRadius:24,borderTopRightRadius:24,overflow:"hidden",...floatShadow}}>
 <Grip {...{start,move,end,step}} label={mode+" 패널 높이 조절"}/>{index===0?info:toolbar}{index!==0&&content()}{index!==0&&footer&&<View style={{paddingHorizontal:24,paddingTop:10,paddingBottom:16,backgroundColor:"white"}}>{footer}</View>}
 </Animated.View>
 </View>
}
