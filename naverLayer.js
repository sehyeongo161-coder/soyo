const {valid}=require('./route')
function drawNaver(m,root,{center,zoom,stops=[],focus,tint='#49B838',initialPin,pick},onPick){
 const point=p=>new m.LatLng(p[0],p[1])
 const selected=stops.find(s=>s.n===focus)
 const map=new m.Map(root,{center:point(selected?.p||initialPin||stops[0]?.p||center),zoom:selected?16:zoom,zoomControl:true,zoomControlOptions:{position:m.Position.RIGHT_CENTER}})
 const handlers=[],layers=[]
 function listen(target,type,fn){handlers.push(m.Event.addListener(target,type,fn))}
 const path=stops.map(s=>point(s.p))
 if(path.length>1)layers.push(new m.Polyline({map,path,strokeColor:tint,strokeWeight:4,strokeStyle:'shortdash',strokeOpacity:0.95}))
 function fit(){
 if(selected||pick||root.clientHeight<125||!stops.length)return
 const ys=stops.map(s=>s.p[0]),xs=stops.map(s=>s.p[1])
 const sw=[Math.min(...ys),Math.min(...xs)],ne=[Math.max(...ys),Math.max(...xs)]
 if(sw[0]===ne[0]&&sw[1]===ne[1]){map.setCenter(point(sw));map.setZoom(15)}
 else map.fitBounds(new m.LatLngBounds(point(sw),point(ne)),{top:76,right:65,bottom:55,left:45})
 }
 function marker(position,n,highlight){
 const el=document.createElement('div')
 el.textContent=String(n)
 el.style.cssText='display:grid;place-items:center;width:32px;height:32px;box-sizing:border-box;border:3px solid white;border-radius:50%;color:white;font:bold 15px system-ui;box-shadow:0 2px 6px #1236;background:'+tint
 if(highlight)el.style.outline='3px solid #ffbf60'
 const pin=new m.Marker({map,position,icon:{content:el,anchor:new m.Point(16,16)}})
 layers.push(pin)
 return pin
 }
 const popup=new m.InfoWindow({content:' ',borderWidth:0,pixelOffset:new m.Point(0,-6)})
 stops.forEach((s,i)=>{
 const pin=marker(path[i],s.n,s===selected)
 const show=()=>{const label=document.createElement('div');label.textContent=s.title;label.style.cssText='padding:10px 14px;font:600 14px system-ui;color:#1f3b1b;max-width:210px';popup.setContent(label);popup.open(map,pin)}
 listen(pin,'click',show)
 if(s===selected)show()
 })
 let draft=initialPin?marker(point(initialPin),'+',true):null
 listen(map,'click',e=>{
 popup.close()
 if(!pick||!e.coord)return
 const p=[e.coord.lat(),e.coord.lng()]
 if(!valid(p))return
 if(draft)draft.setPosition(e.coord)
 else draft=marker(e.coord,'+',true)
 onPick(p)
 })
 let timer
 // setSize writes pixel dimensions on the SDK root. Observe its flexible parent
 // so a sheet resize still reaches the map after those inline dimensions change.
 const host=root.parentElement||root
 const observer=new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{if(host.clientHeight&&host.clientWidth){map.setSize(new m.Size(host.clientWidth,host.clientHeight));if(selected)map.setCenter(point(selected.p));else fit()}},120)})
 observer.observe(host)
 fit()
 return ()=>{observer.disconnect();clearTimeout(timer);handlers.forEach(h=>m.Event.removeListener(h));popup.close();layers.forEach(l=>l.setMap(null));map.destroy?.()}
}
module.exports={drawNaver}
