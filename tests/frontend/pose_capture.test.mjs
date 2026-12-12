import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { inspectStill } from "../../web/pose_studio/capture.mjs";

const png = new Uint8Array(
  await readFile(new URL("../../workflows/load_and_crop_image.png", import.meta.url)),
);

test("guide headers are bounded before decode", () => {
  assert.deepEqual(inspectStill(png, "image/png"), { width: 6, height: 4, type: "image/png" });
  assert.throws(() => inspectStill(png, "image/jpeg"), /type/i);
  for (const bad of [png.slice(0, 20), png.slice(0, -12), new Uint8Array(4)]) {
    assert.throws(() => inspectStill(bad, "image/png"));
  }
  const large = png.slice();
  new DataView(large.buffer).setUint32(16, 24000001);
  assert.throws(() => inspectStill(large, "image/png"), /pixels/);
});

test("local assets are verified before any import and malformed views are rejected", async () => {
  const { verifyToolkit, validateSet } = await import("../../web/pose_studio/capture.mjs");
  const files = [
    "ort.wasm.min.mjs",
    "ort-wasm-simd-threaded.mjs",
    "ort-wasm-simd-threaded.wasm",
    "person_detection_mediapipe_2023mar.onnx",
    "pose_estimation_mediapipe_2023mar.onnx",
    "handpose_estimation_mediapipe_2023feb.onnx",
    "face_landmarker_Nx3x256x256.onnx",
  ].map((name) => new File(["x"], name));
  await assert.rejects(verifyToolkit(files), /digest/);
  await assert.rejects(verifyToolkit([]), /seven/);
  assert.throws(() => validateSet(Array(9).fill(files[0])), /eight/);
  assert.throws(() => validateSet(Array(5).fill({ size: 32 * 1024 * 1024 })), /128/);
});

test("estimated people keep common image positions and apparent scale after lifting", async () => {
  const { estimatePhoto } = await import("../../web/pose_studio/fit.mjs");
  const { skeleton } = await import("../../web/pose_studio/rig.mjs");
  const { project } = await import("../../web/pose_studio/preview.mjs");
  const model = JSON.parse(
    await readFile(new URL("../../web/pose_studio/rig.json", import.meta.url)),
  );
  function subject(x, s) {
    const points = Array.from({ length: 33 }, () => ({ confidence: 0 }));
    for (const [i, dx, dy] of [
      [11, 195, -460],
      [12, -195, -460],
      [23, 92, 0],
      [24, -92, 0],
      [13, 250, -167],
      [14, -250, -167],
    ])
      points[i] = { x: x + dx * s, y: 400 + dy * s, z: 0, confidence: 1 };
    return { points };
  }
  const { figures, camera } = estimatePhoto(
    { width: 1000, height: 800, people: [subject(200, 0.4), subject(800, 0.2)] },
    model,
  );
  assert.ok(figures[0].position[2] > figures[1].position[2]);
  for (const [i, f] of figures.entries()) {
    const hip = skeleton(f, model).leftHip.point;
    const [x, y] = project(hip, camera, 1000, 800);
    assert.ok(Math.abs(x - [236.8, 818.4][i]) < 1 && Math.abs(y - 400) < 1);
    assert.deepEqual(f.pins, {});
  }
});

test("review maps replacements explicitly and never drops people or overwrites the source", async () => {
  const { mergeFigures, neutral } = await import("../../web/pose_studio/fit.mjs");
  const people = Array.from({ length: 6 }, (_, i) => neutral(i));
  const first = people[0],
    next = neutral(9);
  next.position[0] = 2;
  assert.throws(() => mergeFigures(people, [{ figure: next }]), /six/);
  assert.throws(() => mergeFigures(people, [{ figure: next, target: "missing" }]), /match/);
  assert.throws(
    () =>
      mergeFigures(people, [
        { figure: next, target: first.id },
        { figure: next, target: first.id },
      ]),
    /match/,
  );
  const result = mergeFigures(people, [{ figure: next, target: first.id }]);
  assert.equal(result[0].position[0], 2);
  assert.equal(first.position[0], 0);
  assert.equal(result[0].id, first.id);
  assert.deepEqual(result.slice(1), people.slice(1));
});

test("feature refinement bends only the observed hand and opens the jaw from supported landmarks", async () => {
  const { applyFeatures, neutral } = await import("../../web/pose_studio/fit.mjs");
  const f = neutral(0);
  const hand = new Float32Array(63),
    face = new Float32Array(478 * 3);
  hand.set([0, 1, 0, 0, 2, 0, 0, 2, 1, 0, 2, 2], 5 * 3);
  const set = (i, x, y) => face.set([x, y, 0], i * 3);
  set(33, 10, 10);
  set(263, 110, 10);
  set(13, 60, 40);
  set(14, 60, 65);
  applyFeatures(f, [
    { left: { points: hand, confidence: 1 }, face: { points: face, confidence: 1 } },
  ]);
  assert.ok(f.face.jaw > 0.7);
  assert.ok(f.joints.leftIndex2[0] > 0.6);
  assert.equal(f.joints.rightIndex2, undefined);
});

test("a cancelled analysis does not start a worker or retain the selection", async () => {
  const { estimate } = await import("../../web/pose_studio/capture.mjs");
  const controller = new AbortController();
  controller.abort();
  assert.throws(() => estimate([new File(["x"], "view.jpg")], [], controller.signal), {
    name: "AbortError",
  });
});
