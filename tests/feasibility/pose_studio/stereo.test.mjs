import test from "node:test";
import assert from "node:assert/strict";
import { recover } from "./stereo.mjs";

const left = { x: 0, pixels: [640, 360] };
const right = { x: 0.6, pixels: [440, 360] };

test("the plan's two pinholes recover a point one meter above the origin", () => {
  const [x, y, z] = recover(left, right);
  assert.ok(Math.hypot(x, y - 1, z) < 1e-12);
});

test("insufficient evidence stays unmeasured", () => {
  assert.equal(recover(left, null), null);
  assert.equal(recover(left, { ...right, x: 0.0003, pixels: [639.9, 360] }), null);
  assert.equal(recover(left, { ...right, pixels: [840, 360] }), null);
  assert.equal(recover(left, { ...right, pixels: [442, 300] }), null);
  assert.equal(recover({ ...left, person: 1 }, { ...right, person: 2 }), null);
});

test("barrel distortion k1 = -0.2, at normalized x=0.5 and x=0.3", () => {
  const recovered = recover({ x: 0, pixels: [1115, 360] }, { x: 0.6, pixels: [934.6, 360] }, -0.2);
  assert.ok(Math.hypot(recovered[0] - 1.5, recovered[1] - 1, recovered[2]) < 1e-6);
});

test("one versus four pixels of disparity error at 3 m", () => {
  const depthError = (dx) => Math.abs(recover(left, { x: 0.6, pixels: [440 + dx, 360] })[2]);
  assert.ok(depthError(1) > 0.015 && depthError(1) < 0.016);
  assert.ok(depthError(4) > 0.061 && depthError(4) < 0.062);
});

test("an occluded joint with plausible coordinates cannot be measured", () => {
  assert.equal(recover({ ...left, visible: false }, right), null);
  assert.equal(recover(left, { ...right, visible: false }), null);
});

test("the parallel trial rejects unsupported lens models", () => {
  assert.throws(() => recover(left, right, [0.02, 0, 0.03, 0, 0]), /k1/);
});
