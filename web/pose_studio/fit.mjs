import {
  axisAngle,
  limitRotation,
  digits,
  dot,
  add,
  aim,
  align,
  clamp,
  conjugate,
  identity,
  mul,
  product,
  rotate,
  skeleton,
  sub,
  unit,
} from "./rig.mjs";

export const landmarks = ["Shoulder", "Elbow", "Wrist", "Hip", "Knee", "Ankle"].flatMap((key) => [
  "left" + key,
  "right" + key,
]);
// Keep the twelve scoring landmarks independent of additional fitting evidence.
const observationIndex = {
  ...Object.fromEntries(landmarks.map((name, i) => [name, i + (i < 6 ? 11 : 17)])),
  nose: 0,
  leftEar: 7,
  rightEar: 8,
  leftPinky: 17,
  rightPinky: 18,
  leftIndex: 19,
  rightIndex: 20,
  leftHeel: 29,
  rightHeel: 30,
  leftToeTip: 31,
  rightToeTip: 32,
};
export const evidence = Object.keys(observationIndex);
export const footSites = ["leftHeel", "rightHeel", "leftToeTip", "rightToeTip"];
export const observed = (person) =>
  Object.fromEntries(Object.entries(observationIndex).map(([name, i]) => [name, person.points[i]]));
export const distance = (a, b) => Math.hypot(...sub(a, b));
export const midpoint = (a, b) => mul(add(a, b), 0.5);

export function neutral(index) {
  return {
    id: "f" + crypto.randomUUID(),
    name: "Figure " + (index + 1),
    position: [0, 0, 0],
    rotation: [...identity],
    height: 1.76,
    build: 1,
    shoulders: 1,
    hips: 1,
    lengths: {},
    joints: {},
    pins: {},
    poles: {},
    plants: {},
    contacts: {},
    overrides: [],
    face: { brows: 0, lids: 0, mouth: 0, jaw: 0 },
    gaze: [0, 1.65, 3],
  };
}

function pair(points, key) {
  const a = points["left" + key],
    b = points["right" + key];
  return a && b ? midpoint(a, b) : null;
}

export function fitRig(person, points, model, metric) {
  const hips = pair(points, "Hip"),
    chest = pair(points, "Shoulder");
  if (!hips) return person;
  if (metric && chest) {
    person.height = clamp((distance(hips, chest) * 1.76) / 0.46, 0.8, 2.6);
    const scale = person.height / 1.76;
    person.shoulders = clamp(
      distance(points.leftShoulder, points.rightShoulder) / (0.39 * scale),
      0.55,
      1.6,
    );
    person.hips = clamp(distance(points.leftHip, points.rightHip) / (0.184 * scale), 0.55, 1.6);
  }
  const lateral = sub(points.leftHip, points.rightHip);
  if (Math.hypot(...lateral) > 1e-4) person.rotation = align([1, 0, 0], lateral);
  person.position = sub(hips, rotate(person.rotation, [0, (0.905 * person.height) / 1.76, 0]));
  if (chest) {
    const local = rotate(conjugate(person.rotation), sub(chest, hips));
    person.joints.spine = align([0, 0.46, -0.005], local);
    const shoulders = sub(points.leftShoulder, points.rightShoulder);
    const spine = product(person.rotation, person.joints.spine);
    person.joints.chest = align([1, 0, 0], rotate(conjugate(spine), shoulders));
  }
  // Split torso twist between the thoracic and upper chest frames. Their
  // product retains the shoulder-line rotation from the original fit.
  if (chest) {
    const q = person.joints.chest;
    const half = unit(add(q, identity));
    person.joints.chest = half;
    person.joints.upperChest = half;
  }
  for (const side of ["left", "right"]) {
    for (const [a, b] of [
      ["Shoulder", "Elbow"],
      ["Elbow", "Wrist"],
      ["Hip", "Knee"],
      ["Knee", "Ankle"],
    ]) {
      const parent = side + a,
        child = side + b;
      if (!points[parent] || !points[child]) continue;
      const bones = skeleton(person, model);
      const direction = sub(points[child], points[parent]);
      if (metric)
        person.lengths[parent] = clamp(
          Math.hypot(...direction) / distance(bones[parent].point, bones[child].point),
          0.6,
          1.4,
        );
      aim(person, bones, parent, child, add(bones[parent].point, direction));
    }
    const heel = points[side + "Heel"],
      toe = points[side + "ToeTip"];
    const wrist = points[side + "Wrist"],
      index = points[side + "Index"],
      pinky = points[side + "Pinky"];
    function orient(key, reference, vector) {
      if (Math.hypot(...vector) < 1e-6) return;
      const b = skeleton(person, model)[side + key];
      const local = rotate(conjugate(b.rotation), vector);
      person.joints[side + key] = limitRotation(person, side + key, align(reference, local));
    }
    if (heel && toe) orient("Ankle", [0, 10, 218], sub(toe, heel));
    if (wrist && index && pinky) orient("Wrist", [0, -1, 0.16], sub(midpoint(index, pinky), wrist));
  }
  if (points.nose && points.leftEar && points.rightEar) {
    const head = skeleton(person, model).head;
    const direction = sub(points.nose, midpoint(points.leftEar, points.rightEar));
    if (Math.hypot(...direction) > 1e-6) {
      const q = align([0, 0, 1], rotate(conjugate(head.rotation), direction));
      const half = unit(add(q, identity));
      person.joints.neck = limitRotation(person, "neck", half);
      person.joints.head = limitRotation(person, "head", product(conjugate(person.joints.neck), q));
    }
  }
  const head = skeleton(person, model).head;
  person.gaze = add(head.point, rotate(head.rotation, [0, 0.095, 2]));
  return person;
}

