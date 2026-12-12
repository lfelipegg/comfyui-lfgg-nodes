import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { add, distance, skeleton } from "../../web/pose_studio/rig.mjs";
import { project } from "../../web/pose_studio/preview.mjs";
import {
  orbit,
  dolly,
  pan,
  angles,
  orientation,
  viewpoint,
} from "../../web/pose_studio/camera.mjs";

const fixture = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)));
const scene = () => fixture("../fixtures/pose_studio/standing.json");
const model = fixture("../../web/pose_studio/rig.json");
const close = (a, b) => assert.ok(distance(a, b) < 1e-6, JSON.stringify([a, b]));
test("a panned wrist stays in the same pixel during orbit and distance edits", () => {
  const {
    figures: [p],
    cameras: [c],
  } = scene();
  const wrist = skeleton(p, model).leftWrist.point;
  c.position = add(wrist, [-0.02, 0, 0.5]);
  c.fov = 30;
  const pixel = () => project(wrist, c, 672, 1008).slice(0, 2);
  const before = pixel();
  assert.deepEqual(before.map(Math.round), [411, 504]);
  orbit(c, wrist, 45);
  close(pixel(), before);
  orbit(c, wrist, -12, 35);
  dolly(c, wrist, 0.31);
  close(pixel(), before);
  assert.equal(c.fov, 30);
  close([distance(c.position, wrist)], [0.31]);
  pan(c, wrist, 30, -40, 1008);
  close(pixel(), add(before, [30, -40]));
  assert.deepEqual(Object.keys(viewpoint(c)).sort(), ["fov", "position", "rotation"]);
});
test("precise yaw pitch and roll survive composition including overhead", () => {
  for (const a of [
    [23, 41, -16],
    [-90, 28, 0],
    [0, 180, 0],
  ])
    close(angles(orientation(...a)), a);
});

import {
  targetFrame,
  fitView,
  angleView,
  visible,
  intersects,
} from "../../web/pose_studio/framing.mjs";
import { axisAngle, axes, rotate } from "../../web/pose_studio/rig.mjs";
test("oblique fits use the posed surface, head and fingertips on both axes", () => {
  const s = scene(),
    p = s.figures[0],
    c = s.cameras[0];
  p.joints.leftShoulder = axisAngle(axes[0], -2.7);
  p.joints.leftHip = axisAngle(axes[0], -1.3);
  p.joints.leftKnee = axisAngle(axes[0], 2);
  s.figures.push({ ...structuredClone(p), id: "other", position: [6, 0, 1] });
  for (const kind of ["all", "figure", "waist", "face", "left", "right", "joint"]) {
    const target = targetFrame(s, { kind, id: p.id, joint: "leftWrist" }, model);
    for (const ratio of [2 / 3, 1, 2]) {
      const view = fitView({ ...c, rotation: orientation(28, 37, 14) }, target, ratio);
      for (const point of target.points) {
        const [x, y, z] = project(point, view, ratio, 1);
        assert.ok(
          z >= 0.02 &&
            x >= 0.04999 * ratio &&
            x <= 0.95001 * ratio &&
            y >= 0.04999 &&
            y <= 0.95001,
          kind,
        );
      }
      assert.equal(view.fov, c.fov);
    }
  }
});
test("a lost narrow shot recovers, widens only if needed and rejects impossible fits", () => {
  const s = scene(),
    c = s.cameras[0];
  c.position = [10, 0, 1];
  c.fov = 5;
  assert.equal(visible(s, c, 1, model), false);
  const target = targetFrame(s, { kind: "all" }, model);
  const fixed = fitView(c, target, 0.05);
  assert.ok(fixed.fov > 5 && fixed.fov <= 120);
  assert.equal(visible(s, fixed, 0.05, model), true);
  assert.throws(() => fitView(c, target, 0.0001), /fit/);
  assert.deepEqual(c.position, [10, 0, 1]);
});
test("triangle crosses frame with no vertex inside, including near clipping", () => {
  assert.ok(
    intersects([
      [-3, 2, 1],
      [3, 2, 1],
      [0, -4, 1],
    ]),
  );
  assert.ok(
    intersects([
      [-3, 0, 1],
      [3, 0, 1],
      [0, 1, -0.1],
    ]),
  );
  assert.ok(
    !intersects([
      [3, 0, 1],
      [0, 3, 1],
      [5, 5, 1],
    ]),
  );
  assert.ok(
    !intersects([
      [0, 0, 0.01],
      [0, 0.01, 0.01],
      [0.01, 0, 0.01],
    ]),
  );
});
test("angle presets use figure facing, reset roll and preserve placement overhead", () => {
  const s = scene(),
    c = s.cameras[0],
    p = s.figures[0];
  p.rotation = orientation(0, 42);
  const t = targetFrame(s, { kind: "face", id: p.id }, model);
  Object.assign(c, fitView(c, t, 1));
  pan(c, t.point, 20, 15, 500);
  orbit(c, t.point, 18, 4);
  const before = project(t.point, c, 500, 500);
  angleView(c, t, "Overhead");
  angleView(c, t, "Overhead");
  close(project(t.point, c, 500, 500), before);
  close(rotate(c.rotation, axes[2]), axes[1]);
  angleView(c, t, "Front");
  close(c.rotation, p.rotation);
});

