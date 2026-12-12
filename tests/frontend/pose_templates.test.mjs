import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadScene } from "../../web/pose_studio/scene.mjs";
import { axisAngle, axes, skeleton, distance } from "../../web/pose_studio/rig.mjs";
import { contactPoint } from "../../web/pose_studio/posing.mjs";
import { catalog } from "../../web/pose_studio/catalog.mjs";
import { candidate, reflect, bottom } from "../../web/pose_studio/templates.mjs";

const model = JSON.parse(readFileSync("web/pose_studio/rig.json"));
const scene = () =>
  loadScene(readFileSync("tests/fixtures/pose_studio/standing.json", "utf8"), "front");
const entries = catalog(model);
const find = (name) => entries.find((t) => t.name === name);
const pilot = [
  "Tie a shoelace",
  "Chin in palm",
  "Runway pivot",
  "Sprint start",
  "Split leap",
  "Crow balance",
  "Reclining spinal twist",
  "Dance dip",
  "Help a friend walk",
  "Dance ripple",
  "Fan of five",
  "Team hands in",
];
for (const name of pilot)
  test(name + " • placement, reflection, floor and holds", () => {
    const t = find(name);
    assert.deepEqual(reflect(reflect(t)), t);
    const s = scene(),
      a = s.figures[0];
    a.rotation = axisAngle(axes[1], 0.9);
    a.position = [1, 0.33, -1];
    s.floor = -0.2;
    const original = structuredClone(s);
    const keep = candidate(s, t, model);
    assert.deepEqual(keep.scene.figures[0].position, a.position);
    assert.deepEqual(s, original);
    assert.deepEqual(keep.scene.cameras, s.cameras);
    for (const [height, build, shoulders, hips] of [
      [1.76, 1, 1, 1],
      [1.68, 0.82, 0.9, 0.95],
      [1.86, 1.16, 1.15, 1],
    ]) {
      Object.assign(a, { height, build, shoulders, hips });
      const result = candidate(s, t, model, { fit: true });
      assert.equal(result.blocked, false);
      for (const p of result.scene.figures) {
        const gap = bottom(p, model) - s.floor;
        assert.ok(
          name === "Split leap" ? gap > 0.08 : Math.abs(gap) < 0.01,
          name + " floor " + gap,
        );
        for (const [hand, c] of Object.entries(p.contacts)) {
          const error = distance(
            skeleton(p, model)[hand].point,
            contactPoint(result.scene, c, model),
          );
          assert.ok(error < 0.02, name + " " + hand + " " + error);
        }
      }
    }
  });

import { saveTemplate, encode, decode, merge, regions } from "../../web/pose_studio/collection.mjs";
test("partial keeps explicit neutral fingers and a noncontiguous selection", () => {
  const s = scene(),
    p = s.figures[0];
  p.joints.head = axisAngle(axes[1], 0.2);
  const t = saveTemplate([p], { name: "Test", parts: ["head", ...regions["Left index"]] });
  p.joints.rightIndex1 = p.joints.rightThumb2 = p.joints.head;
  const { scene: out } = candidate(s, t, model, { mirror: true, fit: true });
  assert.deepEqual(out.figures[0].joints.rightIndex1.map(Math.abs), [0, 0, 0, 1]);
  assert.deepEqual(out.figures[0].joints.rightThumb2, p.joints.rightThumb2);
  assert.deepEqual(out.figures[0].position, p.position);
  assert.equal(out.figures[0].joints.head[1], -p.joints.head[1]);
});
test("portable group has only relative data, preserves internal contacts, no private fields", () => {
  const { cast } = candidate(scene(), find("Team hands in"), model);
  cast[0].name = "Private";
  cast[0].pins.leftAnkle = [1, 2, 3];
  const t = saveTemplate(cast, { name: "Team" });
  const text = encode([t]);
  assert.doesNotMatch(text, /Private|person1|pins|position|lengths|camera/);
  const [copy] = decode(text);
  assert.equal(copy.roles[3].contacts.leftHand.role, 2);
  assert.notEqual(merge([t], [copy])[1].id, t.id);
  assert.equal(merge([t], [copy], ["skip"]).length, 1);
  assert.equal(merge([t], [copy], ["replace"]).length, 1);
  for (const bad of [
    text.replace('"rig":2', '"rig":3'),
    text.replace('"rig":2', '"rig":2,"rig":2'),
    text.replace('"role":0', '"role":8'),
    text.replace('"joints":{', '"joints":{"bad":[],'),
    text.replace('"tags":[]', '"tags":[],"url":"x"'),
    "[".repeat(14) + "]".repeat(14),
  ])
    assert.throws(() => decode(bad));
});
test("a partial pin conflict blocks until released, and incoming holds never move a bystander", () => {
  const s = scene(),
    p = s.figures[0];
  const part = saveTemplate([p], { name: "One", parts: ["leftIndex2"] });
  p.pins.leftIndexTip = [1, 2, 3];
  const trial = candidate(s, part, model);
  assert.ok(trial.blocked);
  assert.ok(!candidate(s, part, model, { release: [trial.conflicts[0].id] }).blocked);
  s.figures.push({
    ...structuredClone(p),
    id: "other",
    contacts: { rightHand: { id: p.id, joint: "chest", offset: [0, 0, 0] } },
  });
  const result = candidate(s, find("Sprint start"), model);
  assert.ok(result.blocked);
  assert.deepEqual(result.scene.figures[1], s.figures[1]);
  assert.throws(
    () => candidate(s, find("Team hands in"), model, { ids: [p.id, "", "", "", "", ""] }),
    /7 figures/,
  );
});
import { validateTemplate, readBackup } from "../../web/pose_studio/collection.mjs";
test("catalog quotas, metadata, contacts and geometry signatures", () => {
  const totals = [0, 0, 0, 0, 0, 0, 0],
    ids = new Set(),
    seen = new Set();
  for (const t of entries) {
    validateTemplate(t);
    totals[t.partial ? 0 : t.roles.length]++;
    assert.ok(!ids.has(t.id));
    ids.add(t.id);
    const signature = (x) =>
      JSON.stringify(x.roles.map((r) => [r.offset, r.rotation, Object.entries(r.joints).sort()]));
    assert.ok(!seen.has(signature(t)) && !seen.has(signature(reflect(t))), t.name);
    seen.add(signature(t));
  }
  assert.deepEqual(totals, [24, 112, 40, 12, 12, 12, 12]);
});
test("reject corrupt backups and cycles", async () => {
  await assert.rejects(readBackup(new Blob([new Uint8Array([255])])));
  await assert.rejects(readBackup({ size: 16777217 }));
  const copy = structuredClone(find("Team hands in"));
  copy.roles[0].contacts.leftHand = { role: 5, joint: "leftHand", offset: [0, 0, 0] };
  assert.throws(() => validateTemplate(copy), /Cyclic/);
});

