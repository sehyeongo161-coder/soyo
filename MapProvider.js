import React from "react";
import GoogleMap from "./GoogleMap";
import NaverMap from "./NaverMap";
const {isOverseasTrip}=require("./model");
export default function MapProvider({trip,children,...props}){
 const Map=isOverseasTrip(trip)?GoogleMap:NaverMap;
 return <Map {...props}>{children}</Map>;
}
