import React from 'react'
import {WebView} from 'react-native-webview'
export default function MapFrame({url}) {
 return <WebView source={{uri:url}} style={{flex:1}} nestedScrollEnabled startInLoadingState />
}
