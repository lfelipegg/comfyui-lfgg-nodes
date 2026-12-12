import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { score, summary } from "../feasibility/pose_studio/accuracy.mjs";
import * as reconstruction from "../../web/pose_studio/reconstruction.mjs";
const fixture = () =>
  JSON.parse(readFileSync(new URL("../fixtures/pose_studio/capture.json", import.meta.url)));
const names = ["left.png", "right.png"];
const parse = (set = fixture()) => reconstruction.parseCapture(JSON.stringify(set), names);

test("calibration accepts the documented frame and converts mm once", () => {
  const mm = fixture();
  mm.units = "mm";
  for (const v of mm.views) v.t = v.t.map((x) => 1000 * x);
  assert.deepEqual(parse(mm), parse());
  assert.deepEqual(parse()[1].center, [0.6, 1, 3]);
  for (const change of [
    (s) => (s.units = "cm"),
    (s) => (s.url = "https://bad"),
    (s) => (s.views[0].image = "../left.png"),
    (s) => (s.views[0].image = "right.png"),
    (s) => (s.views[1].id = "left"),
    (s) => (s.views[1].t = [0, 1, 3]),
    (s) => (s.views[0].K[0][0] = 0),
    (s) => (s.views[0].R[2][2] = 1),
    (s) => (s.views[0].width = 1e8),
    (s) => (s.views[1].distortion = [1, 2, 3]),
    (s) => (s.views[1].R[1][0] = 0.1),
  ]) {
    const s = fixture();
    change(s);
    assert.throws(() => parse(s));
  }
});

const pixel = (x, y = 360) => ({ x, y, confidence: 1 });
test("rays intersect at the known point, rejecting unsupported or reversed disparities", () => {
  const views = parse();
  const intersect = (a, b) => reconstruction.triangulate(views, [a, b]);
  const result = intersect(pixel(640), pixel(440));
  assert.ok(Math.hypot(...result.point.map((x, i) => x - [0, 1, 0][i])) < 1e-9);
  assert.deepEqual(result.views, [0, 1]);
  for (const bad of [
    null,
    pixel(639),
    pixel(840),
    pixel(440, 395),
    { ...pixel(440), confidence: 0.1 },
  ])
    assert.equal(intersect(pixel(640), bad), null);
  const set = fixture();
  for (const v of set.views) v.distortion = [-0.2, 0.03, 0.001, -0.002, 0.01];
  const lenses = parse(set);
  const truth = [0.32, 1.26, 0.6];
  const pixels = lenses.map((v) => ({
    ...reconstruction.projectCalibrated(v, truth),
    confidence: 1,
  }));
  assert.ok(
    Math.hypot(...reconstruction.triangulate(lenses, pixels).point.map((x, i) => x - truth[i])) <
      1e-6,
  );
  const third = { ...views[0], center: [0, 0.4, 3], t: [0, 0.4, 3] };
  const robust = reconstruction.triangulate(
    [...views, third],
    [pixel(640), pixel(440), pixel(120, 120)],
  );
  assert.deepEqual(robust.views, [0, 1]);
});

const model = JSON.parse(readFileSync(new URL("../../web/pose_studio/rig.json", import.meta.url)));
function subject(x, y) {
  const points = Array.from({ length: 33 }, () => ({ confidence: 0 }));
  for (const [i, dx, dy] of [
    [11, 65, -153],
    [12, -65, -153],
    [13, 83, -56],
    [14, -83, -56],
    [15, 90, 33],
    [16, -90, 33],
    [23, 31, 0],
    [24, -31, 0],
    [25, 36, 138],
    [26, -36, 138],
    [27, 42, 273],
    [28, -42, 273],
  ])
    points[i] = pixel(x + dx, y + dy);
  return { points };
}
test("a crossing pair is matched by geometry, ambiguous candidates stay unassigned and weak joints stay estimated", () => {
  const views = parse(),
    results = [
      { people: [subject(510, 380), subject(800, 430)] },
      { people: [subject(600, 430), subject(310, 380)] },
    ];
  results[1].people[1].points[15].confidence = 0;
  const matches = reconstruction.associate(views, results);
  assert.deepEqual(matches, [
    [0, 1],
    [1, 0],
  ]);
  const group = reconstruction.reconstruct(views, results, matches, model);
  assert.equal(group[0].status.leftWrist.state, "Estimated");
  assert.equal(group[0].status.leftHip.state, "Measured");
  assert.ok(group[0].status.leftHip.residual < 1);
  assert.ok(Math.abs(group[1].figure.position[0] - group[0].figure.position[0] - 0.87) < 0.001);
  results[1].people.push(subject(310, 380));
  assert.deepEqual(reconstruction.associate(views, results), [
    [1, 0],
    [null, 1],
    [null, 2],
  ]);
});

