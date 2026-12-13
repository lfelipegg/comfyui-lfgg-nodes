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

test("pelvis, chest, clavicle, palm and toe articulation carry only their descendants", () => {
  for (const [key, child, still] of [
    ["pelvis", "leftHip", "root"],
    ["upperChest", "neck", "spine"],
    ["leftClavicle", "leftShoulder", "rightShoulder"],
    ["leftHand", "leftIndexTip", "leftWrist"],
    ["leftFoot", "leftToes", "leftAnkle"],
    ["leftToes", "leftToeTip", "leftFoot"],
  ]) {
    const p = figure(),
      before = skeleton(p, model);
    p.joints[key] = axisAngle([0, 1, 0], 0.75);
    const after = skeleton(p, model);
    assert.notDeepEqual(before[child].point, after[child].point, key);
    close(before[still].point, after[still].point);
  }
});

test("dragging across the old pole singularity preserves bend continuity and reach", () => {
  const p = figure(),
    s = skeleton(p, model).leftShoulder.point;
  let last;
  for (const x of [-0.002, -0.001, 0, 0.001, 0.002]) {
    const goal = [s[0] + x, s[1], s[2] + 0.48];
    solve(p, model, { leftWrist: goal });
    const b = skeleton(p, model);
    close(b.leftWrist.point, goal);
    if (last) close(b.leftElbow.point, last, 0.005);
    last = b.leftElbow.point;
    close(p.joints.leftElbow.slice(1, 3), [0, 0]);
  }
});

test("world rotation respects joint limits, explicit override and bilateral symmetry", async () => {
  const { turnJoint, mirrorPose } = await import("../../web/pose_studio/rig.mjs");
  const p = figure();
  turnJoint(p, model, "leftKnee", [1, 0, 0], -1, false);
  close(p.joints.leftKnee, [0, 0, 0, 1]);
  p.overrides = ["leftKnee"];
  turnJoint(p, model, "leftKnee", [1, 0, 0], -1, false);
  close(p.joints.leftKnee, axisAngle([1, 0, 0], -1));
  p.rotation = axisAngle([0, 1, 0], 1);
  turnJoint(p, model, "leftWrist", [1, 0, 0], 0.2, true);
  assert.ok(Math.abs(p.joints.leftWrist[2]) > 0.05);
  mirrorPose(p, "left");
  const [x, y, z, w] = p.joints.leftWrist;
  close(p.joints.rightWrist, [x, -y, -z, w]);
});

test("whole body reach recruits clavicle and trunk while the soles stay planted", async () => {
  const { plantNearby, pose } = await import("../../web/pose_studio/posing.mjs");
  const p = figure(),
    scene = { figures: [p], autoPlant: true, floor: 0 };
  Object.assign(p, { plants: {}, poles: {}, contacts: {} });
  plantNearby(scene, p, model);
  const b = skeleton(p, model);
  assert.equal(p.plants.left.mode, "auto");
  pose(scene, p, model, "leftWrist", [0.85, 1.42, 0.24]);
  assert.ok(p.joints.leftClavicle && p.joints.spine);
  close(p.position, [0, 0, 0]);
  const after = skeleton(p, model);
  close(b.leftHeel.point, after.leftHeel.point, 0.004);
  assert.ok(after.leftWrist.point[0] > 0.8);
  p.position[1] -= 0.3;
  pose(scene, p, model);
  const crouch = skeleton(p, model);
  for (const side of ["left", "right"]) {
    close(crouch[side + "Heel"].point, b[side + "Heel"].point, 0.004);
    close(crouch[side + "ToeTip"].point, b[side + "ToeTip"].point, 0.004);
  }
});

test("planting allows a tiptoe pivot and automatic release for a step", async () => {
  const { plantNearby, heelLift, pose } = await import("../../web/pose_studio/posing.mjs");
  const p = Object.assign(figure(), { plants: {}, poles: {}, contacts: {} });
  const scene = { figures: [p], floor: 0, autoPlant: true };
  plantNearby(scene, p, model);
  heelLift(p, "left", 32);
  pose(scene, p, model);
  const b = skeleton(p, model);
  assert.ok(b.leftHeel.point[1] > 0.07);
  assert.ok(Math.abs(b.leftToeTip.point[1]) < 0.02);
  pose(scene, p, model, "rightAnkle", [-0.15, 0.26, 0.18]);
  assert.ok(!p.plants.right);
  assert.ok(p.plants.left);
});
test("a contact follows the other figure while an explicit wrist pin wins", async () => {
  const { attach, followContacts, contactPoint } = await import("../../web/pose_studio/posing.mjs");
  const [a, b] = ["a", "b"].map((id) =>
    Object.assign(figure(), { id, plants: {}, poles: {}, contacts: {} }),
  );
  b.position[0] = 0.59;
  const scene = { figures: [a, b], floor: 0, autoPlant: false };
  const goal = skeleton(b, model).rightHand.point;
  attach(a, "leftHand", b, "rightHand", goal, model);
  b.position[2] += 0.08;
  followContacts(scene, model);
  close(skeleton(a, model).leftHand.point, contactPoint(scene, a.contacts.leftHand, model), 0.006);
  a.pins.leftWrist = skeleton(a, model).leftWrist.point;
  b.position[2] += 0.04;
  followContacts(scene, model);
  close(skeleton(a, model).leftWrist.point, a.pins.leftWrist);
});

