import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { skeleton, solve, rotate, axisAngle } from "../../web/pose_studio/rig.mjs";

const fixture = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)));
const figure = () => fixture("../fixtures/pose_studio/standing.json").figures[0];
const model = fixture("../../web/pose_studio/rig.json");
const close = (a, b, eps = 1e-6) =>
  assert.ok(Math.hypot(...a.map((v, i) => v - b[i])) < eps, JSON.stringify(a));

test("left elbow rotates the wrist about its pivot in the figure's local frame", () => {
  const p = figure();
  p.position = [1, 0, 0];
  p.joints.leftElbow = axisAngle([0, 0, 1], Math.PI / 2);
  const bones = skeleton(p, model);
  close(bones.leftWrist.point, [1.517, 1.093, 0.047]);
  close(bones.rightWrist.point, [0.729, 0.805, 0.047]);
  close(rotate(bones.leftWrist.rotation, [0, -1, 0]), [1, 0, 0]);
});

test("a crouch plants both ankles and a distant pin reports the remaining gap", () => {
  const p = figure();
  const initial = skeleton(p, model);
  p.pins = { leftAnkle: initial.leftAnkle.point, rightAnkle: initial.rightAnkle.point };
  p.position[1] -= 0.31;
  solve(p, model);
  const result = skeleton(p, model);
  close(result.leftAnkle.point, p.pins.leftAnkle);
  close(result.rightAnkle.point, p.pins.rightAnkle);
  assert.ok(result.leftKnee.point[2] > 0.23);
  p.pins.leftWrist = [3, 2, 1];
  assert.ok(solve(p, model).leftWrist > 2);
});

test("two people hold a handshake after a quarter turn", () => {
  for (const sign of [1, -1]) {
    const p = figure();
    p.position = [sign * 0.35, 0, 0];
    p.rotation = axisAngle([0, 1, 0], (-sign * Math.PI) / 2);
    const hand = sign === 1 ? "rightWrist" : "leftWrist";
    p.pins[hand] = [0, 1.19, 0];
    assert.ok(solve(p, model)[hand] < 1e-5);
  }
});

test("a fingertip moves while its wrist remains pinned", () => {
  const p = figure();
  const original = skeleton(p, model);
  p.pins.leftWrist = original.leftWrist.point;
  p.pins.leftIndexTip = [0.243, 0.674, 0.02];
  const errors = solve(p, model);
  assert.ok(errors.leftWrist < 1e-5);
  assert.ok(errors.leftIndexTip < 0.001);
});

test("proportions displace the entire downstream chain, before rotations", () => {
  const p = figure();
  const before = skeleton(p, model);
  p.lengths = { leftElbow: 1.25, rightHip: 0.8 };
  const after = skeleton(p, model);
  for (const name of ["leftWrist", "leftIndexTip"])
    close(
      after[name].point,
      before[name].point.map((x, i) => x + [0.021, -0.267, 0.061][i] * 0.25),
    );
  close(after.rightKnee.point, [-0.1048, 0.573, 0.0112]);
});
