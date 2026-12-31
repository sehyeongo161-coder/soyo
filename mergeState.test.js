const test=require("node:test"),assert=require("node:assert/strict");
const {createInitialState}=require("./seed");
const {syncStatePlaces,total}=require("./model");
const {validateState,repairState}=require("./backup");
const {syncPayload,readPayload}=require("./syncLogic");
const {mergeStates}=require("./mergeState");
const copy=x=>JSON.parse(JSON.stringify(x));
const start=()=>{const s=syncStatePlaces(createInitialState());s.destinations[0].ledger.day1=[{id:"c1",title:"점심",amount:100}];return s};
const three=()=>{const base=start();return [base,copy(base),copy(base)]};
test("a shared featured trip survives independent edits and clears on deletion",()=>{
 const [b,l,r]=three();
 const id=b.destinations[1].id;
 r.featuredTripId=id;
 l.destinations[1].name="여행 이름 변경";
 const pinned=mergeStates(b,l,r);
 assert.equal(pinned.clashes,0);
 assert.equal(pinned.state.featuredTripId,id);
 assert.equal(pinned.state.destinations[1].name,"여행 이름 변경");
 const deleted={...b,destinations:b.destinations.filter(t=>t.id!==id)};
 for(const [local,remote] of [[deleted,r],[r,deleted]]){
  const {state}=mergeStates(b,local,remote);
  assert.equal(state.featuredTripId,null);
  assert.equal(state.destinations.some(t=>t.id===id),false);
 }
});
test("a single featured trip wins concurrent selections and explicit unpin propagates",()=>{
 const [b,l,r]=three();
 l.featuredTripId=l.destinations[1].id;
 r.featuredTripId=r.destinations[2].id;
 const {state,clashes}=mergeStates(b,l,r);
 assert.equal(clashes,1);
 assert.equal(state.featuredTripId,l.featuredTripId);
 const cleared=mergeStates(l,{...l,dailyPhotos:{}},readPayload(syncPayload({...l,featuredTripId:null})));
 assert.equal(cleared.state.featuredTripId,null);
 assert.deepEqual(cleared.state.dailyPhotos,{});
});
test("edits to different trips, items and fields are all kept",()=>{
 const [b,l,r]=three();
 l.destinations[0].notes="휴대폰";r.destinations[1].notes="PC";
 l.destinations[0].days[0].items[0].completed=true;r.destinations[0].days[0].items[0].memo="표 예매";
 l.destinations[0].checklist.push({id:"l",text:"우산",checked:false});r.destinations[0].checklist.push({id:"r",text:"충전기",checked:false});
 r.destinations[0].ledger.day1.push({id:"c2",title:"커피",amount:50});
 const {state,clashes}=mergeStates(b,l,r);
 assert.equal(clashes,0);
 assert.equal(state.destinations[0].notes,"휴대폰");assert.equal(state.destinations[1].notes,"PC");
 assert.equal(state.destinations[0].days[0].items[0].completed,true);assert.equal(state.destinations[0].days[0].items[0].memo,"표 예매");
 assert.deepEqual(state.destinations[0].checklist.slice(-2).map(x=>x.id).sort(),["l","r"]);
 assert.equal(total(state.destinations[0]),150);validateState(state);
});
test("deletes propagate, but an edited record survives a delete on the other device",()=>{
 const [b,l,r]=three();
 const gone=b.destinations[2].id,edited=b.destinations[3].id;
 l.destinations=l.destinations.filter(t=>t.id!==gone&&t.id!==edited);
 r.destinations.find(t=>t.id===edited).notes="수정";
 const ids=mergeStates(b,l,r).state.destinations.map(t=>t.id);
 assert.equal(ids.includes(gone),false);assert.equal(ids.includes(edited),true);
});
test("same value edited twice uses this device, and coupled place fields never mix",()=>{
 const [b,l,r]=three();
 Object.assign(l.destinations[0].days[0].items[0],{place:"A",address:"a",position:[35,127]});
 Object.assign(r.destinations[0].days[0].items[0],{place:"B",position:[36,128]});
 const {state,clashes}=mergeStates(b,l,r),x=state.destinations[0].days[0].items[0];
 assert.equal(clashes,1);assert.deepEqual([x.place,x.address,x.position],["A","a",[35,127]]);
});
test("reordering on one device keeps an item added on the other",()=>{
 const [b,l,r]=three();
 l.destinations[0].days[0].items.reverse();
 r.destinations[0].days[0].items.push({id:"new",place:"추가",type:"관광"});
 const ids=mergeStates(b,l,r).state.destinations[0].days[0].items.map(x=>x.id);
 assert.deepEqual(ids.filter(x=>x!=="new"),l.destinations[0].days[0].items.map(x=>x.id));assert(ids.includes("new"));
});
test("footprints merge additions and removals, and merging twice changes nothing",()=>{
 const [b,l,r]=three();
 b.visitedCities=["가","나"];l.visitedCities=["가","나","다"];r.visitedCities=["나","라"];
 r.visitedCityMeta={"라":{visits:[{id:"v",date:"2026-01-01"}]}};
 const {state}=mergeStates(b,l,r);
 assert.deepEqual([...state.visitedCities].sort(),["나","다","라"]);
 assert.equal(syncPayload(mergeStates(r,state,r).state),syncPayload(state));
 assert.equal(syncPayload(mergeStates(b,state,r).state),syncPayload(state));
});
test("removing different last trips on both devices never leaves an empty list",()=>{
 const [b,l,r]=three();
 for(const s of [b,l,r])s.destinations=s.destinations.slice(0,2);
 l.destinations.pop();r.destinations.shift();
 assert.equal(mergeStates(b,l,r).state.destinations.length,1);
});
test("repair leaves healthy data untouched and salvages damaged data",()=>{
 const good=start();assert.equal(repairState(good),good);
 const bad=copy(good),t=bad.destinations[0];
 t.ledger.day1=[null,{id:"ok",title:{x:1},amount:"abc"},{id:"c",title:"밥",amount:7}];
 t.checklist=[{id:"a",text:{b:1}},3];t.days[0].items.push({place:"x",sourceLink:"javascript:alert(1)",time:{}});
 t.candidates.places=[null,{id:"p",name:"곳",memo:[{}]}];t.basic.departure={};bad.destinations.push(null,copy(good.destinations[1]));
 const fixed=readPayload(JSON.stringify({...bad,version:8}),bad.selectedId);
 assert.equal(total(fixed.destinations[0]),7);
 assert.equal(fixed.destinations[0].days[0].items.at(-1).sourceLink,"");
 assert.equal(fixed.destinations[0].checklist[0].text,"");
 assert.equal(fixed.destinations.length,good.destinations.length+1);
 syncStatePlaces(fixed);
 assert.throws(()=>validateState(repairState({version:7,destinations:[]})));
});