test("picking chooses the visible figure and a real point on its skin", async () => {
  const { pickSurface } = await import("../../web/pose_studio/preview.mjs");
  const a = figure(),
    b = figure();
  b.position[2] = 0.55;
  const camera = fixture("../fixtures/pose_studio/standing.json").cameras[0];
  const hit = pickSurface([a, b], model, camera, 256, 256, 512, 512);
  assert.equal(hit.person, b);
  assert.ok(hit.point[2] > 0.6);
  assert.equal(pickSurface([a, b], model, camera, 0, 0, 512, 512), null);
});

test("moving a foot behind the figure respects hip extension and reports lost reach", async () => {
  const { limits, euler } = await import("../../web/pose_studio/rig.mjs");
  const p = figure(),
    goal = [0.12, 1.22, -0.61];
  const error = solve(p, model, { leftAnkle: goal });
  for (const joint of ["leftHip", "leftKnee"])
    euler(p.joints[joint]).forEach((v, i) => {
      const [lo, hi] = limits(joint)[i];
      assert.ok(v >= lo - 1e-6 && v <= hi + 1e-6, joint + " " + v);
    });
  assert.ok(error.leftAnkle > 0.1);
});

test("a planted foot can roll onto its forefoot when the pelvis rises", async () => {
  const { plantNearby, pose } = await import("../../web/pose_studio/posing.mjs");
  const p = Object.assign(figure(), { poles: {}, plants: {}, contacts: {} });
  const scene = { figures: [p], autoPlant: true, floor: 0 };
  plantNearby(scene, p, model);
  p.position[1] += 0.046;
  pose(scene, p, model);
  const b = skeleton(p, model);
  assert.ok(b.leftHeel.point[1] > 0.05);
  assert.ok(b.leftToeTip.point[1] < 0.02);
  p.position[1] = 0;
  pose(scene, p, model);
  assert.ok(skeleton(p, model).leftHeel.point[1] < 0.003);
});

test("shared endpoint edits solve both arms and report the actual remaining gap", async () => {
  const { moveTarget } = await import("../../web/pose_studio/posing.mjs");
  const p = Object.assign(figure(), { poles: {}, plants: {}, contacts: {} });
  const scene = { figures: [p], autoPlant: true, floor: 0 };
  const goal = [0.28, 1.12, 0.35];
  assert.ok(moveTarget(scene, p, model, "leftWrist", goal, { mirror: true }) < 0.001);
  const b = skeleton(p, model);
  close(b.rightWrist.point, [-0.28, 1.12, 0.35]);
  close(b.leftWrist.point, goal);
  assert.ok(moveTarget(scene, p, model, "leftHand", [3, 2, 0], {}) > 1);
});

test("assisted reaches yield to the other wrist pin and both planted soles", async () => {
  const { pose, plantNearby, sole } = await import("../../web/pose_studio/posing.mjs");
  const p = Object.assign(figure(), { poles: {}, plants: {}, contacts: {} });
  const scene = { figures: [p], autoPlant: true, floor: 0 };
  plantNearby(scene, p, model);
  p.pins.rightWrist = skeleton(p, model).rightWrist.point;
  const errors = pose(scene, p, model, "leftWrist", [1.4, 1, 0]);
  const b = skeleton(p, model);
  close(b.rightWrist.point, p.pins.rightWrist, 0.001);
  for (const side of ["left", "right"]) close(sole(p, b, side), p.plants[side].point, 0.002);
  assert.ok(errors.leftWrist > 0.3);
  assert.ok(p.joints.leftClavicle);
});

test("direct knee rotation releases only automatic support on the edited side", async () => {
  const { plant, plantNearby, prepareRotation, pose } =
    await import("../../web/pose_studio/posing.mjs");
  const { turnJoint } = await import("../../web/pose_studio/rig.mjs");
  const p = Object.assign(figure(), { poles: {}, plants: {}, contacts: {} });
  const scene = { figures: [p], autoPlant: true, floor: 0 };
  plantNearby(scene, p, model);
  prepareRotation(p, "leftKnee");
  turnJoint(p, model, "leftKnee", [1, 0, 0], 0.7);
  pose(scene, p, model);
  assert.ok(skeleton(p, model).leftAnkle.point[2] < -0.18);
  assert.ok(p.plants.right);
  plant(scene, p, model, "left");
  prepareRotation(p, "leftKnee");
  assert.equal(p.plants.left.mode, "flat");
});

test("camera budget counts created views, labels linked estimates and includes the cap", async () => {
  const { cameraBudget } = await import("../../web/pose_studio/editor.mjs");
  assert.match(cameraBudget([2048, 2048], 1, true), /estimate.*2048 × 2048 × 1.*4,194,304/i);
  assert.match(cameraBudget([2048, 2048], 4), /16,777,216 \/ 16,777,216/);
  assert.doesNotMatch(cameraBudget([2048, 2048], 4), /Over/);
  assert.match(cameraBudget([2048, 2048], 5), /Over/);
  assert.match(cameraBudget(undefined, 1), /No aligned/);
});
