import React,{useMemo} from 'react'
import {WebView} from 'react-native-webview'
export default function RouteView({html,onPick}){
 const source=useMemo(()=>({html}),[html])
 return <WebView originWhitelist={['*']} source={source} style={{flex:1}} nestedScrollEnabled scrollEnabled={false}
 onMessage={e=>{try{const msg=JSON.parse(e.nativeEvent.data);if(msg.type==='soyo-pin')onPick?.(msg.p)}catch{}}}/>
}
