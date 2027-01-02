const presets={
 '구례/사성암':[35.18017,127.48085],'구례/화엄사':[35.25796,127.49807],
 '구례/섬진강 대나무숲길':[35.186338,127.465253],'구례/쌍산재':[35.215743,127.498031],
 '구례/천은사 상생의 길':[35.2735,127.4765],'구례/구례5일시장·로컬 상점':[35.210152,127.470081],
 '하동/쌍계사':[35.23056,127.64593],'하동/화개장터':[35.188624,127.624224],
 '하동/하동송림공원':[35.06101,127.75319],'하동/하동야생차박물관':[35.22775,127.64269],
 '하동/최참판댁·박경리문학관':[35.155909,127.688408],'하동/평사리 들판·동정호':[35.146091,127.68689]
}
function valid(p){return Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<85&&Math.abs(p[1])<=180}
function locationOf(trip,item){
 if(!item)return
 if(item.position===null)return
 return valid(item.position)?item.position:presets[trip.name+'/'+item.place?.trim()]
}
function routeFor(trip,day){
 return trip.days[day].items.map((x,i)=>({n:i+1,p:locationOf(trip,x),type:x.type,title:[x.time,x.place].filter(Boolean).join('  ')})).filter(s=>s.p)
}
const between=(p,south,north,west,east)=>p[0]>=south&&p[0]<=north&&p[1]>=west&&p[1]<=east
const onJeju=p=>between(p,33,33.65,126,127.05)
const onUlleung=p=>between(p,37.4,37.6,130.7,131.95)
function straightKm(a,b){
 const rad=d=>d*Math.PI/180
 const h=Math.sin(rad(b[0]-a[0])/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(rad(b[1]-a[1])/2)**2
 return 12742*Math.asin(Math.min(1,Math.sqrt(h)))
}
// 직선거리로 어림잡은 값이라 여행 기록에는 저장하지 않는다. 해외 여부는 model.js와 서로 불러오지 않도록 넘겨받는다.
function estimateTransfer(trip,from,to,{overseas=false}={}){
 const a=locationOf(trip,from),b=locationOf(trip,to)
 if(!valid(a)||!valid(b))return null
 const km=straightKm(a,b)
 // 섬을 드나들거나 아주 먼 길은 자동차 시간이 뜻이 없어 거리만 알린다.
 if(onJeju(a)!==onJeju(b)||onUlleung(a)!==onUlleung(b)||km>500||(overseas&&km>100))return{km,mode:null,minutes:null}
 const mode=km<=2?'도보':'자동차'
 return{km,mode,minutes:transferMinutes(km,mode)}
}
// 노선이나 시간표가 필요한 교통수단은 직접 입력한다.
function transferMinutes(km,mode){
 if(!Number.isFinite(km)||km<0)return null
 let raw
 if(mode==='도보'||mode==='자전거')raw=km*1.3/(mode==='도보'?4.5:15)*60
 else if(mode==='자동차'||mode==='택시')raw=km*1.4/(km<10?25:km<50?45:75)*60
 else return null
 const minutes=raw>30?Math.round(raw/5)*5:Math.max(1,Math.round(raw))
 return minutes<=1440?minutes:null
}
function formatDistance(km){
 const meters=Math.max(10,Math.round(km*100)*10)
 if(meters<1000)return meters+'m'
 return (km<10?Number(km.toFixed(1)):Math.round(km))+'km'
}
const tint=d=>['#196B62','#AB4F30','#67598C','#226B86','#A33C57'][d%5]
module.exports={estimateTransfer,transferMinutes,formatDistance,routeFor,locationOf,valid,tint,straightKm}
