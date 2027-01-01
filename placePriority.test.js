const test = require("node:test");
const assert = require("node:assert/strict");
const {searchContext, localQuery, nearFirst} = require("./placePriority");
const jeonju = [35.815, 127.153];
const seoul = [37.579, 126.98];
const trip = {province:"전북",municipality:"군산시",days:[{items:[]},{items:[{position:jeonju}]}]};

test("domestic search follows the current map instead of the trip city", () => {
  const here = searchContext(trip,0,{center:jeonju,zoom:14});
  assert.equal(localQuery("한옥마을",here.area),"전주 한옥마을");
  assert.equal(searchContext(trip,0,{center:seoul,zoom:11}).area,"서울");
  assert.equal(searchContext(trip,0,{center:[37.39,127.25],zoom:13}).area,"경기 광주시");
  assert.equal(searchContext(trip,0,{center:[35.16,126.85],zoom:13}).area,"광주");
  assert.equal(searchContext(trip,0,{center:[33.5,126.52],zoom:13}).area,"제주시");
});

test("a hidden domestic map uses the day's route or the municipality", () => {
  assert.equal(searchContext(trip,0).area,"군산");
  assert.equal(searchContext(trip,1).area,"전주");
  assert.deepEqual(searchContext(trip,0,{center:seoul,zoom:6,moved:true}),{});
  assert.equal(searchContext(trip,0,{center:[0,0],zoom:15}).area,"");
});

test("overseas bias uses the map then today's route then the trip, never a Korean area prefix", () => {
  const tokyo = [35.68,139.76], osaka = [34.69,135.5];
  const overseas = {scope:"overseas",province:"일본",name:"도쿄",days:[{items:[{position:tokyo}]},{items:[]}]};
  const here = searchContext(overseas,0,{center:osaka,zoom:14,moved:true});
  assert.deepEqual(here,{label:"지도 중심",center:osaka,radius:2500});
  assert.equal(searchContext(overseas,0,{center:osaka,zoom:18}).radius,1000);
  assert.equal(searchContext(overseas,0,{center:osaka,zoom:8,moved:true}).radius,50000);
  assert.deepEqual(searchContext(overseas,0,{center:osaka,zoom:4,moved:true}),{global:true});
  assert.deepEqual(searchContext(overseas,0).center,tokyo);
  assert.deepEqual(searchContext(overseas,1),{label:"여행지"});
});

test("explicit cities and long search terms stay unchanged", () => {
  for(const q of ["서울 한옥마을","전주한옥마을","한옥마을 부산","강남구 카페","경기도 광주시","가".repeat(99)])
    assert.equal(localQuery(q,"전주"),q);
  for(const q of ["스시","고양이 카페","한옥마을 입구"]) assert.equal(localQuery(q,"전주"),"전주 "+q);
});

test("nearby matches win without losing unlocated places or changing the original array", () => {
  const input=[{position:seoul},{position:jeonju},{},{position:[35.816,127.152]}];
  assert.deepEqual(nearFirst(input,jeonju,"한옥마을"),[input[1],input[3],input[0],input[2]]);
  assert.equal(nearFirst(input,jeonju,"서울 한옥마을"),input);
  assert.equal(nearFirst(input,jeonju,""),input);
  assert.equal(nearFirst(input,null,"한옥마을"),input);
});