export function estimatePhoto({ width, height, people }, model) {
  const focal = 1.25 * height;
  const camera = {
    position: [0, 0.905, 3],
    rotation: [...identity],
    fov: (2 * Math.atan(0.4) * 180) / Math.PI,
  };
  const figures = people.map((person, index) => {
    const joints = observed(person),
      points = {};
    for (const [key, p] of Object.entries(joints))
      if (p.confidence >= 0.5) points[key] = [p.x, -p.y, -p.z];
    const pelvis = pair(points, "Hip"),
      chest = pair(points, "Shoulder");
    const center = pelvis ?? chest ?? Object.values(points)[0];
    if (!center) return null;
    // The observed torso gives a per-person depth prior in one shared camera.
    const pixels =
      pelvis && chest
        ? distance(pelvis, chest)
        : chest
          ? (distance(points.leftShoulder, points.rightShoulder) * 0.46) / 0.39
          : height * 0.18;
    const depth = clamp((0.46 * focal) / Math.max(1, pixels), 0.4, 35);
    const lift = ([x, y, z]) => {
      const d = depth * (1 - (z - center[2]) / focal);
      return add(camera.position, [
        ((x - width / 2) * d) / focal,
        ((y + height / 2) * d) / focal,
        -d,
      ]);
    };
    for (const key of Object.keys(points)) points[key] = lift(points[key]);
    if (!pelvis) {
      const hip = add(lift(center), [0, chest ? -0.46 : 0, 0]);
      points.leftHip = add(hip, [0.092, 0, 0]);
      points.rightHip = add(hip, [-0.092, 0, 0]);
    }
    const result = fitRig(neutral(index), points, model, false);
    applyFeatures(result, [person.features], model);
    return result;
  });
  return { figures, camera };
}

export function mergeFigures(existing, selection) {
  if (!selection.length) throw Error("Select at least one person.");
  const figures = existing.slice(),
    replaced = new Set();
  for (const { figure, target } of selection) {
    if (!figure) throw Error("No supported pose for this selection.");
    const copy = structuredClone(figure);
    if (target) {
      const index = existing.findIndex((p) => p.id === target);
      if (index < 0 || replaced.has(target)) throw Error("Select one distinct match per person.");
      replaced.add(target);
      figures[index] = { ...copy, id: target, name: existing[index].name };
    } else {
      copy.name = "Figure " + (figures.length + 1);
      figures.push(copy);
    }
  }
  if (figures.length > 6)
    throw Error("A scene holds six figures. Select fewer people or replace a figure.");
  return figures;
}

// Feature coordinates are crop-local. Only angular and relative measurements
// survive the fit. A poor observation leaves the corresponding control neutral.
export function applyFeatures(figure, observations, model) {
  const best = (key) =>
    observations
      .map((o) => o?.[key])
      .filter(Boolean)
      .sort((a, b) => b.confidence - a.confidence)[0]?.points;
  for (const side of ["left", "right"]) {
    const data = best(side);
    if (!data) continue;
    const point = (i) => Array.from(data.slice(3 * i, 3 * i + 3));
    for (const [n, digit] of digits.entries()) {
      const base = 1 + n * 4;
      for (let i = 0; i < 3; i++) {
        const pivot = point(base + i),
          a = point(i ? base + i - 1 : 0),
          b = point(base + i + 1);
        if (Math.min(distance(pivot, a), distance(pivot, b)) < 1e-6) continue;
        const angle = Math.acos(clamp(dot(unit(sub(pivot, a)), unit(sub(b, pivot))), -1, 1));
        figure.joints[side + digit + (i + 1)] = axisAngle([1, 0, 0], Math.min(1.82, angle));
      }
    }
  }
  const data = best("face");
  if (!data) return;
  const x = (i) => data[3 * i],
    y = (i) => data[3 * i + 1];
  const width = x(263) - x(33);
  if (!(width > 10)) return;
  const signed = (v) => clamp(v, -1, 1);
  figure.face.jaw = clamp(((y(14) - y(13)) / width) * 3.6, 0, 1);
  figure.face.mouth = signed(((y(13) + y(14) - y(61) - y(291)) / width) * 5);
  figure.face.brows = signed(((y(159) + y(386) - y(105) - y(334)) / (2 * width) - 0.12) * 8);
  const eyes = [
    [33, 133, 159, 145, 468],
    [362, 263, 386, 374, 473],
  ];
  const gaze = [];
  for (const [a, b, top, bottom, iris] of eyes) {
    const w = x(b) - x(a),
      h = y(bottom) - y(top);
    if (w < width * 0.12 || h <= 0) continue;
    gaze.push([(x(iris) - (x(a) + x(b)) / 2) / w, ((y(top) + y(bottom)) / 2 - y(iris)) / h, h / w]);
  }
  if (gaze.length !== 2) return;
  const [dx, dy, opening] = midpoint(...gaze);
  figure.face.lids = clamp(1 - opening / 0.32, 0, 1);
  if (model && opening > 0.12 && Math.abs(gaze[0][0] - gaze[1][0]) < 0.2) {
    const head = skeleton(figure, model).head;
    figure.gaze = add(head.point, rotate(head.rotation, [signed(dx * 5), 0.1 + signed(dy * 2), 2]));
  }
}
