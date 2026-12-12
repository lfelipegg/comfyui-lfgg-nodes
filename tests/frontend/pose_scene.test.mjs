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
