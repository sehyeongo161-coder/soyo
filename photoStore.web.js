import { getApps } from "firebase/app";
import { getFirestore, doc, getDoc, writeBatch, serverTimestamp, Bytes } from "firebase/firestore/lite";
const { readTakenAt, fitSize, nextStep } = require("./photos");
const { makeId } = require("./seed");

export const PHOTOS_SUPPORTED = true;
export const NO_UPLOADS = { pending: 0, error: "" };
// 사진 한 장이 문서 하나다. 목록에서는 작은 사진만 받도록 나눠 둔다. 규칙은 firestore.photos.rules.example.
const COLLECTIONS = { full: "soyo_photos_v1", thumb: "soyo_photo_thumbs_v1" };
const FULL_EDGE = 1600, THUMB_EDGE = 480;
const MAX_FULL_BYTES = 600000, MAX_THUMB_BYTES = 90000;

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
      db.onversionchange = () => db.close();
      db.onclose = () => { opening = null; };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch((error) => { opening = null; throw error; });
  return opening;
}
async function withDb(mode, work) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["files", "jobs"], mode);
    let result;
    tx.oncomplete = () => resolve(result?.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
    result = work(tx.objectStore("files"), tx.objectStore("jobs"));
  });
}
const readFile = (id, kind) => withDb("readonly", (files) => files.get(id + ":" + kind));
// 처리하는 사이 같은 사진에 새 할 일이 생겼으면 그대로 둔다.
const finishJob = (job) => withDb("readwrite", (files, jobs) => {
  const request = jobs.get(job.id);
  request.onsuccess = () => { if (request.result?.at === job.at && request.result.op === job.op) jobs.delete(job.id); };
});

// ---- 사진 고르기와 줄이기 ----
// 일부 휴대폰은 사진을 준비하는 동안 cancel을 먼저 보낸다. 취소로 보고 정리하면 뒤따라온 사진을 잃으므로
// cancel은 듣지 않고, 입력칸은 다음에 고를 때까지 남겨 둔다. 정말 취소했으면 아무 일도 일어나지 않는다.
let lastInput = null;
export function pickPhotos() {
  return new Promise((resolve) => {
    lastInput?.remove();
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.multiple = true;
    input.tabIndex = -1;
    input.setAttribute("aria-hidden", "true");
    input.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none";
    input.addEventListener("change", () => resolve([...input.files]));
    lastInput = input;
    document.body.appendChild(input);
    input.click();
  });
}
// 어느 단계에서 실패하거나 멈췄는지 화면에 알릴 수 있게 표시한다.
async function step(name, seconds, work) {
  let timer;
  try {
    return await Promise.race([work(), new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error("timeout")), seconds * 1000);
    })]);
  } catch (error) {
    if (error?.name === "QuotaExceededError") throw error;
    throw Object.assign(Error(name), { step: name, cause: error });
  } finally {
    clearTimeout(timer);
  }
}
async function decode(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(Error("decode failed"));
      image.src = url;
    });
    if (!image.naturalWidth || !image.naturalHeight) throw Error("empty image");
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}
// 다시 그려 저장하므로 원본에 있던 위치 정보는 남지 않는다.
async function shrink(source, sourceWidth, sourceHeight, edge, limit) {
  let longest = edge;
  for (let tries = 0; tries < 8; tries++) {
    const { width, height } = fitSize(sourceWidth, sourceHeight, longest);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const pen = canvas.getContext("2d");
    pen.fillStyle = "#FFFFFF";
    pen.fillRect(0, 0, width, height);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(source, 0, 0, width, height);
    for (const quality of [0.82, 0.7, 0.55]) {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (!blob) throw Error("encode failed");
      if (blob.size <= limit) return { canvas, width, height, bytes: await blob.arrayBuffer() };
    }
    canvas.width = canvas.height = 0;
    longest = Math.round(longest * 0.75);
  }
  throw Error("too large");
}
// 파일을 기기에 먼저 저장하고, 여행 데이터에 넣을 사진 정보를 돌려준다.
export async function addPhoto(file) {
  const takenAt = readTakenAt(await step("read", 60, () => file.slice(0, 524288).arrayBuffer()));
  const image = await step("open", 60, () => decode(file));
  const full = await step("shrink", 60, () => shrink(image, image.naturalWidth, image.naturalHeight, FULL_EDGE, MAX_FULL_BYTES));
  const thumb = await step("shrink", 60, () => shrink(full.canvas, full.width, full.height, THUMB_EDGE, MAX_THUMB_BYTES));
  // 여러 장을 이어서 처리해도 휴대폰 메모리가 넘치지 않게 바로 비운다.
  for (const { canvas } of [full, thumb]) canvas.width = canvas.height = 0;
  const id = makeId(), at = Date.now();
  await step("store", 20, () => withDb("readwrite", (files, jobs) => {
    files.put(full.bytes, id + ":full");
    files.put(thumb.bytes, id + ":thumb");
    jobs.put({ id, op: "put", at });
  }));
  return { id, width: full.width, height: full.height, addedAt: at, ...(takenAt ? { takenAt } : {}) };
}
export async function removePhotos(ids) {
  if (!ids.length) return;
  const at = Date.now();
  await withDb("readwrite", (files, jobs) => { for (const id of ids) jobs.put({ id, op: "delete", at }); });
}