test("mutual final deletions report a conflict and preserve the viewing trip",()=>{
 const b=start();b.destinations=b.destinations.slice(0,2);
 const l=copy(b),r=copy(b);
 l.destinations=b.destinations.slice(0,1);r.destinations=b.destinations.slice(1);
 l.selectedId=l.destinations[0].id;
 const result=mergeStates(b,l,r);
 assert.ok(result.clashes>0);assert.deepEqual(result.state.destinations,l.destinations);
 assert.equal(result.state.selectedId,l.selectedId);
});
test("tab merge retains concurrent photos and current selection",()=>{
 const [b,l,r]=three();l.destinations[0].photos=[{id:'new-photo'}];
 r.destinations[0].name='renamed';r.selectedId=r.destinations[1].id;
 const {state}=mergeStates(b,l,r);
 assert.equal(state.selectedId,l.selectedId);assert.equal(state.destinations[0].name,'renamed');
 assert.deepEqual(state.destinations[0].photos,[{id:'new-photo'}]);
});

test("deleting the last visit in a city does not resurrect when partner adds another visit", () => {
  const [b, l, r] = three();
  b.visitedCities = ["전남:구례군"];
  b.visitedCityMeta = { "전남:구례군": { visits: [{ id: "x", date: "2024-01-01" }] } };
  l.visitedCities = [];
  l.visitedCityMeta = {};
  r.visitedCities = ["전남:구례군"];
  r.visitedCityMeta = { "전남:구례군": { visits: [{ id: "x", date: "2024-01-01" }, { id: "y", date: "2024-05-01" }] } };
  const { state } = mergeStates(b, l, r);
  assert.deepEqual(state.visitedCityMeta["전남:구례군"].visits.map(v => v.id), ["y"]);
  assert.ok(state.visitedCities.includes("전남:구례군"));
});

