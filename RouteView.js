/* eslint-disable react-hooks/refs -- 네이티브 WebView가 같은 HTML 객체 참조를 유지해야 카메라만 바뀐 렌더에서 지도가 새로고침되지 않는다. */
import React,{useRef} from 'react'
import {WebView} from 'react-native-webview'
export default function RouteView({html,onPick,onSelect,onViewport,keepCamera,nonCameraKey}){
 const cached=useRef(null)
 const previous=cached.current
 // 지도 안에서 바뀐 선택은 캐시된 HTML에 반영되지 않는다. 목록 재선택과 전체 보기는 같은 HTML도 다시 적용한다.
 if(!previous || previous.key!==nonCameraKey || (!keepCamera && (previous.kept || previous.source.html!==html))){
  cached.current={key:nonCameraKey,source:{html},kept:!!keepCamera,version:(previous?.version||0)+1}
 }else if(keepCamera){
  previous.kept=true
 }
 const {source,version}=cached.current
 return <WebView key={version} originWhitelist={['*']} source={source} style={{flex:1}} nestedScrollEnabled scrollEnabled={false}
 onMessage={e=>{try{const msg=JSON.parse(e.nativeEvent.data);if(msg.type==='soyo-viewport')onViewport?.(msg.value);else if(msg.type==='soyo-pin')onPick?.(msg.p);else if(msg.type==='soyo-select')onSelect?.(msg.value)}catch{}}}/>
}