test("keep placement shares the anchor's support plane for mixed stances", () => {
  const s = scene();
  s.figures[0].position[1] = 0.25;
  const { cast } = candidate(s, find("One up and one kneeling"), model);
  assert.equal(cast[0].position[1], 0.25);
  assert.ok(Math.abs(bottom(cast[0], model) - bottom(cast[1], model)) < 0.01);
});
test("neutral contact checks include all full arrangements", () => {
  for (const t of entries.filter((t) => t.roles.some((r) => Object.keys(r.contacts).length))) {
    const s = scene(),
      result = candidate(s, t, model, { fit: true });
    for (const p of result.cast)
      for (const [hand, c] of Object.entries(p.contacts)) {
        assert.ok(
          distance(skeleton(p, model)[hand].point, contactPoint(result.scene, c, model)) < 0.02,
          t.name,
        );
      }
  }
});
test("mixed heights, custom limb lengths, assignment and explicit releases", () => {
  const s = scene(),
    p = s.figures[0];
  const other = {
    ...structuredClone(p),
    id: "second",
    height: 2.6,
    lengths: { leftShoulder: 0.6, leftElbow: 0.6 },
  };
  s.figures.push(other);
  p.height = 0.8;
  p.position = [1, 1, 1];
  const t = find("Passing high five");
  const trial = candidate(s, t, model, { fit: true });
  assert.ok(trial.warnings.some((w) => w.includes("contact gap")));
  assert.deepEqual(trial.cast[1].lengths, other.lengths);
  assert.throws(() => candidate(s, t, model, { ids: [p.id, p.id] }));
  p.pins.leftWrist = [0.2, 1.4, 0.27];
  const result = candidate(s, find("Split leap"), model);
  assert.deepEqual(result.cast[0].pins, p.pins);
  assert.deepEqual(result.scene.figures[1], other);
  assert.deepEqual(
    candidate(s, find("Split leap"), model, { release: [result.conflicts[0].id] }).cast[0].pins,
    {},
  );
});
test("pinch touches, both bridge heels and seat are grounded, sprint and crow support", () => {
  const bones = (name) =>
    skeleton(candidate(scene(), find(name), model, { fit: true }).cast[0], model);
  const pinch = bones("Precision pinch");
  assert.ok(distance(pinch.leftIndexTip.point, pinch.leftThumbTip.point) < 0.017);
  for (const side of ["left", "right"]) {
    assert.ok(bones("Bridge")[side + "Heel"].point[1] < 0.012);
    assert.ok(bones("Sprint start")[side + "MiddleTip"].point[1] < 0.013);
    assert.ok(bones("Crow balance")[side + "Hand"].point[1] < 0.04);
  }
  assert.ok(bones("Cross-legged forward fold").pelvis.point[1] < 0.225);
});
import { limits, euler } from "../../web/pose_studio/rig.mjs";
import { neutral } from "../../web/pose_studio/fit.mjs";
import { collection } from "../../web/pose_studio/collection.mjs";

