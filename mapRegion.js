const {isOverseasTrip}=require("./model");
const {valid,locationOf}=require("./route");
function centerFor(trip,stops,centers){
 if(valid(stops?.[0]?.p))return stops[0].p;
 const city=Object.keys(centers).sort((a,b)=>b.length-a.length).find(k=>
   trip.name===k||trip.name?.startsWith(k+" ")||trip.name?.startsWith(k+"시"));
 return centers[city]||centers[trip.province]||(isOverseasTrip(trip)?[20,0]:[36.3,127.8]);
}
function mapLink(trip,query){
 return (isOverseasTrip(trip)?"https://www.google.com/maps/search/?api=1&query=":"https://map.naver.com/p/search/")+encodeURIComponent(query);
}
// iOS 네이버 지도의 자동차 경로. 안내를 바로 시작하지 않고 경로를 먼저 보여 준다. 출발지는 앱에서 현재 위치를 사용한다.
function naverDirections(trip, place, appName) {
 return naverAppLink(trip, place, appName, true);
}
function naverAppLink(trip, place, appName, directions = false) {
 if (!trip || !place || !appName || isOverseasTrip(trip)) return null;
 const name = (place.place || place.name || "").trim();
 const address = (place.address || "").trim();
 const pos = locationOf(trip, place);
 const app = encodeURIComponent(appName);
 if (valid(pos) && pos[0] >= 31.43 && pos[0] <= 44.35 && pos[1] >= 122.37 && pos[1] <= 132) {
   const label = name || address;
   if (!directions) {
     return label ? `nmap://place?lat=${pos[0]}&lng=${pos[1]}&name=${encodeURIComponent(label)}&appname=${app}` : null;
   }
   return `nmap://route/car?dlat=${pos[0]}&dlng=${pos[1]}` +
     (label ? "&dname=" + encodeURIComponent(label) : "") + "&appname=" + app;
 }
 const query = [name, address].filter(Boolean).join(" ");
 return query ? "nmap://search?query=" + encodeURIComponent(query) + "&appname=" + app : null;
}
function egoNaverLink(url, userAgent) {
 if (!/Windows NT/i.test(userAgent)) return null;
 try {
   const u = new URL(url);
   if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port ||
       !/^(?:(?:[a-z0-9-]+\.)*(?:map|place)\.naver\.com|naver\.me)$/.test(u.hostname)) return null;
   return "soyo-naver://open/?url=" + encodeURIComponent("https://" + u.host + u.pathname + u.search + u.hash);
 } catch { return null; }
}
module.exports={centerFor,mapLink,naverDirections,naverAppLink,egoNaverLink};
