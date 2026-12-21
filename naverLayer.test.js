const test=require('node:test')
const assert=require('node:assert/strict')
const {drawNaver}=require('./naverLayer')
const {routeFor}=require('./route')
const {createInitialState}=require('./seed')
test('NAVER map adapter with a simulated SDK',()=>{
 const markers=[],lines=[],listeners=[]
 global.document={createElement:()=>({style:{}})}
 global.ResizeObserver=class{observe(){}disconnect(){}}
 class ObjectMock{constructor(o){this.o=o} setMap(){} close(){} fitBounds(){}}
 const m={Map:ObjectMock,Marker:class extends ObjectMock{constructor(o){super(o);markers.push(o)}},Polyline:class extends ObjectMock{constructor(o){super(o);lines.push(o)}},InfoWindow:ObjectMock,LatLng:class{constructor(a,b){this.lat=()=>a;this.lng=()=>b}},Point:ObjectMock,LatLngBounds:ObjectMock,Position:{RIGHT_CENTER:1},Event:{addListener:(target,type,fn)=>{listeners.push(fn);return fn},removeListener:h=>listeners.splice(listeners.indexOf(h),1)}}
 const stops=routeFor(createInitialState().destinations[0],0)
 const root={clientHeight:300}
 const dispose=drawNaver(m,root,{center:[35,127],zoom:10,stops})
 assert.deepEqual(markers.map(p=>p.icon.content.textContent),['2','4','5'])
 assert.deepEqual(lines[0].path.map(p=>[p.lat(),p.lng()]),stops.map(s=>s.p))
 dispose();assert.equal(listeners.length,0)
 let picked
 const clear=drawNaver(m,root,{center:[35,127],zoom:10,pick:true},p=>picked=p)
 listeners[0]({coord:new m.LatLng(35.1,127.1)})
 assert.deepEqual(picked,[35.1,127.1]);clear()
})
