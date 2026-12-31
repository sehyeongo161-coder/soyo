const test = require("node:test"), assert = require("node:assert/strict");
const { GOOGLE_PHOTO_MONTHLY_LIMIT, photoMonth, nextPhotoMonth, photoUseTotal, ownPhotoUse, photoUsed, setPhotoUse, cleanPhotoUse } = require("./googlePhotoUse");
const { create, placePhotoPath, googlePlaceKey, googlePlaceId, setGooglePlace, applyPhotoRecord, candidateFields, saveCandidate, savedPlaces, appendItineraryItem, syncScheduledPlaces } = require("./model");
const { repairState } = require("./backup");
const { mergeStates } = require("./mergeState");
const { isPristine, syncPayload, readPayload } = require("./syncLogic");
const { createInitialState } = require("./seed");
const { syncStatePlaces } = require("./model");
const { normalizeGooglePlace } = require("./placeResult");

const ID = "ChIJraeA2rarQjQRPBBjyR3RxKw";
const stateOf = (...destinations) => ({ version: 7, selectedId: destinations[0].id, destinations });
// 사진 1장을 본 것처럼 이 기기 값을 1 올린다.
const addPhotoUse = (state, tripId, deviceId, month) => setPhotoUse(state, tripId, deviceId, month, ownPhotoUse(state, deviceId, month) + 1);
const overseas = () => ({ ...create("타이베이", "대만", 1), scope: "overseas", candidates: {} });

test("photo month follows US Pacific time", () => {
  assert.equal(photoMonth(new Date("2026-01-01T07:59:59Z")), "2025-12");
  assert.equal(photoMonth(new Date("2026-01-01T08:00:00Z")), "2026-01");
  assert.equal(photoMonth(new Date("2026-03-01T07:59:59Z")), "2026-02");
  assert.equal(photoMonth(new Date("2026-04-01T06:59:59Z")), "2026-03");
  assert.equal(photoMonth(new Date("2026-04-01T07:00:00Z")), "2026-04");
  assert.equal(photoMonth(new Date("2026-11-01T06:59:59Z")), "2026-10");
  assert.equal(photoMonth(new Date("2026-11-01T07:00:00Z")), "2026-11");
  assert.equal(photoMonth(new Date("2026-12-01T07:59:59Z")), "2026-11");
  assert.equal(photoMonth(new Date("2026-12-15T12:00:00Z")), "2026-12");
  assert.equal(nextPhotoMonth("2026-12"), 1);
  assert.equal(nextPhotoMonth("2026-09"), 10);
  assert.equal(GOOGLE_PHOTO_MONTHLY_LIMIT, 950);
});

test("counts add per device, drop old months and sum over trips", () => {
  const a = { ...overseas(), googlePhotos: { "2026-11": { old: 5 } } }, b = { ...overseas(), googlePhotos: { "2026-12": { x: 2 } } };
  let state = stateOf(a, b);
  state = addPhotoUse(state, a.id, "me", "2026-12");
  state = addPhotoUse(state, a.id, "me", "2026-12");
  assert.deepEqual(state.destinations[0].googlePhotos, { "2026-12": { me: 2 } });
  assert.equal(state.destinations[1], b);
  assert.equal(photoUseTotal(state, "2026-12"), 4);
  assert.equal(photoUseTotal(state, "2026-11"), 0);
  assert.equal(addPhotoUse(state, "gone", "me", "2026-12"), state);
});

test("repair keeps only well formed counts and place numbers", () => {
  assert.equal(cleanPhotoUse({ "2026-13": { a: 1 }, "2026-12": { A: 1, b: 0, c: 1.5, d: "2" } }), undefined);
  const trip = { ...overseas(), googlePhotos: { "2026-12": { ab1: 3, bad_: 1 }, nope: {} },
    candidates: { places: [{ id: "p", name: "A", googlePlace: { id: ID, key: "A||" } }, { id: "q", name: "B", googlePlace: { id: "short", key: "B|" } }, { id: "r", name: "C", googlePlace: "x" }] } };
  const fixed = repairState(stateOf(trip)).destinations[0];
  assert.deepEqual(fixed.googlePhotos, { "2026-12": { ab1: 3 } });
  assert.deepEqual(fixed.candidates.places.map(x => x.googlePlace), [{ id: ID, key: "A||" }, undefined, undefined]);
  assert.equal("googlePhotos" in repairState(stateOf({ ...overseas(), googlePhotos: [] })).destinations[0], false);
  const good = repairState(stateOf({ ...overseas(), googlePhotos: { "2026-12": { ab1: 3 } } }));
  assert.equal(repairState(good), good);
});