test("authored joints stay within the rig and solo silhouettes are distinct from mirrors", () => {
  const signatures = [];
  const sample = (t) => {
    const r = t.roles[0];
    const bones = skeleton({ ...neutral(0), joints: r.joints, rotation: r.rotation }, model);
    return Object.entries(bones)
      .filter(([k]) =>
        /^(head|chest)$|Elbow|Wrist|Hand|Knee|Ankle|ToeTip|Shoulder|MiddleTip/.test(k),
      )
      .flatMap(([, b]) => b.point.map((x, i) => x - bones.pelvis.point[i]));
  };
  for (const t of entries) {
    for (const r of t.roles)
      for (const [k, rotation] of Object.entries(r.joints)) {
        euler(rotation).forEach((value, i) => {
          const [a, b] = limits(k)[i];
          assert.ok(value >= a - 1e-5 && value <= b + 1e-5, t.name + " " + k);
        });
      }
    if (t.partial || t.roles.length !== 1) continue;
    const points = sample(t);
    for (const [name, other] of signatures) {
      const rms = distance(points, other) / Math.sqrt(points.length / 3);
      assert.ok(rms > 0.035, t.name + " resembles " + name + " " + rms);
    }
    signatures.push([t.name, points], [t.name, sample(reflect(t))]);
  }
});

test("backups respect envelope bounds, numeric and structural allowlists", () => {
  const t = saveTemplate(scene().figures, { name: "Backup" });
  const full = Array.from({ length: 512 }, (_, i) => ({ ...t, id: "entry" + i }));
  assert.equal(decode(encode(full)).length, 512);
  assert.throws(() => encode([...full, t]), /512/);
  assert.throws(() => encode([{ ...t, tags: ["a".repeat(33)] }]));
  for (const invalid of [
    [0, 0, 0, 0],
    [0, 0, 0, Infinity],
    ["0", 0, 0, 1],
  ]) {
    const bad = structuredClone(t);
    bad.roles[0].joints.head = invalid;
    assert.throws(() => encode([bad]));
  }
  const malformed = structuredClone(t);
  malformed.roles[0].contacts.leftHand = { role: 0, joint: "head", offset: [0, 1, 0] };
  assert.throws(() => encode([malformed]));
  assert.throws(() => merge([t], [t, t], ["replace", "replace"]));
});
test("failed and interrupted browser transactions never acknowledge a save", async () => {
  const t = saveTemplate(scene().figures, { name: "Backup" });
  await assert.rejects(
    collection([], [t], {
      open() {
        throw Error("Unavailable");
      },
    }),
    /Unavailable/,
  );
  for (const reason of ["Quota", "Interrupted", "Concurrent"]) {
    const storage = {
      open() {
        const read = { result: reason === "Concurrent" ? encode([t]) : undefined };
        const tx = {
          abort() {
            tx.onabort();
          },
          objectStore: () => ({
            get: () => read,
            put: () => {
              if (reason === "Quota") throw Error("Quota");
              queueMicrotask(() => tx.onabort());
            },
          }),
        };
        const request = { result: { transaction: () => tx, close() {} } };
        queueMicrotask(() => {
          request.onsuccess();
          read.onsuccess();
        });
        return request;
      },
    };
    await assert.rejects(collection([], [t], storage), /Quota|interrupted|changed in another tab/);
  }
});
test("fit reports the intended support when another surface lands first", () => {
  const t = structuredClone(find("Runway pivot"));
  t.roles[0].support = "Palms";
  const trial = candidate(scene(), t, model, { fit: true });
  assert.ok(trial.warnings.some((w) => w.includes("palm")));
});
test("airborne fitting clears a low dive and retains existing clearance", () => {
  for (const name of ["Goalkeeper low save", "Freestyle stroke with head turned", "Split leap"]) {
    const s = scene(),
      t = find(name);
    const original = candidate(s, t, model).cast[0];
    assert.deepEqual(original.position, s.figures[0].position);
    const fitted = candidate(s, t, model, { fit: true }).cast[0];
    assert.ok(bottom(fitted, model) > s.floor, name);
    s.figures[0].position[1] = 2;
    assert.equal(candidate(s, t, model, { fit: true }).cast[0].position[1], 2);
  }
});

test("every fitted neutral role clears the stage and grounded roles touch it", () => {
  for (const t of entries.filter((t) => !t.partial)) {
    const s = scene();
    const trial = candidate(s, t, model, { fit: true });
    assert.equal(trial.blocked, false, t.name);
    trial.cast.forEach((p, i) => {
      const gap = bottom(p, model) - s.floor;
      const flying = t.roles[i].support === "Airborne";
      assert.ok(flying ? gap > 0 : Math.abs(gap) < 0.01, t.name + " " + gap);
    });
  }
});
