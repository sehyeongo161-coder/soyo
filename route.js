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
const tint=d=>['#49B838','#E67E35','#5B5BD6','#1689C6','#C24372'][d%5]
module.exports={routeFor,locationOf,valid,tint}