test("nearest-rank accuracy counts misses including all five pairs of a missing sixth person", () => {
  assert.equal(summary(Array(95).fill(0.05).concat(Array(5).fill(Infinity))).pass, true);
  assert.equal(summary(Array(94).fill(0.05).concat(Array(6).fill(0.051))).pass, false);
  assert.equal(summary([]).pass, false);
  const truth = Array.from({ length: 6 }, (_, i) => ({
    id: i,
    joints: { leftHip: [i, 0, 0], rightHip: [i + 0.2, 0, 0] },
    visible: ["leftHip", "rightHip"],
  }));
  const results = truth.slice(0, 5).map((t) => ({ ...t, measured: t.visible }));
  const report = score(truth, results);
  assert.equal(report.joints.misses, 2);
  assert.equal(report.spacing.n, 15);
  assert.equal(report.spacing.misses, 5);
  assert.equal(report.spacing.pass, false);
});

test("compact status survives reload, only moved joints and derived spacing lose their measurement", async () => {
  const { record, restoreMeasurements } = await import("../../web/pose_studio/measurements.mjs");
  const { neutral } = await import("../../web/pose_studio/fit.mjs");
  const f = neutral(0);
  const hit = { state: "Measured", views: [0, 1], residual: 0.18, points: "private" };
  const saved = record(f, { leftHip: hit, leftWrist: hit }, model);
  assert.ok(!JSON.stringify(saved).includes("private"));
  const restore = () =>
    restoreMeasurements([f], JSON.parse(JSON.stringify([saved])), model)[0].joints;
  assert.equal(restore().leftHip.state, "Measured");
  f.joints.leftElbow = [1, 0, 0, 0];
  assert.equal(restore().leftHip.state, "Measured");
  assert.equal(restore().leftWrist.state, "Edited");
  f.position[0] = 1;
  assert.equal(restore().leftHip.state, "Edited");
});

test("incorrect physical scale and a mirrored hip match cannot create measured figures", () => {
  const results = [{ people: [subject(510, 380)] }, { people: [subject(310, 380)] }];
  const views = parse();
  const wrong = views.map((v) => ({
    ...v,
    t: v.t.map((n) => n * 0.001),
    center: v.center.map((n) => n * 0.001),
  }));
  assert.equal(reconstruction.reconstruct(wrong, results, [[0, 0]], model)[0].figure, null);
  const b = results[1].people[0].points;
  [b[23], b[24]] = [b[24], b[23]];
  assert.equal(reconstruction.reconstruct(views, results, [[0, 0]], model)[0].figure, null);
});

test("a third independent agreeing view contributes to the recovered point", () => {
  const views = parse();
  const third = { ...views[0], center: [0, 0.4, 3], t: [0, 0.4, 3] };
  const fit = reconstruction.triangulate(
    [...views, third],
    [pixel(640), pixel(440), pixel(642, 160)],
  );
  assert.deepEqual(fit.views, [0, 1, 2]);
  assert.ok(fit.point[0] > 0.0001 && fit.point[0] < 0.0059);
});

test("calibrated heel, forefoot and face observations orient the rig without measuring inferred angles", async () => {
  const { record, restoreMeasurements } = await import("../../web/pose_studio/measurements.mjs");
  const results = [510, 310].map((x) => {
    const p = subject(x, 380);
    for (const [i, dx, dy] of [
      [29, 28, 300],
      [31, 95, 296],
      [7, 26, -238],
      [8, -25, -238],
      [0, 22, -256],
      [19, 100, 58],
      [17, 83, 58],
    ])
      p.points[i] = pixel(x + dx, 380 + dy);
    return { people: [p] };
  });
  const { figure: f, status } = reconstruction.reconstruct(parse(), results, [[0, 0]], model)[0];
  assert.ok(f.joints.leftAnkle && f.joints.head && f.joints.leftWrist);
  assert.ok(status.leftHeel.views.length >= 2);
  const saved = record(f, status, model);
  assert.equal(saved.joints.leftToes.state, "Estimated");
  assert.equal(saved.joints.head.state, "Estimated");
  f.joints.head = [0, 0, 0, 1];
  assert.equal(restoreMeasurements([f], [saved], model)[0].joints.head.state, "Edited");
});