import { restoreShots, resolveFollow } from "../../web/pose_studio/follow.mjs";
import { record, restoreMeasurements } from "../../web/pose_studio/measurements.mjs";
test("locks restore by ID, without moving cameras or guessing missing subjects", () => {
  const s = scene(),
    before = structuredClone(s);
  const initial = restoreShots(s, undefined, model);
  assert.equal(initial.front.follow, "off");
  initial.front.follow = "rotation";
  const restored = restoreShots(s, JSON.parse(JSON.stringify(initial)), model);
  assert.deepEqual(restored, initial);
  assert.deepEqual(s, before);
  restored.front.target.id = "missing";
  assert.deepEqual(restoreShots(s, restored, model).front, { target: null, follow: "off" });
  for (const bad of [
    { target: { kind: "all" }, follow: "rotation" },
    { target: { kind: "joint", joint: "constructor", id: "person1" }, follow: "position" },
    { ...initial.front, photo: "x" },
  ])
    assert.equal(restoreShots(s, { front: bad }, model).front.follow, "off");
  const records = [record(s.figures[0], {}, model)];
  s.cameras[0].fov = 70;
  assert.deepEqual(restoreMeasurements(s.figures, records, model), records);
});
test("three locks resolve the same final hand motion together and survive target removal", () => {
  const s = scene(),
    p = s.figures[0],
    template = s.cameras[0],
    modes = ["off", "position", "rotation"];
  const target = { kind: "joint", joint: "leftHand", id: p.id };
  const anchor = skeleton(p, model).leftHand.point;
  s.cameras = modes.map((id) => ({
    ...structuredClone(template),
    id,
    position: add(anchor, [0.03, 0, 0.5]),
  }));
  const shots = Object.fromEntries(modes.map((follow) => [follow, { target, follow }]));
  const before = structuredClone(s);
  p.position = [0.6, 0.2, 0];
  p.joints.leftHand = orientation(0, 90);
  resolveFollow(before, s, shots, model);
  assert.deepEqual(s.cameras[0], before.cameras[0]);
  close(s.cameras[1].position, add(before.cameras[1].position, p.position));
  close(s.cameras[2].position, add(skeleton(p, model).leftHand.point, [0.5, 0, -0.03]));
  close(s.cameras[2].rotation, p.joints.leftHand);
  const saved = structuredClone(s);
  p.id = "replacement";
  resolveFollow(saved, s, shots, model);
  assert.deepEqual(s.cameras, saved.cameras);
  assert.ok(Object.values(shots).every((x) => !x.target && x.follow === "off"));
});
test("group translation, new offsets and position limits resolve independently", () => {
  const s = scene(),
    first = s.cameras[0],
    p = s.figures[0];
  const second = { ...structuredClone(first), id: "second", position: [99.9, 0, 3] };
  s.cameras.push(second);
  const shots = {
    front: { target: { kind: "all" }, follow: "position" },
    second: { target: { kind: "figure", id: p.id }, follow: "position" },
  };
  first.position[1] += 1;
  const before = structuredClone(s);
  p.position[0] += 0.5;
  assert.equal(resolveFollow(before, s, shots, model).length, 1);
  close(first.position, [0.5, 1.88, 3]);
  assert.deepEqual(second, before.cameras[1]);
  assert.equal(shots.second.follow, "off");
  const moved = structuredClone(s);
  first.position[0] += 0.2;
  p.position[0] += 0.5;
  resolveFollow(moved, s, shots, model);
  close(first.position, [1.2, 1.88, 3]);
});

