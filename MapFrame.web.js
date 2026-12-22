import React from 'react'
import MapProvider from './MapProvider'
export default function MapFrame({url,lat,lng,zoom,trip}){
 return <MapProvider trip={trip} center={[lat,lng]} zoom={zoom}>
 <iframe src={url} title="여행지 상세 지도" style={{width:'100%',height:'100%',border:0}}/>
 </MapProvider>
}