test("concurrent daily photo owner reassignments never duplicate the same photo id", () => {
  const [b, l, r] = three();
  b.dailyPhotos = { "2026-05-01": { id: "p1", note: "hi" } };
  l.dailyPhotos = { "2026-05-01/세현": { id: "p1", note: "hi" } };
  r.dailyPhotos = { "2026-05-01/장금": { id: "p1", note: "hi" } };
  const { state, clashes } = mergeStates(b, l, r);
  assert.equal(clashes, 1);
  assert.deepEqual(Object.keys(state.dailyPhotos), ["2026-05-01/세현"]);
});

test("moving a daily photo to together preserves concurrent note/place edits and prevents losing displaced photos", () => {
  // 1) 한 기기에서 함께로 옮기고 다른 기기에서 메모·장소를 고치면 둘 다 유지된다.
  const [b, l, r] = three();
  b.dailyPhotos = { "2026-05-01/세현": { id: "s1", note: "old", place: "서울" } };
  l.dailyPhotos = { "2026-05-01/함께": { id: "s1", note: "old", place: "서울" } };
  r.dailyPhotos = { "2026-05-01/세현": { id: "s1", note: "new", place: "성수동" } };
  const movedAndEdited = mergeStates(b, l, r);
  assert.deepEqual(movedAndEdited.state.dailyPhotos, {
    "2026-05-01/함께": { id: "s1", note: "new", place: "성수동" },
  });

  // 2) 서로 다른 두 사진을 동시에 함께 슬롯으로 옮기면 탈락한 사진이 원래 슬롯에 보존된다.
  const [b2, l2, r2] = three();
  b2.dailyPhotos = {
    "2026-05-01/세현": { id: "s1", note: "a" },
    "2026-05-01": { id: "u1", note: "b" },
  };
  l2.dailyPhotos = { "2026-05-01/함께": { id: "s1", note: "a" }, "2026-05-01": { id: "u1", note: "b" } };
  r2.dailyPhotos = { "2026-05-01/세현": { id: "s1", note: "a" }, "2026-05-01/함께": { id: "u1", note: "b" } };
  const bothMoved = mergeStates(b2, l2, r2);
  assert.equal(bothMoved.state.dailyPhotos["2026-05-01/함께"].id, "s1");
  assert.equal(bothMoved.state.dailyPhotos["2026-05-01"].id, "u1");
});

const SLOT = "2026-05-01/세현", MOVED = "2026-05-01/함께";
const photoMerge = (b, l, r) => {
  const [base, local, remote] = three();
  base.dailyPhotos = b; local.dailyPhotos = l; remote.dailyPhotos = r;
  const before = JSON.stringify([base, local, remote]);
  const result = mergeStates(base, local, remote);
  assert.equal(JSON.stringify([base, local, remote]), before);
  return [result.state.dailyPhotos, result.clashes];
};
const original = { id: "p1", note: "old" }, edited = { id: "p2", note: "old", editOf: "p1" };

test("an edited photo keeps a concurrent note change from either device", () => {
  const b = { [SLOT]: original }, e = { [SLOT]: edited }, n = { [SLOT]: { id: "p1", note: "new" } };
  for (const [l, r] of [[e, n], [n, e]])
    assert.deepEqual(photoMerge(b, l, r), [{ [SLOT]: { id: "p2", note: "new", editOf: "p1" } }, 0]);
});

test("an edited photo follows a concurrent move without being duplicated", () => {
  const b = { [SLOT]: original }, e = { [SLOT]: edited };
  for (const note of ["old", "new"]) {
    const m = { [MOVED]: { id: "p1", note } };
    for (const [l, r] of [[e, m], [m, e]])
      assert.deepEqual(photoMerge(b, l, r), [{ [MOVED]: { id: "p2", note, editOf: "p1" } }, 0]);
  }
  // 옮기면서 그대로 두고, 편집한 쪽이 메모도 고친 경우
  const en = { [SLOT]: { ...edited, note: "new" } }, m = { [MOVED]: original };
  for (const [l, r] of [[en, m], [m, en]])
    assert.deepEqual(photoMerge(b, l, r), [{ [MOVED]: { id: "p2", note: "new", editOf: "p1" } }, 0]);
});

