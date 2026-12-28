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

test("extreme panoramas and tall screenshots keep the chosen ratio through fit, drag, rotate and pixels", () => {
  const RATIO = { "1:1": 1, "3:4": 3 / 4, "16:9": 16 / 9 };
  for (const [W, H, aspect] of [[10000, 1000, "3:4"], [10000, 1000, "1:1"], [1000, 10000, "16:9"]]) {
    const ratio = RATIO[aspect];
    const near = (crop, tolerance, why) => {
      const { sw, sh } = computeCropPixels(W, H, crop);
      assert.ok(Math.abs(sw / sh / ratio - 1) < tolerance, `${why} ${W}x${H} ${aspect}: ${sw}x${sh}`);
    };
    const fit = fitCropToAspect(W, H, aspect);
    near(fit, 0.005, "fit");
    // 가장 크게 맞춘 영역은 짧은 변을 꽉 채운다.
    assert.ok(Math.abs(Math.max(fit.w, fit.h) - 1) < 1e-9 || Math.abs(Math.min(fit.w * W, fit.h * H) - 1000) < 1);

    for (const handle of ["nw", "ne", "sw", "se"]) {
      const inX = handle.includes("w") ? 1 : -1, inY = handle.includes("n") ? 1 : -1;
      for (const amount of [0, 0.3, 0.6, 1, 5]) {
        const { dx, dy } = lockDragDelta(fit, handle, inX * fit.w * amount, inY * fit.h * amount, W, H);
        const crop = dragCrop(fit, handle, dx, dy, W, H, aspect);
        assert.ok(Math.abs((crop.w * W) / (crop.h * H) / ratio - 1) < 1e-6, `drag ${handle} ${amount}`);
        assert.ok(crop.x >= 0 && crop.y >= 0 && crop.x + crop.w <= 1 + 1e-9 && crop.y + crop.h <= 1 + 1e-9);
        near(crop, 0.03, "drag " + handle);
        // 반대편 꼭짓점은 움직이지 않는다.
        assert.ok(Math.abs((inX === 1 ? crop.x + crop.w - fit.x - fit.w : crop.x - fit.x)) < 1e-9);
        assert.ok(Math.abs((inY === 1 ? crop.y + crop.h - fit.y - fit.h : crop.y - fit.y)) < 1e-9);
      }
      const half = dragCrop(fit, handle, inX * fit.w / 2, inY * fit.h / 2, W, H, aspect);
      assert.ok(Math.abs(half.w / fit.w - 0.5) < 1e-6, "실제로 줄어든다");
    }

    const turned = rotateEdit({ rotation: 0, aspect, crop: fit }, 90);
    const px = computeCropPixels(H, W, turned.crop);
    assert.ok(Math.abs(px.sh / px.sw / ratio - 1) < 0.005, "rotate");
  }
});

test("rotating left inverts rotating right, and 16:9 falls back to free on a quarter turn", () => {
  const start = { rotation: 0, aspect: "4:3", crop: { x: 0.1, y: 0.2, w: 0.5, h: 0.05 } };
  const left = rotateEdit(start, -90);
  assert.equal(left.rotation, 270);
  assert.equal(left.aspect, "3:4");
  for (const [k, v] of Object.entries({ x: 0.2, y: 0.4, w: 0.05, h: 0.5 })) assert.ok(Math.abs(left.crop[k] - v) < 1e-9, k);
  const back = rotateEdit(left, 90);
  assert.equal(back.rotation, 0);
  assert.equal(back.aspect, "4:3");
  for (const k of ["x", "y", "w", "h"]) assert.ok(Math.abs(back.crop[k] - start.crop[k]) < 1e-9, k);

  const wide = { rotation: 0, aspect: "16:9", crop: fitCropToAspect(1000, 10000, "16:9") };
  const quarter = rotateEdit(wide, 90);
  assert.equal(quarter.aspect, "free");
  assert.equal(rotateEdit(wide, 180).aspect, "16:9");
  // 자유 비율로 바뀐 작은 영역을 잡기만 해도 커지지 않는다.
  const held = dragCrop(quarter.crop, "se", 0, 0, 10000, 1000, "free");
  for (const k of ["x", "y", "w", "h"]) assert.ok(Math.abs(held[k] - quarter.crop[k]) < 1e-9, k);
});

test("hasPhotoEdit checks rotation and crop threshold boundaries and defaultPhotoEdit restores cleanly", () => {
  // null/undefined/빈 객체와 360도 배수 회전은 편집 없음으로 본다.
  assert.equal(hasPhotoEdit(null), false);
  assert.equal(hasPhotoEdit(undefined), false);
  assert.equal(hasPhotoEdit({}), false);
  assert.equal(hasPhotoEdit({ rotation: 360, aspect: "free", crop: { x: 0, y: 0, w: 1, h: 1 } }), false);
  assert.equal(hasPhotoEdit({ rotation: -360, aspect: "1:1", crop: { x: 0, y: 0, w: 1, h: 1 } }), false);

  for (const deg of [90, -90, 180, 270]) {
    assert.equal(hasPhotoEdit({ ...defaultPhotoEdit(), rotation: deg }), true, `rotation ${deg}`);
  }

  // 크롭 허용 오차(0.002) 이내는 편집 없음, 초과는 편집 있음으로 판정한다.
  assert.equal(hasPhotoEdit({ rotation: 0, aspect: "free", crop: { x: 0.0019, y: 0, w: 0.9981, h: 1 } }), false);
  assert.equal(hasPhotoEdit({ rotation: 0, aspect: "free", crop: { x: 0, y: 0.0019, w: 1, h: 0.9981 } }), false);
  assert.equal(hasPhotoEdit({ rotation: 0, aspect: "free", crop: { x: 0.0021, y: 0, w: 0.9979, h: 1 } }), true);
  assert.equal(hasPhotoEdit({ rotation: 0, aspect: "free", crop: { x: 0, y: 0.0021, w: 1, h: 0.9979 } }), true);
  assert.equal(hasPhotoEdit({ rotation: 0, aspect: "free", crop: { x: 0, y: 0, w: 0.997, h: 1 } }), true);
  assert.equal(hasPhotoEdit({ rotation: 0, aspect: "free", crop: { x: 0, y: 0, w: 1, h: 0.997 } }), true);

  // 회전·자르기 후 defaultPhotoEdit()으로 복원하면 초기 상태와 동일하고 새 인스턴스를 반환한다.
  const edited = rotateEdit({
    rotation: 0,
    aspect: "1:1",
    crop: fitCropToAspect(4000, 3000, "1:1"),
  }, 90);
  assert.equal(hasPhotoEdit(edited), true);

  const resetA = defaultPhotoEdit();
  const resetB = defaultPhotoEdit();
  assert.equal(hasPhotoEdit(resetA), false);
  assert.deepEqual(resetA, { rotation: 0, aspect: "free", crop: { x: 0, y: 0, w: 1, h: 1 } });
  resetA.crop.x = 0.2;
  assert.equal(resetB.crop.x, 0);
});
