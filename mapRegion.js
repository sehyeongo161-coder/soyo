const {isOverseasTrip}=require("./model");
const {valid}=require("./route");
function centerFor(trip,stops,centers){
 if(valid(stops?.[0]?.p))return stops[0].p;
 const city=Object.keys(centers).sort((a,b)=>b.length-a.length).find(k=>
   trip.name===k||trip.name?.startsWith(k+" ")||trip.name?.startsWith(k+"시"));
 return centers[city]||centers[trip.province]||(isOverseasTrip(trip)?[20,0]:[36.3,127.8]);
}
function mapLink(trip,query){
 return (isOverseasTrip(trip)?"https://www.google.com/maps/search/?api=1&query=":"https://map.naver.com/p/search/")+encodeURIComponent(query);
}
module.exports={centerFor,mapLink};