test("two edits of the same photo keep this device's version as one clash", () => {
  const other = { id: "p3", note: "old", editOf: "p1" };
  assert.deepEqual(photoMerge({ [SLOT]: original }, { [SLOT]: edited }, { [SLOT]: other }), [{ [SLOT]: edited }, 1]);
});

test("a replaced photo never takes the previous photo's note", () => {
  const replaced = { [SLOT]: { id: "p9", note: "" } };
  const noted = { [SLOT]: { id: "p1", note: "new" } };
  assert.deepEqual(photoMerge({ [SLOT]: original }, replaced, noted), [replaced, 1]);
  // 상대가 새로 올린 사진은 메모를 섞지 않고 같은 칸에 따로 남긴다.
  assert.deepEqual(photoMerge({ [SLOT]: original }, noted, replaced), [{ ...noted, [SLOT + "/p9"]: replaced[SLOT] }, 0]);
});

test("editOf dropped by an older app is restored when it moves an edited photo", () => {
  const b = { [SLOT]: edited }, moved = { [MOVED]: { id: "p2", note: "old" } };
  const noted = { [SLOT]: { ...edited, note: "new" } };
  for (const [l, r] of [[noted, moved], [moved, noted]])
    assert.deepEqual(photoMerge(b, l, r), [{ [MOVED]: { id: "p2", note: "new", editOf: "p1" } }, 0]);
});

test("a displaced remote move never overwrites a new local photo in its original slot", () => {
  const [b, l, r] = three();
  b.dailyPhotos = { "2026-05-01": { id: "u1", note: "b" } };
  // 이 기기: 원래 슬롯과 함께 슬롯에 새 사진을 담음. 다른 기기: u1을 함께로 옮김.
  l.dailyPhotos = { "2026-05-01": { id: "new1", note: "새 사진" }, "2026-05-01/함께": { id: "new2", note: "함께" } };
  r.dailyPhotos = { "2026-05-01/함께": { id: "u1", note: "b" } };
  const { state, clashes } = mergeStates(b, l, r);
  assert.ok(clashes > 0);
  assert.deepEqual(state.dailyPhotos, l.dailyPhotos);
});

test("moving the same daily photo on both devices keeps note and place edits from each", () => {
  for (const remoteSlot of ["2026-05-01/장금", "2026-05-01/함께"]) {
    const [b, l, r] = three();
    b.dailyPhotos = { "2026-05-01": { id: "p1", note: "old", place: "서울" } };
    l.dailyPhotos = { "2026-05-01/함께": { id: "p1", note: "새 메모", place: "서울" } };
    r.dailyPhotos = { [remoteSlot]: { id: "p1", note: "old", place: "성수동" } };
    const { state } = mergeStates(b, l, r);
    assert.deepEqual(state.dailyPhotos, { "2026-05-01/함께": { id: "p1", note: "새 메모", place: "성수동" } });
  }
});

test("moving a daily photo from together to a person merges concurrent note and place edits", () => {
  // 1) 로컬에서 함께 -> 세현으로 이동, 원격에서 함께의 note/place 수정
  const [b1, l1, r1] = three();
  b1.dailyPhotos = { "2026-05-01/함께": { id: "t1", note: "old", place: "서울" } };
  l1.dailyPhotos = { "2026-05-01/세현": { id: "t1", note: "old", place: "서울" } };
  r1.dailyPhotos = { "2026-05-01/함께": { id: "t1", note: "원격 메모", place: "연남동" } };
  const localMoved = mergeStates(b1, l1, r1);
  assert.equal(localMoved.clashes, 0);
  assert.deepEqual(localMoved.state.dailyPhotos, {
    "2026-05-01/세현": { id: "t1", note: "원격 메모", place: "연남동" },
  });

  // 2) 원격에서 함께 -> 장금으로 이동, 로컬에서 함께의 note/place 수정
  const [b2, l2, r2] = three();
  b2.dailyPhotos = { "2026-05-01/함께": { id: "t1", note: "old", place: "서울" } };
  l2.dailyPhotos = { "2026-05-01/함께": { id: "t1", note: "로컬 메모", place: "망원동" } };
  r2.dailyPhotos = { "2026-05-01/장금": { id: "t1", note: "old", place: "서울" } };
  const remoteMoved = mergeStates(b2, l2, r2);
  assert.equal(remoteMoved.clashes, 0);
  assert.deepEqual(remoteMoved.state.dailyPhotos, {
    "2026-05-01/장금": { id: "t1", note: "로컬 메모", place: "망원동" },
  });
});