test("the joint target is a stable pivot and a different figure's edit cannot drift a lock", () => {
  const s = scene(),
    p = s.figures[0],
    c = s.cameras[0];
  s.figures.push({ ...structuredClone(p), id: "other" });
  const target = { kind: "joint", joint: "leftIndexTip", id: p.id };
  p.joints.leftIndex1 = orientation(20, 0);
  c.rotation = orientation(13, 24, 2);
  c.position = [0.3241, 0.2021, 1.1];
  const before = structuredClone(s);
  s.figures[1].position[0] = 1;
  resolveFollow(before, s, { front: { target, follow: "rotation" } }, model);
  assert.deepEqual(c, before.cameras[0]);
});
test("all production editor imports link without the host", async () => {
  await import("../../web/pose_studio/node.mjs");
  await import("../../web/pose_studio/camera_library.mjs");
});

import { loadScene } from "../../web/pose_studio/scene.mjs";
import { matchesAngle, pivotInFrame } from "../../web/pose_studio/framing.mjs";

function portrait() {
  const s = loadScene(JSON.stringify(scene()), "front");
  return {
    s,
    c: s.cameras[0],
    ratio: 672 / 1008,
    face: targetFrame(s, { kind: "face", id: "person1" }, model),
  };
}

function assertMargin(view, frame) {
  for (const point of frame.points) {
    const [x, y, z] = project(point, view, 672, 1008);
    assert.ok(z >= 0.02 && x >= 33.599 && x <= 638.401 && y >= 50.399 && y <= 957.601);
  }
}

test("Face then Left fits the same portrait as Left then Face", () => {
  const { c, face, ratio } = portrait();
  const first = fitView(c, face, ratio);
  const unfitted = viewpoint(first);
  angleView(unfitted, face, "Left");
  assert.ok(face.points.some((p) => project(p, unfitted, 672, 1008)[0] < 0));
  angleView(first, face, "Left", ratio);
  angleView(c, face, "Left");
  const second = fitView(c, face, ratio);
  assert.deepEqual(first, second);
  assertMargin(first, face);
  assert.ok(matchesAngle(first, face, "Left"));
  orbit(first, face.point, 1);
  assert.ok(!matchesAngle(first, face, "Left"));
});

test("manual angle and distance preserve placement while lens zoom can move a pivot outside", () => {
  const { c, face, ratio, s } = portrait();
  const view = fitView(c, face, ratio);
  pan(view, face.point, 200, 0, 1008);
  const pixel = () => project(face.point, view, 672, 1008).slice(0, 2);
  close(pixel(), [536, 504]);
  angleView(view, face, "Three-quarter left");
  dolly(view, face.point, 0.4);
  close(pixel(), [536, 504]);
  assert.equal(view.fov, 38);
  assert.ok(pivotInFrame(view, face.point, ratio));
  view.fov = 20;
  assert.equal(Math.round(pixel()[0]), 727);
  assert.ok(!pivotInFrame(view, face.point, ratio));
  assert.ok(visible(s, view, ratio, model));
  assert.ok(!pivotInFrame(c, [0, 0.88, 4], ratio));
});

test("pivot-only hand selection is recoverable without confusing projection and visibility", () => {
  const { s, c, face, ratio } = portrait();
  const hand = targetFrame(s, { kind: "left", id: "person1" }, model);
  const view = fitView(c, face, ratio);
  const pixel = () => project(hand.point, view, 672, 1008).slice(0, 2);
  assert.deepEqual(pixel().map(Math.round), [1250, 3747]);
  const initial = pixel();
  orbit(view, hand.point, 45);
  close(pixel(), initial);
  assert.ok(!pivotInFrame(view, hand.point, ratio));
  assert.ok(visible(s, view, ratio, model));
  const recovered = fitView(view, hand, ratio);
  assert.ok(pivotInFrame(recovered, hand.point, ratio));
  assertMargin(recovered, hand);
});

test("overhead group fits are atomic, even when the new orientation cannot fit", () => {
  const { s, c, ratio } = portrait();
  s.figures.push({ ...structuredClone(s.figures[0]), id: "two", position: [2, 0, -2] });
  const group = targetFrame(s, { kind: "all" }, model);
  angleView(c, group, "Overhead", ratio);
  assertMargin(c, group);
  assert.ok(matchesAngle(c, group, "Overhead"));
  const saved = structuredClone(c);
  assert.throws(() => angleView(c, group, "Back", 0.0001), /Cannot fit/);
  assert.throws(() => targetFrame(s, { kind: "face", id: "gone" }, model), /removed/);
  assert.throws(
    () => targetFrame(s, { kind: "joint", id: "two", joint: "missing" }, model),
    /Joint unavailable/,
  );
  assert.deepEqual(c, saved);
});
