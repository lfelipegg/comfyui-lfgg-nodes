import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { orientation, pan, dolly } from "../../web/pose_studio/camera.mjs";
import { project } from "../../web/pose_studio/preview.mjs";
import { distance } from "../../web/pose_studio/rig.mjs";
import { fitView, targetFrame, fitDistance } from "../../web/pose_studio/framing.mjs";
import {
  save,
  recall,
  encode,
  decode,
  readBackup,
  merge,
  collection,
  maxBytes,
} from "../../web/pose_studio/camera_presets.mjs";
const model = JSON.parse(readFileSync("web/pose_studio/rig.json"));
function sample(type = "relative") {
  const s = JSON.parse(readFileSync("tests/fixtures/pose_studio/standing.json")),
    c = s.cameras[0];
  const shot = { target: { kind: "face", id: s.figures[0].id }, follow: "rotation" };
  const t = targetFrame(s, shot.target, model);
  c.background = { zoom: 2, x: 0.23, y: 0.7 };
  c.rotation = orientation(5, 23, 6);
  Object.assign(c, fitView(c, t, 2 / 3));
  dolly(c, t.point, 0.9 * distance(c.position, t.point));
  pan(c, t.point, 30, -40, 900);
  const preset = save("Portrait", type, c, shot, s, 2 / 3, model);
  return { s, c, shot, preset };
}
const close = (a, b) => assert.ok(distance(a, b) < 1e-6, JSON.stringify([a, b]));
test("relative presets preserve off-center composition, zoom and crop across sizes and builds", () => {
  const { s, c, preset } = sample();
  assert.ok(!encode([preset]).includes("person1"));
  const p = decode(encode([preset]))[0];
  const copy = recall(p, s, "person1", 2 / 3, model);
  close(copy.view.position, c.position);
  close(copy.view.rotation, c.rotation);
  assert.deepEqual(copy.view.background, c.background);
  Object.assign(s.figures[0], {
    id: "new",
    height: 2.1,
    build: 1.15,
    rotation: orientation(0, 41),
  });
  const { view, shot } = recall(p, s, "new", 1.5, model);
  assert.deepEqual(shot, { target: { kind: "face", id: "new" }, follow: "rotation" });
  const t = targetFrame(s, shot.target, model);
  close(project(t.point, view, 1500, 1000).slice(0, 2), [825, 500 - (40 / 900) * 1000]);
  close([distance(t.point, view.position) / fitDistance(view, t, 1.5)], [preset.scale]);
  close(view.rotation, orientation(5, 64, 6));
});
test("exact recall omits camera identity and refuses an empty shot", () => {
  const { s, c, preset } = sample("exact");
  const { view, shot } = recall(preset, s, "person1", 1, model);
  const { name, id, ...expected } = c;
  assert.deepEqual(view, expected);
  assert.equal(shot.follow, "off");
  preset.position = [90, 90, 1];
  assert.throws(() => recall(preset, s, "person1", 1, model), /misses/);
  assert.deepEqual(s.cameras[0], c);
});
test("camera backups are bounded, versioned, strict and reject attachments", async () => {
  const { preset: p } = sample();
  const text = encode([p]);
  const full = Array.from({ length: 512 }, (_, i) => ({ ...p, id: "shot" + i }));
  assert.equal(decode(encode(full)).length, 512);
  assert.throws(() => encode([...full, p]));
  assert.throws(() => encode([p, p]));
  for (const bad of [
    text.replace('"version":1', '"version":2'),
    text.replace('"name":', '"name":"X","name":'),
    JSON.stringify({ version: 1, entries: [] }),
    "[".repeat(20) + "]".repeat(20),
  ])
    assert.throws(() => decode(bad));
  for (const invalid of [
    { image: "x" },
    { name: "x".repeat(65) },
    { follow: "spin" },
    { rotation: [0, 0, 0, 0] },
    { fov: NaN },
    { target: { kind: "joint", joint: "no" } },
    { target: { kind: "face", id: "p" } },
    { background: { x: 0.2, y: 1, zoom: 17 } },
    { placement: [0, Infinity] },
  ])
    assert.throws(() => encode([{ ...p, ...invalid }]));
  await assert.rejects(
    readBackup({
      size: maxBytes + 1,
      arrayBuffer() {
        assert.fail();
      },
    }),
    /KiB/,
  );
  await assert.rejects(readBackup(new Blob([new Uint8Array([255])])));
  const both = merge([p], [p]);
  assert.equal(both.length, 2);
  assert.notEqual(both[0].id, both[1].id);
  assert.equal(merge([p], [p], ["replace"]).length, 1);
  assert.throws(() => merge([p], [p, p], ["replace", "replace"]));
});
test("camera writes reject stale snapshots and quota errors without losing export", async () => {
  const { preset: p } = sample();
  for (const stale of [true, false]) {
    const storage = {
      open() {
        const read = { result: stale ? encode([p]) : undefined };
        const tx = {
          abort() {
            tx.onabort();
          },
          objectStore: () => ({
            get: () => read,
            put() {
              throw Error("Quota");
            },
          }),
        };
        const req = { result: { transaction: () => tx, close() {} } };
        queueMicrotask(() => {
          req.onsuccess();
          read.onsuccess();
        });
        return req;
      },
    };
    await assert.rejects(collection([], [p], storage), stale ? /another tab/ : /Quota/);
    assert.deepEqual(decode(encode([p])), [p]);
  }
});