test("counts from two devices merge without clashes and survive the sync payload", () => {
  const base = stateOf(overseas()), id = base.destinations[0].id;
  for (const start of [base, addPhotoUse(base, id, "a", "2026-12")]) {
    const merged = mergeStates(start, addPhotoUse(start, id, "a", "2026-12"), addPhotoUse(start, id, "b", "2026-12"));
    assert.equal(merged.clashes, 0);
    assert.equal(photoUseTotal(merged.state, "2026-12"), photoUseTotal(start, "2026-12") + 2);
  }
  const counted = addPhotoUse(base, id, "a", "2026-12");
  const saved = { ...counted, destinations: counted.destinations.map(t => ({ ...t, candidates: { places: [{ id: "p", name: "A", googlePlace: { id: ID, key: "A||" } }] } })) };
  const back = readPayload(syncPayload(saved), id).destinations[0];
  assert.deepEqual(back.googlePhotos, { "2026-12": { a: 1 } });
  assert.deepEqual(back.candidates.places[0].googlePlace, { id: ID, key: "A||" });
});

test("saving a place number never overrides the other device's rename or mixes two numbers", () => {
  const trip = { ...overseas(), candidates: { places: [{ id: "p", name: "A" }] } };
  const base = stateOf(trip);
  const local = stateOf(setGooglePlace(trip, "places:p", { id: ID, key: googlePlaceKey(trip, { name: "A" }) }));
  const remote = stateOf({ ...trip, candidates: { places: [{ id: "p", name: "B" }] } });
  const merged = mergeStates(base, local, remote);
  assert.equal(merged.clashes, 0);
  const place = merged.state.destinations[0].candidates.places[0];
  assert.equal(place.name, "B");
  assert.equal(googlePlaceId(trip, place), "");
  const other = stateOf(setGooglePlace(trip, "places:p", { id: ID + "2", key: "A||" }));
  const both = mergeStates(base, local, other);
  assert.equal(both.clashes, 0);
  assert.deepEqual(both.state.destinations[0].candidates.places[0].googlePlace, { id: ID, key: googlePlaceKey(trip, { name: "A" }) });
});

test("viewing photos keeps a sample trip pristine", () => {
  const sample = syncStatePlaces(createInitialState({}));
  const [first, ...rest] = sample.destinations;
  const place = savedPlaces(first)[0];
  const viewed = addPhotoUse({ ...sample, destinations: [setGooglePlace(first, place.savedPlaceKey, { id: ID, key: googlePlaceKey(place) }), ...rest] }, first.id, "a", "2026-12");
  assert.notEqual(viewed.destinations[0], first);
  assert.equal(isPristine(viewed), true);
});

test("photo path sends the place number only while name and position still match", () => {
  const trip = overseas(), place = { name: " 타이베이101 ", position: [25.034, 121.5645] };
  const saved = { ...place, googlePlace: { id: ID, key: googlePlaceKey(trip, place) } };
  const params = p => new URL(placePhotoPath(trip, p), "https://example.org").searchParams;
  assert.equal(params(saved).get("placeId"), ID);
  assert.equal(params(saved).get("q"), "타이베이101");
  assert.equal(params({ ...saved, name: "용산사" }).has("placeId"), false);
  assert.equal(params({ ...saved, position: [25.035, 121.5645] }).has("placeId"), false);
  assert.equal(params(place).has("placeId"), false);
});

test("places added from a search keep their place number", () => {
  const found = normalizeGooglePlace({ id: ID, displayName: { text: "타이베이101" }, location: { latitude: 25.034, longitude: 121.5645 } });
  const fields = candidateFields(found), trip = overseas();
  assert.equal(googlePlaceId(trip, fields), ID);
  assert.equal("googlePlace" in candidateFields(normalizeGooglePlace({ displayName: { text: "A" } }, 3)), false);
  const direct = savedPlaces({ candidates: saveCandidate(trip, fields) })[0];
  assert.equal(googlePlaceId(trip, direct), ID);
  assert.equal(googlePlaceId(trip, candidateFields(direct)), ID);
  const scheduled = syncScheduledPlaces({ ...trip, days: appendItineraryItem(trip.days.map(d => ({ ...d, items: [] })), 0, { ...fields, id: "i" }) });
  assert.equal(googlePlaceId(trip, savedPlaces(scheduled)[0]), ID);
});

test("setting a place number changes one saved place only when needed", () => {
  const trip = { ...overseas(), candidates: { places: [{ id: "p", name: "A" }, { id: "q", name: "B" }] } };
  const next = setGooglePlace(trip, "places:p", { id: ID, key: googlePlaceKey(trip, { name: "A" }) });
  assert.equal(next.candidates.places[1], trip.candidates.places[1]);
  assert.equal(setGooglePlace(next, "places:p", { id: ID, key: "A||" }), next);
  assert.equal(setGooglePlace(next, "places:p", { id: ID + "2", key: "other||" }), next);
  assert.equal(setGooglePlace(trip, "places:none", { id: ID, key: "A||" }), trip);
});

