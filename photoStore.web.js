import { getApps } from "firebase/app";
import { getFirestore, doc, getDocFromServer, onSnapshot, runTransaction, writeBatch, serverTimestamp, Bytes } from "firebase/firestore";
const { readTakenAt, readExifGps, readPhotoMetadata, formatReversePlace, tripPlaceForDate, photoDateOf, fitSize, removalJob, nextStep, withTakenAt } = require("./photos");
const { normalizeRotation, rotatedSize, hasPhotoEdit, computeCropPixels } = require("./photoEdit");
const { makeId } = require("./seed");

export const PHOTOS_SUPPORTED = true;
export const NO_UPLOADS = { pending: 0, error: "" };
// 사진 한 장이 문서 하나다. 목록에서는 작은 사진만 받도록 나눠 둔다. 규칙은 firestore.photos.rules.example.
const COLLECTIONS = { full: "soyo_photos_v1", thumb: "soyo_photo_thumbs_v1" };
const FULL_EDGE = 1600, THUMB_EDGE = 480;
// 서버 규칙은 60만 바이트까지 받는다. 촬영 시각을 넣을 자리를 남긴다.
const MAX_FULL_BYTES = 600000 - 500, MAX_THUMB_BYTES = 90000;

// ---- 이 기기 보관함(IndexedDB) ----
// files: "사진번호:크기" → ArrayBuffer, jobs: 아직 공동 저장소에 반영하지 못한 추가·삭제
let opening = null;
function openDb() {
  opening ||= new Promise((resolve, reject) => {
    const request = indexedDB.open("soyo.photos.v1", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("files");
      request.result.createObjectStore("jobs", { keyPath: "id" });
    };
    request.onsuccess = () => {
      const db = request.result;
      // 직접 닫으면 onclose가 오지 않으므로 다음에 다시 열게 한다.
      db.onversionchange = () => { opening = null; db.close(); };
      db.onclose = () => { opening = null; };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch((error) => { opening = null; throw error; });
  return opening;
}
async function withDb(mode, work) {
  const start = async () => (await openDb()).transaction(["files", "jobs"], mode);
  // 휴대폰이 쉬는 동안 보관함 연결을 끊었으면 한 번 다시 연다.
  const tx = await start().catch((error) => {
    if (error?.name !== "InvalidStateError") throw error;
    opening = null;
    return start();
  });
  return new Promise((resolve, reject) => {
    let result;
    tx.oncomplete = () => resolve(result?.result);
    // 요청이 실패한 순간에는 tx.error가 비어 있어, 저장 공간 부족을 알아보려면 요청의 오류를 봐야 한다.
    tx.onerror = (event) => reject(event.target?.error || tx.error);
    tx.onabort = () => reject(tx.error);
    result = work(tx.objectStore("files"), tx.objectStore("jobs"));
  });
}
const readFile = (id, kind) => withDb("readonly", (files) => files.get(id + ":" + kind));
const sameJob = (a, b) => a?.at === b.at && a.op === b.op && !!a.restore === !!b.restore;
// 처리하는 사이 같은 사진에 새 할 일이 생겼으면 그대로 둔다.
const finishJob = (job) => withDb("readwrite", (files, jobs) => {
  const request = jobs.get(job.id);
  request.onsuccess = () => { if (sameJob(request.result, job)) jobs.delete(job.id); };
});

// ---- 사진 고르기와 줄이기 ----
// 여러 장을 고르면 휴대폰이 사진을 변환하고 내려받느라 창이 닫힌 뒤 한참 있다가 넘겨주기도 한다.
// 그사이 cancel을 먼저 보내거나 change를 빠뜨리는 경우가 있어, 돌아온 뒤에는 입력칸을 직접 확인한다.
// 선택창이 앱 위에 겹쳐 뜨는 휴대폰은 닫혀도 알려 주지 않으므로, 고르는 동안부터 뒤에 안내를 띄워 둔다.
// onState: "waiting"(기다리는 중) → "idle"(취소했거나 받음) 또는 "late"(오래 걸림)
let stopPicking = null;
export const cancelPicking = () => stopPicking?.();
export function pickPhotos(onState, multiple = true) {
  stopPicking?.();
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.multiple = multiple;
    input.tabIndex = -1;
    input.setAttribute("aria-hidden", "true");
    input.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none";
    let poll = null, returnedAt = 0, settled = false, told = "idle";
    const tell = (state) => { if (state !== told) { told = state; onState(state); } };
    const stop = (files = []) => {
      if (settled) return;
      settled = true;
      clearInterval(poll);
      clearPicking();
      input.removeEventListener("change", onChange);
      input.removeEventListener("cancel", onCancel);
      window.removeEventListener("focus", back);
      document.removeEventListener("visibilitychange", back);
      try { input.value = ""; } catch {}
      input.remove();
      if (stopPicking === stop) stopPicking = null;
      tell("idle");
      // 0바이트 빈 파일이나 선택 해제 뒤 남은 항목을 걸러낸다.
      const valid = Array.isArray(files) ? files.filter(f => f && typeof f.size === "number" && f.size > 0) : [];
      resolve(valid);
    };
    const onChange = () => {
      if (!input.isConnected || settled) return;
      // 모바일에서 사진을 골랐다가 선택 해제 후 체크(완료)를 누르면 files가 비어 change가 온다. 즉시 취소 처리한다.
      if (!input.files || input.files.length === 0) return stop([]);
      stop([...input.files]);
    };
    const onCancel = () => {
      if (settled) return;
      // 선택 취소 시 잔류 폴링이 이전/지연 파일을 끌어들이지 않도록 즉시 종료한다.
      stop([]);
    };
    const check = () => {
      if (!input.isConnected || settled) return;
      if (input.files && input.files.length > 0) return stop([...input.files]);
      const seconds = (Date.now() - returnedAt) / 1000;
      if (seconds > 300) stop([]);
      else if (seconds > 60) tell("late");
      else if (seconds > 1.5) tell("waiting");
    };
    const back = () => {
      if (document.visibilityState === "hidden" || poll || settled) return;
      clearPicking();
      returnedAt = Date.now();
      poll = setInterval(check, 500);
    };
    input.addEventListener("change", onChange);
    input.addEventListener("cancel", onCancel);
    window.addEventListener("focus", back);
    document.addEventListener("visibilitychange", back);
    stopPicking = stop;
    document.body.appendChild(input);
    markProgress({ picking: true });
    input.click();
    tell("waiting");
  });
}
// 사진이 많아 브라우저가 앱을 다시 시작시키면 화면의 안내도 사라진다. 어디까지 했는지 남겨 다음에 알려 준다.
const PROGRESS_KEY = "soyo.photos.progress.v1";
export function markProgress(value) {
  try {
    if (value) sessionStorage.setItem(PROGRESS_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(PROGRESS_KEY);
  } catch {}
}
function clearPicking() {
  try { if (JSON.parse(sessionStorage.getItem(PROGRESS_KEY) || "null")?.picking) markProgress(null); } catch {}
}
export function interruptedPhotos() {
  try {
    const value = JSON.parse(sessionStorage.getItem(PROGRESS_KEY) || "null");
    markProgress(null);
    if (value?.picking) return "사진을 고르는 동안 앱이 다시 시작됐어요. 휴대폰 메모리가 부족하면 생겨요. 다른 앱을 닫고 조금씩 나눠 골라 주세요.";
    if (value?.total) return `사진 ${value.total}장 중 ${value.done}장을 담은 뒤 앱이 다시 시작됐어요. 나머지는 조금씩 나눠 골라 주세요.`;
  } catch {}
  return "";
}
// 어느 단계에서 실패하거나 멈췄는지 화면에 알릴 수 있게 표시한다.
async function step(name, seconds, work) {
  try {
    return await withTimeout(seconds, work);
  } catch (error) {
    if (error?.name === "QuotaExceededError") throw error;
    throw Object.assign(Error(name), { step: name, cause: error });
  }
}
// 응답 없이 멈춘 작업이 뒤의 사진까지 막지 않게 한다. code는 연결 문제로 다루도록 Firestore와 맞춘다.
async function withTimeout(seconds, work) {
  let timer;
  try {
    return await Promise.race([work(), new Promise((_, reject) => {
      timer = setTimeout(() => reject(Object.assign(Error("timeout"), { code: "unavailable" })), seconds * 1000);
    })]);
  } finally {
    clearTimeout(timer);
  }
}
// 바깥 제한 시간은 기다리기만 멈추므로, 여기서도 직접 끊어 임시 주소와 읽던 사진을 반드시 정리한다.
async function decode(file, seconds) {
  const url = URL.createObjectURL(file), image = new Image();
  let timer, ok = false;
  try {
    await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error("decode timeout")), seconds * 1000);
      image.onload = resolve;
      image.onerror = () => reject(Error("decode failed"));
      image.src = url;
    });
    if (!image.naturalWidth || !image.naturalHeight) throw Error("empty image");
    ok = true;
    return image;
  } finally {
    clearTimeout(timer);
    image.onload = image.onerror = null;
    if (!ok) image.src = "";
    URL.revokeObjectURL(url);
  }
}
// 비동기 인코딩이 지연되거나 지원되지 않는 브라우저의 대체 경로.
function encodeJpeg(canvas, quality) {
  const url = canvas.toDataURL("image/jpeg", quality);
  if (!url.startsWith("data:image/jpeg")) throw Error("encode failed");
  const text = atob(url.slice(url.indexOf(",") + 1)), bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes.buffer;
}
// 다시 그려 저장하므로 원본에 있던 위치 정보는 남지 않는다. 촬영 시각만 저장할 때 다시 넣는다.
async function jpegBytes(canvas, quality, batch) {
  if (batch && !batch.slowEncoder && canvas.toBlob) {
    try {
      return await withTimeout(1.2, async () => {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
        if (blob?.type !== "image/jpeg" || !blob.size) throw Error("encode failed");
        return blob.arrayBuffer();
      });
    } catch {
      // 같은 묶음에서 매 장마다 지연을 반복하지 않는다.
      batch.slowEncoder = true;
    }
  }
  return encodeJpeg(canvas, quality);
}
async function shrink(source, sourceWidth, sourceHeight, edge, limit, batch) {
  let longest = edge;
  for (let tries = 0; tries < 8; tries++) {
    const { width, height } = fitSize(sourceWidth, sourceHeight, longest);
    const canvas = document.createElement("canvas");
    let keep = false;
    try {
      canvas.width = width;
      canvas.height = height;
      const pen = canvas.getContext("2d");
      if (!pen) throw new Error("canvas unavailable");
      pen.fillStyle = "#FFFFFF";
      pen.fillRect(0, 0, width, height);
      pen.imageSmoothingQuality = "high";
      pen.drawImage(source, 0, 0, width, height);
      for (const quality of [0.82, 0.7, 0.55]) {
        const bytes = await jpegBytes(canvas, quality, batch);
        if (bytes.byteLength <= limit) {
          keep = true;
          return { canvas, width, height, bytes };
        }
      }
    } finally {
      if (!keep) canvas.width = canvas.height = 0;
    }
    longest = Math.round(longest * 0.75);
  }
  throw Error("too large");
}
// 촬영 시각과 같은 형식의 이 기기 현지 시각.
function localTime(ms) {
  const d = new Date(ms || Date.now());
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}
// IndexedDB 저장 전에 파일의 촬영일(EXIF)과 GPS만 가볍게 읽는다. 미리보기에서 취소하면 아무 데이터도 남지 않는다.
export async function inspectPhotoFile(file, today = "") {
  let takenAt = "", gps = null;
  try {
    const headBuf = await step("read", 30, () => file.slice(0, 524288).arrayBuffer());
    takenAt = readTakenAt(headBuf);
    gps = readExifGps(headBuf);
    if ((!takenAt || !gps) && /hei[cf]/i.test((file.type || "") + (file.name || ""))) {
      const fullBuf = await step("read", 30, () => file.arrayBuffer());
      if (!takenAt) takenAt = readTakenAt(fullBuf);
      if (!gps) gps = readExifGps(fullBuf);
    }
  } catch {}
  const savedAt = file?.lastModified ? localTime(file.lastModified) : "";
  const { date, source } = photoDateOf({ takenAt, savedAt, fallbackDate: today, maxDate: today });
  return { takenAt, gps, date, source };
}
// 아이폰은 약 1,670만 화소가 넘는 캔버스를 빈 그림으로 만든다. 원본 크기 캔버스를 거치지 않고
// 자른 결과만 이 크기 안에 바로 그린다(최종 저장은 FULL_EDGE라 화질 여유가 있다).
const EDIT_EDGE = FULL_EDGE * 2;
function applyPhotoEditToCanvas(image, edit) {
  const natW = image.naturalWidth, natH = image.naturalHeight;
  if (!hasPhotoEdit(edit)) return { source: image, width: natW, height: natH, cleanup() {} };
  const rotation = normalizeRotation(edit.rotation);
  const { width: rotW, height: rotH } = rotatedSize(natW, natH, rotation);
  const { sx, sy, sw, sh } = computeCropPixels(rotW, rotH, edit.crop);
  const { width, height } = fitSize(sw, sh, EDIT_EDGE);
  const canvas = document.createElement("canvas");
  const cleanup = () => { canvas.width = canvas.height = 0; };
  try {
    canvas.width = width;
    canvas.height = height;
    const pen = canvas.getContext("2d");
    if (!pen) throw new Error("canvas unavailable");
    pen.fillStyle = "#FFFFFF";
    pen.fillRect(0, 0, width, height);
    pen.imageSmoothingQuality = "high";
    pen.scale(width / sw, height / sh);
    pen.translate(rotW / 2 - sx, rotH / 2 - sy);
    pen.rotate((rotation * Math.PI) / 180);
    pen.drawImage(image, -natW / 2, -natH / 2);
  } catch (error) {
    cleanup();
    throw error;
  }
  return { source: canvas, width, height, cleanup };
}
// 편집된 사진의 미리보기 URL을 생성한다. 호출 측이 URL.revokeObjectURL로 해제한다.
export async function createEditedPreview(file, edit) {
  if (!file) return "";
  if (!hasPhotoEdit(edit)) {
    try { return URL.createObjectURL(file); } catch { return ""; }
  }
  const image = await step("open", 30, () => decode(file, 28));
  const edited = applyPhotoEditToCanvas(image, edit);
  try {
    const preview = await shrink(edited.source, edited.width, edited.height, 720, 220000);
    preview.canvas.width = preview.canvas.height = 0;
    return URL.createObjectURL(new Blob([preview.bytes], { type: "image/jpeg" }));
  } finally {
    edited.cleanup();
    image.src = "";
  }
}
// 파일을 기기에 먼저 저장하고, 여행 데이터에 넣을 사진 정보를 돌려준다.
export async function addPhoto(file, { readGps = false, edit = null, batch } = {}) {
  const headBuf = await step("read", 60, () => file.slice(0, 524288).arrayBuffer());
  let { takenAt, gps } = readPhotoMetadata(headBuf, readGps);
  // HEIC는 촬영 정보·GPS가 파일 뒤쪽에 있을 수 있다.
  if (file.size > headBuf.byteLength && (!takenAt || (readGps && !gps)) && /hei[cf]/i.test(file.type + file.name)) {
    const fullBuf = await step("read", 60, () => file.arrayBuffer());
    const rest = readPhotoMetadata(fullBuf, readGps && !gps, !takenAt);
    takenAt ||= rest.takenAt;
    gps ||= rest.gps;
  }
  const image = await step("open", 60, () => decode(file, 58));
  const edited = applyPhotoEditToCanvas(image, edit);
  let full, thumb;
  try {
    full = await step("shrink", 60, () => shrink(edited.source, edited.width, edited.height, FULL_EDGE, MAX_FULL_BYTES, batch));
    thumb = await step("shrink", 60, () => shrink(full.canvas, full.width, full.height, THUMB_EDGE, MAX_THUMB_BYTES, batch));
  } finally {
    edited.cleanup();
    // 여러 장을 이어서 처리해도 휴대폰 메모리가 넘치지 않게 바로 비운다.
    if (full?.canvas) full.canvas.width = full.canvas.height = 0;
    if (thumb?.canvas) thumb.canvas.width = thumb.canvas.height = 0;
    image.src = "";
  }
  const id = makeId(), at = Date.now();
  await step("store", 20, () => withDb("readwrite", (files, jobs) => {
    files.put(withTakenAt(full.bytes, takenAt), id + ":full");
    files.put(thumb.bytes, id + ":thumb");
    jobs.put({ id, op: "put", at });
  }));
  return {
    id,
    width: full.width,
    height: full.height,
    addedAt: at,
    ...(takenAt ? { takenAt } : { savedAt: localTime(file.lastModified) }),
    // 공동 기록의 용량을 아끼려고 약 10m까지만 남긴다.
    ...(gps ? { gps: gps.map(x => Math.round(x * 1e4) / 1e4) } : {}),
  };
}
async function fetchJsonWithTimeout(url, ms = 4000) {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = setTimeout(() => controller?.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller?.signal, headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
// 앨범과 하루 한 장이 동시에 열려도 이 탭의 위치 조회 간격을 지킨다.
let nextLookup = 0;
async function waitForLookup() {
  while (nextLookup > Date.now()) await new Promise(resolve => setTimeout(resolve, nextLookup - Date.now()));
  nextLookup = Date.now() + 1050;
}
export async function reverseGeocode(gps, { detailed = false } = {}) {
  if (!Array.isArray(gps) || gps.length !== 2) return "";
  const [lat, lng] = gps;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return "";
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "";
  await waitForLookup();
  const nom = await fetchJsonWithTimeout(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&accept-language=ko&zoom=${detailed ? 18 : 16}`,
    4000,
  );
  const fromNom = detailed ? require("./routeStops").routePlaceName(nom, gps) : formatReversePlace(nom);
  if (fromNom) return fromNom;
  const bdc = await fetchJsonWithTimeout(
    `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&localityLanguage=ko`,
    4000,
  );
  const fallback = formatReversePlace(bdc);
  return detailed ? { temporary: fallback } : fallback;
}
// 하루 한 장의 장소를 자동으로 찾는다: 1) 사진 EXIF GPS → 2) 그날 진행 중인 여행 지역. 기기 위치는 묻지 않는다.
export async function resolvePhotoPlace({ gps, date, trips }) {
  if (gps) {
    const byGps = await reverseGeocode(gps);
    if (byGps) return { place: byGps, source: "gps" };
  }
  const byTrip = tripPlaceForDate(trips, date) || "";
  return { place: byTrip, source: byTrip ? "trip" : "" };
}
export async function removePhotos(ids) {
  if (!ids.length) return;
  const at = Date.now();
  await withDb("readwrite", (files, jobs) => { for (const id of ids) {
      const request = jobs.get(id);
      request.onsuccess = () => jobs.put(removalJob(id, request.result, at));
    }
  });
}
// 되살아난 사진을 다시 올리도록 남긴다. 기기에 없는 파일은 올릴 때 공동 저장소에서 찾는다.
export async function restorePhotos(ids) {
  if (!ids.length) return;
  const at = Date.now();
  await withDb("readwrite", (files, jobs) => { for (const id of ids) jobs.put({ id, op: "put", at, restore: true }); });
}

// ---- 공동 저장소(Firestore) ----
const cloudDb = () => getFirestore(getApps()[0]);
let running = 0;
const waiting = [];
// 크게 보거나 저장하려는 사진(urgent)은 줄 서 있는 작은 사진들보다 먼저 받는다.
async function limited(urgent, work) {
  if (running < 6) running++;
  else await new Promise((resolve) => urgent ? waiting.unshift(resolve) : waiting.push(resolve));
  try { return await withTimeout(45, work); }
  finally {
    // 기다리던 작업이 있으면 자리를 그대로 넘긴다.
    const next = waiting.shift();
    if (next) next(); else running--;
  }
}
// 기기에 없으면 공동 저장소에서 받아 기기에 남긴다. 다른 기기가 아직 올리지 못한 사진은 null이다.
export async function loadPhoto(id, kind, canDownload) {
  let bytes = await readFile(id, kind).catch(() => null);
  if (!bytes && canDownload) {
    bytes = await limited(kind === "full", async () => {
      const snap = await getDocFromServer(doc(cloudDb(), COLLECTIONS[kind], id));
      return snap.exists() ? new Uint8Array(snap.data().data.toUint8Array()).buffer : null;
    });
    if (bytes) await withDb("readwrite", (files) => files.put(bytes, id + ":" + kind)).catch(() => {});
  }
  return bytes ? new Blob([bytes], { type: "image/jpeg" }) : null;
}
// 일정 문서가 사진보다 먼저 도착했을 때만 해당 파일을 구독한다.
export function waitForPhoto(id, kind, onReady, onError) {
  const ref = doc(cloudDb(), COLLECTIONS[kind], id);
  return onSnapshot(ref, { includeMetadataChanges: true }, snap => {
    if (snap.metadata.fromCache || snap.metadata.hasPendingWrites || !snap.exists()) return;
    const bytes = new Uint8Array(snap.data().data.toUint8Array()).buffer;
    withDb("readwrite", files => files.put(bytes, id + ":" + kind)).catch(() => {});
    onReady(new Blob([bytes], { type: "image/jpeg" }));
  }, onError);
}
export async function savePhoto(id, name, canDownload, takenAt = "") {
  const onDevice = !!await readFile(id, "full").catch(() => null);
  const stored = await loadPhoto(id, "full", canDownload);
  if (!stored) throw Error("missing");
  // 파일에 이미 촬영 시각이 있으면 그 시각이 우선이다.
  const bytes = withTakenAt(await stored.arrayBuffer(), takenAt);
  const blob = new Blob([bytes], { type: "image/jpeg" });
  const time = Date.parse(readTakenAt(bytes.slice(0, 1024)) || takenAt);
  const file = new File([blob], name, { type: "image/jpeg", ...(time ? { lastModified: time } : {}) });
  // 휴대폰에서는 공유 창의 '이미지 저장'이 사진 앱으로 바로 들어간다.
  if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (error) {
      if (error?.name === "AbortError") return;
      // 내려받는 사이 누른 지 오래됐다고 보고 공유 창을 막은 경우다. 이제 기기에 있으니 다시 누르면 바로 열린다.
      if (error?.name === "NotAllowedError" && !onDevice) throw Error("tap-again");
    }
  }
  const url = URL.createObjectURL(blob), link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function makeThumb(bytes) {
  const image = await decode(new Blob([bytes], { type: "image/jpeg" }), 58);
  const thumb = await shrink(image, image.naturalWidth, image.naturalHeight, THUMB_EDGE, MAX_THUMB_BYTES);
  thumb.canvas.width = thumb.canvas.height = 0;
  image.src = "";
  return thumb.bytes;
}
async function readCloudFile(id, kind) {
  const snap = await withTimeout(45, () => getDocFromServer(doc(cloudDb(), COLLECTIONS[kind], id)));
  return snap.exists() ? new Uint8Array(snap.data().data.toUint8Array()).buffer : null;
}
async function upload(id, restore) {
  let full = await readFile(id, "full"), thumb = await readFile(id, "thumb");
  if (restore) {
    full ||= await readCloudFile(id, "full");
    thumb ||= await readCloudFile(id, "thumb");
    // 한쪽만 남았으면 남은 것으로 채운다. 원본이 없으면 작은 사진이라도 살린다.
    if (full && !thumb) thumb = await makeThumb(full);
    full ||= thumb;
  }
  // 브라우저가 파일을 지웠다면 올릴 것이 없다.
  if (!full || !thumb) throw Object.assign(Error("사진 원본 또는 미리보기 파일이 없어요. 사진을 다시 추가해 주세요."), { code: "missing-photo" });
  const db = cloudDb(), batch = writeBatch(db);
  for (const [kind, bytes] of [["full", full], ["thumb", thumb]]) {
    batch.set(doc(db, COLLECTIONS[kind], id), { schema: 1, data: Bytes.fromUint8Array(new Uint8Array(bytes)), updatedAt: serverTimestamp() });
  }
  await withTimeout(90, () => batch.commit());
}
// 지웠으면 true. 공동 기록에서 아직 쓰는지 확인하는 일과 지우는 일을 한 번에 처리해, 그사이 되살아난 사진을 지우지 않는다.
async function erase(job, readSharedIds, isUsed) {
  const { id } = job;
  if (readSharedIds) {
    const db = cloudDb();
    const removed = await withTimeout(90, () => runTransaction(db, async (tx) => {
      if ((await readSharedIds(tx)).has(id)) return false;
      for (const name of Object.values(COLLECTIONS)) tx.delete(doc(db, name, id));
      return true;
    }));
    if (!removed) return false;
  }
  if (isUsed()) return false;
  // 다른 탭이 그사이 복구를 예약했으면 다시 올릴 원본이므로 남긴다. 확인과 삭제는 한 트랜잭션에서 한다.
  const latest = await withDb("readwrite", (files, jobs) => {
    const request = jobs.get(id);
    request.onsuccess = () => {
      if (!sameJob(request.result, job)) return;
      files.delete(id + ":full");
      files.delete(id + ":thumb");
    };
    return request;
  });
  return sameJob(latest, job);
}
function uploadMessage(error, op = "upload") {
  if (error?.code === "missing-photo") return error.message;
  if (error?.code === "permission-denied") return op === "erase"
    ? "사진 공동 삭제 권한이 아직 없어요. 잠시 후 다시 시도할게요."
    : "사진 공동 저장 권한이 아직 없어요. 사진은 이 기기에 저장되어 있어요.";
  if (error?.code === "resource-exhausted") return "오늘 쓸 수 있는 무료 저장 한도를 넘었어요. 나중에 이어서 올릴게요.";
  return op === "erase"
    ? "사진 정리를 마치지 못했어요. 인터넷이 연결되면 다시 시도할게요."
    : "사진을 올리지 못했어요. 인터넷이 연결되면 다시 올릴게요.";
}
// 밀린 추가·삭제를 처리하고 남은 장수를 알려 준다. getContext는 그때그때 최신 상태를 돌려준다.
let working = null, again = false;
export function runUploads(getContext, onChange) {
  if (working) { again = true; return working; }
  working = (async () => {
    let sharedIds = null;
    let error = "", pending = 0, failedJobs = 0, lastOp = "upload";
    try {
      const jobs = await withDb("readonly", (files, list) => list.getAll());
      const waitingPut = (job) => getContext().shared && job.op === "put" && getContext().ids.has(job.id);
      pending = jobs.filter(waitingPut).length;
      if (pending) onChange({ pending, error });
      for (const job of jobs) {
        const { ids, shared, canUpload, settled, importing } = getContext();
        if (importing && job.op === "put") continue;
        const step = nextStep(job, { used: ids.has(job.id), canUpload: shared && canUpload, settled: !shared || (canUpload && settled), now: Date.now() });
        if (step === "wait") continue;
        lastOp = step === "erase" ? "erase" : "upload";
        try {
          if (step === "upload" && job.restore) {
            // 되살아난 기록이 공동 저장본에 올라간 뒤에 파일을 올려야, 지우려던 기기가 다시 지우지 않는다.
            sharedIds ||= await withTimeout(45, () => getContext().readSharedIds());
            if (!sharedIds.has(job.id)) continue;
          }
          if (step === "upload") await upload(job.id, job.restore);
          if (step === "erase" && !await erase(job, shared && getContext().readSharedIds, () => getContext().ids.has(job.id))) continue;
        } catch (failure) {
          failedJobs++;
          // 권한·한도·연결 문제는 모두 똑같이 실패하므로 멈추고, 한 장만의 문제면 다음 사진을 이어서 올린다.
          if (!navigator.onLine || ["permission-denied", "resource-exhausted", "unavailable", "unauthenticated"].includes(failure?.code)) throw failure;
          error = uploadMessage(failure, lastOp);
          continue;
        }
        await finishJob(job);
        if (step === "upload") onChange({ pending: pending = Math.max(0, pending - 1), error });
      }
    } catch (failure) {
      failedJobs++;
      error = uploadMessage(failure, lastOp);
    } finally {
      working = null;
    }
    const result = { pending, error: (pending || failedJobs) ? error : "" };
    onChange(result);
    // 처리하는 동안 추가된 사진을 이어서 올린다.
    if (again) { again = false; return runUploads(getContext, onChange); }
    return result;
  })();
  return working;
}