test("divergent moves from together to different owners keep local slot and merge independent edits without duplicating id", () => {
  const [b, l, r] = three();
  b.dailyPhotos = { "2026-05-01/함께": { id: "t1", note: "old", place: "서울" } };
  l.dailyPhotos = { "2026-05-01/세현": { id: "t1", note: "세현 메모", place: "서울" } };
  r.dailyPhotos = { "2026-05-01/장금": { id: "t1", note: "old", place: "부산 광안리" } };
  const { state, clashes } = mergeStates(b, l, r);
  assert.ok(clashes >= 1);
  assert.deepEqual(state.dailyPhotos, {
    "2026-05-01/세현": { id: "t1", note: "세현 메모", place: "부산 광안리" },
  });
});

test("when a remote move from together collides at the target slot, remote edits merge into the remaining original slot", () => {
  const [b, l, r] = three();
  b.dailyPhotos = { "2026-05-01/함께": { id: "t1", note: "old", place: "서울" } };
  // 로컬: 함께의 메모를 고치고, 세현 슬롯에는 새 사진(p2)을 올림.
  l.dailyPhotos = {
    "2026-05-01/함께": { id: "t1", note: "로컬 메모", place: "서울" },
    "2026-05-01/세현": { id: "p2", note: "세현 새 사진" },
  };
  // 원격: t1을 함께 -> 세현으로 옮기면서 장소를 수정함.
  r.dailyPhotos = {
    "2026-05-01/세현": { id: "t1", note: "old", place: "성수동 카페" },
  };
  const { state, clashes } = mergeStates(b, l, r);
  assert.ok(clashes >= 1);
  assert.deepEqual(state.dailyPhotos, {
    "2026-05-01/함께": { id: "t1", note: "로컬 메모", place: "성수동 카페" },
    "2026-05-01/세현": { id: "p2", note: "세현 새 사진" },
  });
});

test("two devices filling the same daily slot keep both photos, and the other device converges", () => {
  const day = "2026-05-01", slot = day + "/함께", X = { id: "x1", note: "A" }, Y = { id: "y1", note: "B" };
  const run = (base, local, remote) => {
    const [b, l, r] = three();
    b.dailyPhotos = base; l.dailyPhotos = local; r.dailyPhotos = remote;
    const { state, clashes, movedPhotos } = mergeStates(b, l, r);
    return { photos: state.dailyPhotos, clashes, movedPhotos };
  };
  const second = slot + "/y1", both = { [slot]: X, [second]: Y };
  assert.deepEqual(run({}, { [slot]: X }, { [slot]: Y }), { photos: both, clashes: 0, movedPhotos: 1 });
  // 둘 다 같은 사진을 서로 다른 새 사진으로 바꿔도 새 사진은 모두 남는다.
  assert.deepEqual(run({ [slot]: { id: "old", note: "" } }, { [slot]: X }, { [slot]: Y }).photos, both);
  // 밀려난 기기가 그사이 편집해도 두 사진이 모두 남는다.
  const edited = { id: "y2", note: "B2", editOf: "y1" };
  assert.deepEqual(run({ [slot]: Y }, { [slot]: edited }, both).photos, { [slot]: X, [second]: edited });
  // 다른 칸이 모두 차 있어도 올린 칸에 두 장이 남는다.
  const U = { id: "u1", note: "" }, solo = day + "/세현";
  assert.deepEqual(run({ [day]: U }, { [day]: U, [solo]: X }, { [day]: U, [solo]: Y }).photos, { [day]: U, [solo]: X, [solo + "/y1"]: Y });
  // 지운 사진이나 일부러 바꾼 사진은 되살리지 않는다.
  assert.deepEqual(run({ [slot]: Y }, {}, { [slot]: Y }).photos, {});
  assert.deepEqual(run({ [slot]: Y }, { [slot]: X }, { [slot]: { ...Y, note: "수정" } }).photos, { [slot]: X });
});

