/* eslint-disable react-hooks/refs -- 네이티브 WebView가 같은 HTML 객체 참조를 유지해야 카메라만 바뀐 렌더에서 지도가 새로고침되지 않는다. */
import React,{useRef} from 'react'
import {WebView} from 'react-native-webview'
export default function RouteView({html,onPick,onSelect,keepCamera,nonCameraKey}){
 const cached=useRef(null)
 if(!cached.current || (!(keepCamera && cached.current.key===nonCameraKey) && cached.current.source.html!==html))cached.current={key:nonCameraKey,source:{html}}
 const source=cached.current.source
 return <WebView originWhitelist={['*']} source={source} style={{flex:1}} nestedScrollEnabled scrollEnabled={false}
 onMessage={e=>{try{const msg=JSON.parse(e.nativeEvent.data);if(msg.type==='soyo-pin')onPick?.(msg.p);else if(msg.type==='soyo-select')onSelect?.(msg.value)}catch{}}}/>
}
