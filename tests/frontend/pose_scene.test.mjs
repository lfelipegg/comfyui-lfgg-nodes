import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseScene } from "../../web/pose_studio/scene.mjs";

const fixture = (name) =>
  readFileSync(new URL(`../fixtures/pose_studio/${name}.json`, import.meta.url), "utf8");
const standing = fixture("standing");

test("the same standing scene and camera layout work in both runtimes", () => {
  assert.deepEqual(parseScene(standing, "front"), JSON.parse(standing));
  assert.throws(() => parseScene(standing, "side"), /camera_layout/);
});

for (const [path, value] of JSON.parse(fixture("invalid"))) {
  test("invalid scene field " + path, () => {
    const scene = JSON.parse(standing);
    const keys = path.split(".");
    const last = keys.pop();
    keys.reduce((obj, key) => obj[key], scene)[last] = value;
    assert.throws(() => parseScene(JSON.stringify(scene), "front"), /LFGG Pose Studio/);
  });
}

test("malformed, ambiguous, nested and oversized scenes fail before editing", () => {
  for (const bad of [
    null,
    "{",
    " ".repeat(524288) + standing,
    standing.replace('"rig": 1', '"rig": 1, "r\\u0069g": 1'),
    standing.replace("Figure 1", "\\ud800"),
    standing.replace("1.76", "1e999"),
    "[".repeat(2000) + "]".repeat(2000),
  ]) {
    assert.throws(() => parseScene(bad, "front"), /LFGG Pose Studio/);
  }
});

test("opening a legacy pose upgrades without moving it or touching the saved input", async () => {
  const { loadScene } = await import("../../web/pose_studio/scene.mjs");
  const old = JSON.parse(standing);
  old.figures[0].joints.leftElbow = [0, 0, 1, 0];
  const next = loadScene(JSON.stringify(old), "front");
  assert.equal(next.rig, 2);
  assert.deepEqual(next.figures[0].joints, old.figures[0].joints);
  assert.deepEqual(next.cameras, old.cameras);
  assert.deepEqual(loadScene(JSON.stringify(next), "front"), next);
});

test("revision 2 accepts pivots and rejects invalid plant, pole and contact targets", async () => {
  const { loadScene } = await import("../../web/pose_studio/scene.mjs");
  const scene = loadScene(standing, "front"),
    p = scene.figures[0];
  for (const k of ["pelvis", "upperChest", "leftClavicle", "rightHand", "leftFoot", "leftToes"])
    p.joints[k] = [0, 0, 0, 1];
  p.contacts.leftHand = { id: p.id, joint: "head", offset: [0, 0, 0.1] };
  p.plants.left = { mode: "flat", point: [0, 0, 0], rotation: [0, 0, 0, 1] };
  assert.deepEqual(parseScene(JSON.stringify(scene), "front"), scene);
  for (const patch of [
    { poles: { head: [0, 1, 0] } },
    { plants: { left: {} } },
    { contacts: { leftHand: { ...p.contacts.leftHand, id: "missing" } } },
    { contacts: { leftFoot: p.contacts.leftHand } },
  ]) {
    assert.throws(
      () => parseScene(JSON.stringify({ ...scene, figures: [{ ...p, ...patch }] }), "front"),
      /LFGG/,
    );
  }
});

test("every rotational pivot in the displayed skeleton can be saved in revision 2", async () => {
  const { loadScene } = await import("../../web/pose_studio/scene.mjs");
  const { skeleton } = await import("../../web/pose_studio/rig.mjs");
  const model = JSON.parse(
    readFileSync(new URL("../../web/pose_studio/rig.json", import.meta.url)),
  );
  const scene = loadScene(standing, "front"),
    p = scene.figures[0];
  for (const name of Object.keys(skeleton(p, model))) {
    if (name !== "root" && !/(Heel|Tip)$/.test(name)) p.joints[name] = [0, 0, 0, 1];
  }
  assert.deepEqual(parseScene(JSON.stringify(scene), "front"), scene);
});