test("moving one photo to the same slot on both devices does not report a false clash", () => {
  const [b, l, r] = three();
  b.dailyPhotos = { "2026-05-01": { id: "p1", note: "old" } };
  l.dailyPhotos = { "2026-05-01/함께": { id: "p2", editOf: "p1", note: "old" } };
  r.dailyPhotos = { "2026-05-01/함께": { id: "p1", note: "new" } };
  const { state, clashes } = mergeStates(b, l, r);
  assert.equal(clashes, 0);
  assert.deepEqual(state.dailyPhotos, { "2026-05-01/함께": { id: "p2", editOf: "p1", note: "new" } });
});

test("a photo added where the partner moved another one stays in that slot", () => {
  const day = "2026-05-01", Y = { id: "y1", note: "" }, P = { id: "p1", note: "" }, X = { id: "x1", note: "" };
  const [b, l, r] = three();
  b.dailyPhotos = { [day]: Y, [day + "/세현"]: P };
  l.dailyPhotos = { [day]: Y, [day + "/장금"]: P };
  r.dailyPhotos = { [day]: Y, [day + "/장금"]: X, [day + "/함께"]: P };
  assert.deepEqual(mergeStates(b, l, r).state.dailyPhotos, { [day]: Y, [day + "/장금"]: P, [day + "/장금/x1"]: X });
});

test("deleting a photo wins over a move that changed nothing else, but not over a note edit or a replacement", () => {
  const day = "2026-05-01", slot = day + "/세현", X = { id: "x1", note: "A" }, Y = { id: "y1", note: "B" }, Z = { id: "z1", note: "" };
  const run = (base, local, remote) => {
    const [b, l, r] = three();
    b.dailyPhotos = base; l.dailyPhotos = local; r.dailyPhotos = remote;
    return mergeStates(b, l, r).state.dailyPhotos;
  };
  // 충돌로 자리가 바뀐 사진을 원래 기기에서 지우면 되살아나지 않는다.
  assert.deepEqual(run({ [slot]: Y }, {}, { [slot]: X, [day]: Y }), { [slot]: X });
  assert.deepEqual(run({ [slot]: Y }, { [slot]: X, [day]: Y }, {}), { [slot]: X });
  const noted = { ...Y, note: "수정" };
  assert.deepEqual(run({ [slot]: Y }, {}, { [day]: noted }), { [day]: noted });
  assert.deepEqual(run({ [slot]: Y }, { [slot]: Z }, { [day]: Y }), { [slot]: Z, [day]: Y });
});

test("a moved photo survives when both its old and new slots receive new photos", () => {
  const day = "2026-05-01", solo = day + "/세현", other = day + "/장금", P = { id: "p1", note: "old" }, X = { id: "x1", note: "" }, Z = { id: "z1", note: "" };
  const [b, l, r] = three();
  b.dailyPhotos = { [solo]: P };
  l.dailyPhotos = { [solo]: { ...P, note: "새 메모" }, [other]: X };
  r.dailyPhotos = { [solo]: Z, [other]: P };
  const photos = Object.values(mergeStates(b, l, r).state.dailyPhotos);
  assert.deepEqual(photos.map(p => p.id).sort(), ["p1", "x1", "z1"]);
  assert.equal(photos.find(p => p.id === "p1").note, "새 메모");
});

test("a deleted photo stays deleted when the slot it was moved to is taken", () => {
  const day = "2026-05-01", B = { id: "b1", note: "" }, A = { id: "a1", note: "" };
  const run = (base, local, remote) => {
    const [b, l, r] = three();
    b.dailyPhotos = base; l.dailyPhotos = local; r.dailyPhotos = remote;
    return mergeStates(b, l, r).state.dailyPhotos;
  };
  const base = { [day + "/함께"]: B }, deleted = { [day + "/세현"]: A }, moved = { [day + "/세현"]: B };
  assert.deepEqual(run(base, deleted, moved), { [day + "/세현"]: A });
  assert.deepEqual(run(base, moved, deleted), { [day + "/세현"]: A });
  // 옮기면서 메모도 고쳤으면 고친 기록을 남긴다.
  const noted = run(base, deleted, { [day + "/세현"]: { ...B, note: "수정" } });
  assert.deepEqual(Object.values(noted).map(p => p.id).sort(), ["a1", "b1"]);
});

