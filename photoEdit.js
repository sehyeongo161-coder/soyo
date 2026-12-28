// 사진 회전·자르기 순수 계산 로직 (0~1 정규화 좌표 기준, 회전 후 이미지 프레임 기준)

const ASPECT_OPTIONS = [
  { id: "free", label: "자유", ratio: null },
  { id: "1:1", label: "1:1", ratio: 1 },
  { id: "4:3", label: "4:3", ratio: 4 / 3 },
  { id: "3:4", label: "3:4", ratio: 3 / 4 },
  { id: "16:9", label: "16:9", ratio: 16 / 9 },
];

const MIN_CROP_FRACTION = 0.14;
// 이미 계산된 자르기 영역이 0이 되는 것만 막는 하한. 파노라마의 3:4처럼 한 변이 아주 작은 영역도 비율 그대로 둔다.
const CROP_EPSILON = 1e-4;

function defaultPhotoEdit() {
  return {
    rotation: 0,
    aspect: "free",
    crop: { x: 0, y: 0, w: 1, h: 1 },
  };
}

function normalizeRotation(deg) {
  const n = Math.round((Number(deg) || 0) / 90) * 90;
  return ((n % 360) + 360) % 360;
}

function rotatedSize(width, height, rotation) {
  const r = normalizeRotation(rotation);
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  return r === 90 || r === 270 ? { width: h, height: w } : { width: w, height: h };
}

