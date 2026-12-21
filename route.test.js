const test=require('node:test')
const assert=require('node:assert/strict')
const {createInitialState}=require('./seed')
const {routeFor,tint,locationOf}=require('./route')
test('preserve original order and separate days',()=>{
 const [g,h]=createInitialState().destinations
 for(const trip of [g,h]){
  for(const day of [0,1])assert.equal(routeFor(trip,day).length,3)
 }
 assert.deepEqual(routeFor(g,0).map(x=>x.n),[2,4,5])
 assert.deepEqual(routeFor(g,1).map(x=>x.n),[2,3,5])
 assert.notEqual(tint(0),tint(1))
})
test('new, edited and deleted positions',()=>{
 const trip={name:'여행',days:[{items:[]}]}
 const items=trip.days[0].items
 assert.equal(routeFor(trip,0).length,0)
 items.push({place:'A',position:[35,127]},{place:'B'},{place:'C',position:[36,128]})
 assert.deepEqual(routeFor(trip,0).map(x=>x.n),[1,3])
 items[1].position=[34,128]
 assert.deepEqual(routeFor(JSON.parse(JSON.stringify(trip)),0).map(x=>x.n),[1,2,3])
 items.reverse()
 assert.deepEqual(routeFor(trip,0)[0].p,[36,128])
 items[1].position=null
 items.shift()
 assert.deepEqual(routeFor(trip,0).map(x=>x.n),[2])
 assert.equal(locationOf({name:'구례'},{place:'사성암',position:null}),undefined)
})