const said=(id,at)=>({id,by:"장금",text:"댓글 "+id,at});
const slot="2026-05-01/세현";
const talk=(...list)=>({...start(),dailyPhotos:{[slot]:{id:"p1",note:""}},...(list.length?{photoComments:{p1:list}}:{})});
// 어느 기기에서 합쳐도 같아야 한다.
const both=(b,l,r)=>{
 const a=mergeStates(b,l,r),z=mergeStates(b,r,l);
 assert.equal(a.clashes,0);
 assert.deepEqual(a.state.photoComments,z.state.photoComments);
 assert.deepEqual(a.state.dailyPhotos,z.state.dailyPhotos);
 return a.state;
};

test("comments from both devices are kept and deletions are respected",()=>{
 const x=said("x",1),y=said("y",3),z=said("z",2);
 assert.deepEqual(both(talk(),talk(y),talk(z)).photoComments,{p1:[z,y]});
 assert.deepEqual(both(talk(x),talk(),talk(x,y)).photoComments,{p1:[y]});
 assert.equal("photoComments" in both(talk(x),talk(),talk(x)),false);
});

test("deleting or replacing a photo drops its comments, and reviving it brings them back",()=>{
 const x=said("x",1),y=said("y",2),base=talk(x);
 const deleted={...start(),dailyPhotos:{}};
 const removed=both(base,deleted,talk(x,y));
 assert.deepEqual(removed.dailyPhotos,{});
 assert.equal("photoComments" in removed,false);
 const edited={...talk(x,y),dailyPhotos:{[slot]:{id:"p1",note:"고침"}}};
 assert.deepEqual(both(base,deleted,edited).photoComments,{p1:[x,y]});
 const replaced={...start(),dailyPhotos:{[slot]:{id:"p9",note:""}}};
 assert.equal("photoComments" in both(base,replaced,talk(x,y)),false);
});

test("comments survive photo ids that match built-in object names", () => {
  const [b, l, r] = three();
  b.dailyPhotos = l.dailyPhotos = r.dailyPhotos = { "2026-05-01/세현": { id: "constructor", note: "" } };
  l.photoComments = { constructor: [{ id: "c1", by: "세현", text: "hi", at: 1 }] };
  assert.deepEqual(mergeStates(b, l, r).state.photoComments, l.photoComments);
});

test("moving an item keeps a simultaneous edit from the other device exactly once", () => {
  const [b, l, r] = three();
  const days = l.destinations[0].days;
  const item = days[0].items.shift();
  days[1].items.push({ ...item, time: "16:33" });
  r.destinations[0].days[0].items[0].memo = "changed";
  for (const [a, z] of [[l, r], [r, l]]) {
    const { state, clashes } = mergeStates(b, a, z);
    const merged = state.destinations[0].days;
    assert.equal(clashes, 0);
    assert.equal(merged.flatMap(d => d.items).filter(x => x.id === item.id).length, 1);
    assert.deepEqual(merged[1].items.at(-1), { ...item, time: "16:33", memo: "changed" });
  }
});

test("simultaneous moves prefer the local day and merge edits", () => {
  const [b, l, r] = three();
  for (const version of [b, l, r]) version.destinations[0].days.push({ items: [] });
  const local = l.destinations[0].days, remote = r.destinations[0].days;
  const item = local[0].items.shift();
  local[1].items.push(item);
  remote[2].items.push({ ...remote[0].items.shift(), memo: "changed" });
  const { state, clashes } = mergeStates(b, l, r);
  const days = state.destinations[0].days;
  assert.equal(clashes, 1);
  assert.equal(days[2].items.length, 0);
  assert.deepEqual(days[1].items.at(-1), { ...item, memo: "changed" });
});

test("한쪽이 카드 사진을 고르고 다른 쪽이 메모를 고치면 둘 다 남는다", () => {
  const [b] = three();
  b.destinations[0].candidates = { places: [{ id: "a", name: "장소", memo: "" }] };
  const l = copy(b), r = copy(b);
  l.destinations[0].candidates.places[0].cover = "file:abc";
  r.destinations[0].candidates.places[0].memo = "메모";
  for (const [local, remote] of [[l, r], [r, l]]) {
    const { state, clashes } = mergeStates(b, local, remote);
    const place = state.destinations[0].candidates.places[0];
    assert.equal(clashes, 0);
    assert.deepEqual([place.cover, place.memo], ["file:abc", "메모"]);
  }
});