test("a deleted trip or place stays deleted when the other side only changed photo data", () => {
  const trip = { ...overseas(), candidates: { places: [{ id: "p", name: "A" }] } }, keep = overseas();
  const base = stateOf(trip, keep);
  const viewed = addPhotoUse(stateOf(setGooglePlace(trip, "places:p", { id: ID, key: googlePlaceKey(trip, { name: "A" }) }), keep), trip.id, "a", "2026-12");
  const removedTrip = stateOf(keep);
  const removedPlace = stateOf({ ...trip, candidates: { places: [] } }, keep);
  for (const [local, remote] of [[removedTrip, viewed], [viewed, removedTrip]]) {
    const merged = mergeStates(base, local, remote);
    assert.deepEqual(merged.state.destinations.map(t => t.id), [keep.id]);
    assert.equal(merged.clashes, 0);
  }
  for (const [local, remote] of [[removedPlace, viewed], [viewed, removedPlace]])
    assert.deepEqual(mergeStates(base, local, remote).state.destinations[0].candidates.places, []);
  const edited = stateOf({ ...viewed.destinations[0], name: "새 이름" }, keep);
  assert.equal(mergeStates(base, removedTrip, edited).state.destinations.length, 2);
  const memo = stateOf({ ...trip, candidates: { places: [{ ...viewed.destinations[0].candidates.places[0], memo: "메모" }] } }, keep);
  assert.equal(mergeStates(base, removedPlace, memo).state.destinations[0].candidates.places[0].memo, "메모");
});

test("two tabs keep the larger count of this device and only the latest month", () => {
  const trip = overseas(), base = stateOf({ ...trip, googlePhotos: { "2026-11": { a: 9 } } });
  const one = stateOf({ ...trip, googlePhotos: { "2026-12": { a: 2 } } }), two = stateOf({ ...trip, googlePhotos: { "2026-12": { a: 3, b: 1 } } });
  for (const [local, remote] of [[one, two], [two, one]]) {
    const merged = mergeStates(base, local, remote);
    assert.equal(merged.clashes, 0);
    assert.deepEqual(merged.state.destinations[0].googlePhotos, { "2026-12": { a: 3, b: 1 } });
  }
  const old = stateOf({ ...trip, googlePhotos: { "2026-11": { a: 50 } } });
  assert.deepEqual(mergeStates(base, old, one).state.destinations[0].googlePhotos, { "2026-12": { a: 2 } });
  const without = stateOf({ ...trip, notes: "x" });
  assert.deepEqual(mergeStates(base, without, one).state.destinations[0].googlePhotos, { "2026-12": { a: 2 } });
});

test("this device's count survives a deleted trip and resets with the month", () => {
  const a = overseas(), b = { ...overseas(), googlePhotos: { "2026-12": { other: 4 } } };
  const stored = { month: "2026-12", count: 7 };
  const state = stateOf(b);
  assert.equal(ownPhotoUse(state, "me", "2026-12", stored), 7);
  assert.equal(photoUsed(state, "me", "2026-12", stored), 11);
  const next = setPhotoUse(state, b.id, "me", "2026-12", 8);
  assert.deepEqual(next.destinations[0].googlePhotos, { "2026-12": { other: 4, me: 8 } });
  const spread = setPhotoUse(stateOf(a, next.destinations[0]), a.id, "me", "2026-12", 9);
  assert.equal(ownPhotoUse(spread, "me", "2026-12"), 9);
  assert.equal(setPhotoUse(spread, a.id, "me", "2026-12", 2), spread);
  assert.equal(ownPhotoUse(spread, "me", "2027-01", stored), 0);
  const january = setPhotoUse(spread, a.id, "me", "2027-01", 1);
  assert.deepEqual(january.destinations[0].googlePhotos, { "2027-01": { me: 1 } });
  assert.equal(setPhotoUse(january, a.id, "me", "2026-12", 20), january);
});

test("a queued photo record saves the count and the place number together", () => {
  const trip = { ...overseas(), candidates: { places: [{ id: "p", name: "A" }] } };
  const googlePlace = { id: ID, key: googlePlaceKey(trip, { name: "A" }) };
  const record = { tripId: trip.id, savedPlaceKey: "places:p", googlePlace, use: { deviceId: "me", month: "2026-12", own: 1 } };
  const next = applyPhotoRecord(stateOf(trip), record);
  assert.deepEqual(next.destinations[0].googlePhotos, { "2026-12": { me: 1 } });
  assert.deepEqual(next.destinations[0].candidates.places[0].googlePlace, googlePlace);
  assert.equal(applyPhotoRecord(next, record), next);
});

test("a place without a position belongs to its travel area", () => {
  const taipei = overseas(), tokyo = { ...create("도쿄", "일본", 1), scope: "overseas" };
  const place = { name: "역" };
  const saved = { ...place, googlePlace: { id: ID, key: googlePlaceKey(taipei, place) } };
  assert.equal(googlePlaceId(taipei, saved), ID);
  assert.equal(googlePlaceId(tokyo, saved), "");
  const pinned = { name: "역", position: [25, 121] };
  assert.equal(googlePlaceKey(taipei, pinned), googlePlaceKey(tokyo, pinned));
  assert.equal("googlePlace" in candidateFields(normalizeGooglePlace({ id: ID, displayName: { text: "역" } })), false);
});