function aspectRatioValue(aspectId) {
  const found = ASPECT_OPTIONS.find((a) => a.id === aspectId);
  return found ? found.ratio : null;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function clampCrop(crop, minSize = MIN_CROP_FRACTION) {
  const c = crop && typeof crop === "object" ? crop : { x: 0, y: 0, w: 1, h: 1 };
  const min = clamp(minSize, CROP_EPSILON, 0.9);
  const w = clamp(Number.isFinite(c.w) ? c.w : 1, min, 1);
  const h = clamp(Number.isFinite(c.h) ? c.h : 1, min, 1);
  const x = clamp(Number.isFinite(c.x) ? c.x : 0, 0, 1 - w);
  const y = clamp(Number.isFinite(c.y) ? c.y : 0, 0, 1 - h);
  return { x, y, w, h };
}

function boundCrop(crop) {
  return clampCrop(crop, CROP_EPSILON);
}

// 회전 후 이미지 크기(imgW x imgH)에 맞춰 원하는 비율의 최대 크롭 박스를 현재 중심 기준으로 맞춘다.
function fitCropToAspect(imgW, imgH, aspectId, currentCrop = { x: 0, y: 0, w: 1, h: 1 }) {
  const c = boundCrop(currentCrop);
  const ratio = aspectRatioValue(aspectId);
  if (!ratio || !imgW || !imgH) return c;

  // 정규화 좌표에서 (w * imgW) / (h * imgH) = ratio => w / h = ratio * (imgH / imgW)
  const normRatio = ratio * (imgH / imgW);
  const cx = c.x + c.w / 2;
  const cy = c.y + c.h / 2;

  let w = 1;
  let h = 1 / normRatio;
  if (h > 1) {
    h = 1;
    w = normRatio;
  }
  const x = clamp(cx - w / 2, 0, 1 - w);
  const y = clamp(cy - h / 2, 0, 1 - h);
  return boundCrop({ x, y, w, h });
}

// 이미지를 ±90도 회전할 때 현재 자르기 영역도 함께 회전시킨다.
function rotateEdit(edit, deltaDeg) {
  const cur = edit || defaultPhotoEdit();
  const step = ((Math.round(deltaDeg / 90) % 4) + 4) % 4;
  const rotation = normalizeRotation(cur.rotation + step * 90);
  let crop = boundCrop(cur.crop);
  for (let i = 0; i < step; i++) {
    // 90도 시계 방향 회전
    crop = boundCrop({
      x: 1 - (crop.y + crop.h),
      y: crop.x,
      w: crop.h,
      h: crop.w,
    });
  }
  let aspect = cur.aspect || "free";
  if (step % 2 === 1) {
    if (aspect === "4:3") aspect = "3:4";
    else if (aspect === "3:4") aspect = "4:3";
    else if (aspect === "16:9") aspect = "free";
  }
  return { rotation, aspect, crop };
}

// 드래그 핸들("move" | "nw" | "ne" | "sw" | "se")에 따라 정규화 델타(dx, dy)를 반영한다.
function dragCrop(crop, handle, dx, dy, imgW, imgH, aspectId = "free") {
  const c = boundCrop(crop);
  if (handle === "move") {
    return {
      x: clamp(c.x + dx, 0, 1 - c.w),
      y: clamp(c.y + dy, 0, 1 - c.h),
      w: c.w,
      h: c.h,
    };
  }
  const ratio = aspectRatioValue(aspectId);
  const normRatio = ratio && imgW && imgH ? ratio * (imgH / imgW) : 0;
  // 고정 비율의 최소 크기는 그 비율로 가능한 최대 영역에 비례하게 잡아, 하한이 비율을 깨지 않게 한다.
  // 이미 더 작은 영역이면 잡는 순간 커지지 않도록 지금 크기를 하한으로 쓴다.
  let minW, minH;
  if (normRatio) {
    minW = Math.min(MIN_CROP_FRACTION * Math.min(1, normRatio), c.w, c.h * normRatio);
    minH = minW / normRatio;
  } else {
    minW = Math.min(MIN_CROP_FRACTION, c.w);
    minH = Math.min(MIN_CROP_FRACTION, c.h);
  }
  let left = c.x;
  let top = c.y;
  let right = c.x + c.w;
  let bottom = c.y + c.h;

  if (handle.includes("w")) left = clamp(left + dx, 0, right - minW);
  if (handle.includes("e")) right = clamp(right + dx, left + minW, 1);
  if (handle.includes("n")) top = clamp(top + dy, 0, bottom - minH);
  if (handle.includes("s")) bottom = clamp(bottom + dy, top + minH, 1);

  if (!normRatio) {
    return boundCrop({ x: left, y: top, w: right - left, h: bottom - top });
  }

  // 고정 비율 유지: 반대편 꼭짓점을 앵커로 두고 최대 허용 범위 내에서 비율을 맞춘다.
  const anchorX = handle.includes("w") ? c.x + c.w : c.x;
  const anchorY = handle.includes("n") ? c.y + c.h : c.y;
  const maxW = handle.includes("w") ? anchorX : 1 - anchorX;
  const maxH = handle.includes("n") ? anchorY : 1 - anchorY;

  let w = right - left;
  let h = bottom - top;
  if (Math.abs(dx) >= Math.abs(dy)) {
    h = w / normRatio;
  } else {
    w = h * normRatio;
  }

  if (w < minW) {
    w = minW;
    h = minH;
  }
  // 최대 범위 초과 시 비율 유지하며 축소
  if (w > maxW) {
    w = maxW;
    h = w / normRatio;
  }
  if (h > maxH) {
    h = maxH;
    w = h * normRatio;
  }

  const x = handle.includes("w") ? anchorX - w : anchorX;
  const y = handle.includes("n") ? anchorY - h : anchorY;
  return boundCrop({ x, y, w, h });
}

// 비율 고정 중에는 드래그를 대각선 방향으로 투영해, 어느 쪽으로 움직여도 크기가 튀지 않고 이어지게 한다.
function lockDragDelta(crop, handle, dx, dy, imgW, imgH) {
  const c = boundCrop(crop);
  const dirX = (handle.includes("w") ? -1 : 1) * c.w;
  const dirY = (handle.includes("n") ? -1 : 1) * c.h;
  const w2 = imgW * imgW;
  const h2 = imgH * imgH;
  const t = (dx * dirX * w2 + dy * dirY * h2) / (dirX * dirX * w2 + dirY * dirY * h2);
  return { dx: t * dirX, dy: t * dirY };
}

function hasPhotoEdit(edit) {
  if (!edit || typeof edit !== "object") return false;
  if (normalizeRotation(edit.rotation) !== 0) return true;
  const c = boundCrop(edit.crop);
  return Math.abs(c.x) > 0.002 || Math.abs(c.y) > 0.002 || Math.abs(c.w - 1) > 0.002 || Math.abs(c.h - 1) > 0.002;
}

function computeCropPixels(rotW, rotH, crop) {
  const w = Math.max(1, Math.round(rotW));
  const h = Math.max(1, Math.round(rotH));
  const c = boundCrop(crop);
  const sx = clamp(Math.round(c.x * w), 0, w - 1);
  const sy = clamp(Math.round(c.y * h), 0, h - 1);
  const sw = clamp(Math.round(c.w * w), 1, w - sx);
  const sh = clamp(Math.round(c.h * h), 1, h - sy);
  return { sx, sy, sw, sh };
}

module.exports = {
  ASPECT_OPTIONS,
  MIN_CROP_FRACTION,
  defaultPhotoEdit,
  normalizeRotation,
  rotatedSize,
  clampCrop,
  boundCrop,
  fitCropToAspect,
  rotateEdit,
  dragCrop,
  lockDragDelta,
  hasPhotoEdit,
  computeCropPixels,
};