// ---- 공동 저장소(Firestore) ----
const cloudDb = () => getFirestore(getApps()[0]);
let running = 0;
const waiting = [];
async function limited(work) {
  if (running >= 6) await new Promise((resolve) => waiting.push(resolve));
  running++;
  try { return await work(); } finally { running--; waiting.shift()?.(); }
}
// 기기에 없으면 공동 저장소에서 받아 기기에 남긴다. 다른 기기가 아직 올리지 못한 사진은 null이다.
export async function loadPhoto(id, kind, canDownload) {
  let bytes = await readFile(id, kind).catch(() => null);
  if (!bytes && canDownload) {
    bytes = await limited(async () => {
      const snap = await getDoc(doc(cloudDb(), COLLECTIONS[kind], id));
      return snap.exists() ? new Uint8Array(snap.data().data.toUint8Array()).buffer : null;
    });
    if (bytes) await withDb("readwrite", (files) => files.put(bytes, id + ":" + kind)).catch(() => {});
  }
  return bytes ? new Blob([bytes], { type: "image/jpeg" }) : null;
}
export async function savePhoto(id, name, canDownload) {
  const blob = await loadPhoto(id, "full", canDownload);
  if (!blob) throw Error("missing");
  const file = new File([blob], name, { type: "image/jpeg" });
  // 휴대폰에서는 공유 창의 '이미지 저장'이 사진 앱으로 바로 들어간다.
  if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (error) { if (error?.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob), link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function upload(id) {
  const full = await readFile(id, "full"), thumb = await readFile(id, "thumb");
  // 브라우저가 파일을 지웠다면 올릴 것이 없다.
  if (!full || !thumb) return;
  const db = cloudDb(), batch = writeBatch(db);
  for (const [kind, bytes] of [["full", full], ["thumb", thumb]]) {
    batch.set(doc(db, COLLECTIONS[kind], id), { schema: 1, data: Bytes.fromUint8Array(new Uint8Array(bytes)), updatedAt: serverTimestamp() });
  }
  await batch.commit();
}
async function erase(id, inCloud) {
  if (inCloud) {
    const db = cloudDb(), batch = writeBatch(db);
    for (const name of Object.values(COLLECTIONS)) batch.delete(doc(db, name, id));
    await batch.commit();
  }
  await withDb("readwrite", (files) => { files.delete(id + ":full"); files.delete(id + ":thumb"); });
}
function uploadMessage(error) {
  if (error?.code === "permission-denied") return "사진 공동 저장 권한이 아직 없어요. 사진은 이 기기에 저장되어 있어요.";
  if (error?.code === "resource-exhausted") return "오늘 쓸 수 있는 무료 저장 한도를 넘었어요. 나중에 이어서 올릴게요.";
  return "사진을 올리지 못했어요. 인터넷이 연결되면 다시 올릴게요.";
}
// 밀린 추가·삭제를 처리하고 남은 장수를 알려 준다. getContext는 그때그때 최신 상태를 돌려준다.
let working = null, again = false;
export function runUploads(getContext, onChange) {
  if (working) { again = true; return working; }
  working = (async () => {
    let error = "", pending = 0;
    try {
      const jobs = await withDb("readonly", (files, list) => list.getAll());
      const waitingPut = (job) => getContext().shared && job.op === "put" && getContext().ids.has(job.id);
      pending = jobs.filter(waitingPut).length;
      if (pending) onChange({ pending, error });
      for (const job of jobs) {
        const { ids, shared, canUpload, settled } = getContext();
        const step = nextStep(job, { used: ids.has(job.id), canUpload: shared && canUpload, settled: !shared || (canUpload && settled), now: Date.now() });
        if (step === "wait") continue;
        if (step === "upload") await upload(job.id);
        if (step === "erase") await erase(job.id, shared);
        await finishJob(job);
        if (step === "upload") onChange({ pending: --pending, error });
      }
    } catch (failure) {
      error = uploadMessage(failure);
    } finally {
      working = null;
    }
    const result = { pending, error: pending ? error : "" };
    onChange(result);
    // 처리하는 동안 추가된 사진을 이어서 올린다.
    if (again) { again = false; return runUploads(getContext, onChange); }
    return result;
  })();
  return working;
}
