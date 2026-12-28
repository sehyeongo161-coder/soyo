const test = require("node:test");
const assert = require("node:assert/strict");
const {
  defaultPhotoEdit,
  normalizeRotation,
  rotatedSize,
  fitCropToAspect,
  rotateEdit,
  dragCrop,
  lockDragDelta,
  hasPhotoEdit,
  computeCropPixels,
} = require("./photoEdit");

test("normalizeRotation and rotatedSize swap dimensions on 90 and 270 degrees", () => {
  assert.equal(normalizeRotation(0), 0);
  assert.equal(normalizeRotation(-90), 270);
  assert.equal(normalizeRotation(450), 90);
  assert.deepEqual(rotatedSize(4000, 3000, 0), { width: 4000, height: 3000 });
  assert.deepEqual(rotatedSize(4000, 3000, 90), { width: 3000, height: 4000 });
  assert.deepEqual(rotatedSize(4000, 3000, 180), { width: 4000, height: 3000 });
  assert.deepEqual(rotatedSize(4000, 3000, 270), { width: 3000, height: 4000 });
});

test("fitCropToAspect creates exact pixel aspect ratio centered inside bounds", () => {
  // 4000x3000 (4:3) -> 1:1 정사각형 크롭
  const sq = fitCropToAspect(4000, 3000, "1:1");
  const px = computeCropPixels(4000, 3000, sq);
  assert.equal(px.sw, 3000);
  assert.equal(px.sh, 3000);
  assert.equal(px.sx, 500);
  assert.equal(px.sy, 0);

  // 3000x4000 (3:4) -> 16:9 와이드 크롭
  const wide = fitCropToAspect(3000, 4000, "16:9");
  const wpx = computeCropPixels(3000, 4000, wide);
  assert.equal(wpx.sw, 3000);
  assert.ok(Math.abs(wpx.sw / wpx.sh - 16 / 9) < 0.01);
});

test("rotateEdit rotates crop region 4 times back to the original coordinates", () => {
  let e = { rotation: 0, aspect: "4:3", crop: { x: 0.1, y: 0.2, w: 0.5, h: 0.4 } };
  const r1 = rotateEdit(e, 90);
  assert.equal(r1.rotation, 90);
  assert.equal(r1.aspect, "3:4");
  assert.ok(Math.abs(r1.crop.x - 0.4) < 1e-6);
  assert.ok(Math.abs(r1.crop.y - 0.1) < 1e-6);
  assert.ok(Math.abs(r1.crop.w - 0.4) < 1e-6);
  assert.ok(Math.abs(r1.crop.h - 0.5) < 1e-6);

  // 4번 회전하면 원위치
  let back = e;
  for (let i = 0; i < 4; i++) back = rotateEdit(back, 90);
  assert.equal(back.rotation, 0);
  assert.equal(back.aspect, "4:3");
  assert.ok(Math.abs(back.crop.x - e.crop.x) < 1e-6);
  assert.ok(Math.abs(back.crop.y - e.crop.y) < 1e-6);
  assert.ok(Math.abs(back.crop.w - e.crop.w) < 1e-6);
  assert.ok(Math.abs(back.crop.h - e.crop.h) < 1e-6);
});

test("dragCrop moves and resizes within bounds while preserving fixed aspect ratio", () => {
  const moved = dragCrop({ x: 0.2, y: 0.2, w: 0.5, h: 0.5 }, "move", 0.9, -0.5, 1000, 1000, "1:1");
  assert.deepEqual(moved, { x: 0.5, y: 0, w: 0.5, h: 0.5 });

  const resized = dragCrop({ x: 0.1, y: 0.1, w: 0.6, h: 0.6 }, "se", -0.2, -0.1, 1000, 1000, "1:1");
  assert.ok(Math.abs(resized.w - resized.h) < 1e-6);
  assert.ok(Math.abs(resized.x - 0.1) < 1e-6);
  assert.ok(Math.abs(resized.y - 0.1) < 1e-6);
  assert.ok(resized.w < 0.6);

  assert.equal(hasPhotoEdit(defaultPhotoEdit()), false);
  assert.equal(hasPhotoEdit({ ...defaultPhotoEdit(), rotation: 90 }), true);
  assert.equal(hasPhotoEdit({ ...defaultPhotoEdit(), crop: { x: 0.1, y: 0, w: 0.8, h: 1 } }), true);
});

test("locked corner drags keep the ratio and grow or shrink without jumps in any direction", () => {
  const W = 4000, H = 3000;
  const start = { ...fitCropToAspect(W, H, "1:1") };
  const crop = { x: start.x + 0.1, y: 0.2, w: start.w * 0.5, h: 0.5 };
  for (const handle of ["nw", "ne", "sw", "se"]) {
    let last = null;
    for (let deg = 0; deg <= 360; deg++) {
      const a = (deg * Math.PI) / 180;
      const { dx, dy } = lockDragDelta(crop, handle, 0.1 * Math.cos(a), 0.1 * Math.sin(a), W, H);
      const next = dragCrop(crop, handle, dx, dy, W, H, "1:1");
      assert.ok(Math.abs((next.w * W) / (next.h * H) - 1) < 1e-6);
      if (last !== null) assert.ok(Math.abs(next.w - last) < 0.005, `${handle} jumped at ${deg}`);
      last = next.w;
    }
  }
});
