export const identity = [0, 0, 0, 1];
export const add = (a, b) => a.map((v, i) => v + b[i]);
export const sub = (a, b) => a.map((v, i) => v - b[i]);
export const mul = (a, t) => a.map((v) => v * t);
export const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
export const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
export const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];
export const conjugate = ([x, y, z, w]) => [-x, -y, -z, w];
export const axisAngle = (axis, r) => [...mul(unit(axis), Math.sin(r / 2)), Math.cos(r / 2)];
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function product([x, y, z, w], [a, b, c, d]) {
  return unit([
    w * a + x * d + y * c - z * b,
    w * b + y * d + z * a - x * c,
    w * c + z * d + x * b - y * a,
    w * d - x * a - y * b - z * c,
  ]);
}

export function rotate([x, y, z, w], [a, b, c]) {
  const u = 2 * (y * c - z * b),
    v = 2 * (z * a - x * c),
    t = 2 * (x * b - y * a);
  return [a + w * u + y * t - z * v, b + w * v + z * u - x * t, c + w * t + x * v - y * u];
}

export const digits = ["Thumb", "Index", "Middle", "Ring", "Little"];
export const sides = ["left", "right"];

// Rest-space deformation keeps skin, joint centers and IK lengths in agreement.
export function proportions(person, side, arm) {
  const sign = side === "left" ? 1 : -1;
  const [start, middle, end] = arm ? ["Shoulder", "Elbow", "Wrist"] : ["Hip", "Knee", "Ankle"];
  const a = arm ? [55 * sign, -293, -9] : [16 * sign, -415, 14];
  const b = arm ? [21 * sign, -267, 61] : [18 * sign, -405, -14];
  const tip = arm
    ? [sign * (271 + 195 * (person.shoulders - 1)), 805, 47]
    : [sign * (126 + 92 * (person.hips - 1)), 85, 0];
  const factor = (key) => (person.lengths[side + key] ?? 1) - 1;
  const u = mul(a, factor(start)),
    v = mul(b, factor(middle));
  return (point, distal = false) => {
    const y = point[1] - tip[1];
    const first = clamp(1 + (y + b[1]) / a[1], 0, 1);
    const second = clamp(1 + y / b[1], 0, 1);
    const stretch = distal ? factor(end) : 0;
    return point.map((x, i) => x + first * u[i] + second * v[i] + stretch * (x - tip[i]));
  };
}

export function skeleton(person, model) {
  const scale = person.height / 1760;
  const bones = { root: { rest: [0, 0, 0], point: person.position, rotation: person.rotation } };
  function joint(name, parent, rest) {
    const base = bones[parent];
    const point = add(base.point, rotate(base.rotation, mul(sub(rest, base.rest), scale)));
    const rotation = product(base.rotation, person.joints[name] ?? identity);
    bones[name] = { rest, point, rotation, parent };
  }
  const pivots = model.pivots;
  for (const name of ["pelvis", "spine", "chest", "upperChest", "neck", "head"]) {
    const [parent, ...rest] = pivots[name];
    joint(name, parent, rest);
  }
  for (const side of sides) {
    const sign = side === "left" ? 1 : -1;
    const armX = (x) => sign * (x + 195 * (person.shoulders - 1));
    const arm = proportions(person, side, true),
      leg = proportions(person, side, false);
    for (const name of [
      "Clavicle",
      "Shoulder",
      "Elbow",
      "Wrist",
      "Hand",
      "Hip",
      "Knee",
      "Ankle",
      "Foot",
      "Toes",
      "ToeTip",
      "Heel",
    ]) {
      const [parent, x, y, z] = pivots[name];
      const upper = ["Clavicle", "Shoulder", "Elbow", "Wrist", "Hand"].includes(name);
      const px =
        name === "Clavicle"
          ? sign * x * person.shoulders
          : upper
            ? armX(x)
            : sign * (x + 92 * (person.hips - 1));
      const rest = [px, y, z];
      const sceneParent = parent === "upperChest" || parent === "pelvis" ? parent : side + parent;
      joint(
        side + name,
        sceneParent,
        name === "Clavicle" ? rest : (upper ? arm : leg)(rest, y < (upper ? 805 : 85)),
      );
    }
    for (const digit of digits) {
      for (const [i, x, y, z] of model[digit]) {
        const key = side + digit;
        joint(
          key + (i === 3 ? "Tip" : i + 1),
          i === 0 ? side + "Hand" : key + i,
          arm([armX(x), y, z], true),
        );
      }
    }
  }
  return bones;
}

export function align(from, to) {
  const a = unit(from),
    b = unit(to);
  const cosine = dot(a, b);
  if (cosine < -0.99999999)
    return axisAngle(cross(a, Math.abs(a[0]) > 0.8 ? [0, 1, 0] : [1, 0, 0]), Math.PI);
  return unit([...cross(a, b), 1 + cosine]);
}

export function aim(person, bones, name, child, goal) {
  const pivot = bones[name];
  const change = align(sub(bones[child].point, pivot.point), sub(goal, pivot.point));
  const world = product(change, pivot.rotation);
  person.joints[name] = product(conjugate(bones[pivot.parent].rotation), world);
}

export const axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
export const rad = (d) => (d * Math.PI) / 180;
export const distance = (a, b) => Math.hypot(...sub(a, b));
const plane = (v, n) => sub(v, mul(n, dot(v, n)));
export function localRotation(bones, key, q) {
  return product(conjugate(bones[bones[key].parent].rotation), q);
}

// Choose a hinge angle in the limb's rest frame, then swing the entire pair
// to the target. Transport the old bend plane across the drag to avoid flips.
function limb(p, model, end, goal, pole) {
  const bones = skeleton(p, model),
    mid = bones[end].parent,
    start = bones[mid].parent;
  const a = bones[start],
    b = bones[mid],
    c = bones[end],
    leg = end.endsWith("Ankle");
  if (!pole && distance(c.point, goal) < 1e-7) return;
  const u = sub(b.rest, a.rest),
    v = sub(c.rest, b.rest);
  const ray = sub(goal, a.point),
    d = (Math.hypot(...ray) * 1760) / p.height;
  const dir = d > 1e-5 ? unit(ray) : unit(sub(c.point, a.point));
  const cosine =
    ((d * d - dot(u, u) - dot(v, v)) / 2 - u[0] * v[0]) /
    (Math.hypot(u[1], u[2]) * Math.hypot(v[1], v[2]));
  const rest = Math.atan2(cross(u, v)[0], u[1] * v[1] + u[2] * v[2]);
  const angle = (leg ? 1 : -1) * Math.acos(clamp(cosine, -1, 1)) - rest;
  const maximum = rad(p.overrides.includes(mid) ? 180 : 155);
  const hinge = axisAngle(axes[0], clamp(angle, leg ? 0 : -maximum, leg ? maximum : rad(14)));
  const span = add(u, rotate(hinge, v));
  const swing = product(align(rotate(a.rotation, span), dir), a.rotation);
  const old = unit(sub(c.point, a.point));
  const previous = rotate(align(old, dir), plane(sub(b.point, a.point), old));
  const preferred =
    pole ?? (Math.hypot(...previous) > 1e-5 ? previous : rotate(p.rotation, [0, 0, leg ? 1 : -1]));
  const bend = plane(preferred, dir),
    actual = plane(rotate(swing, u), dir);
  const twist =
    Math.hypot(...bend) > 1e-8 && Math.hypot(...actual) > 1e-8
      ? Math.atan2(dot(dir, cross(actual, bend)), dot(actual, bend))
      : 0;
  p.joints[start] = limitRotation(
    p,
    start,
    localRotation(bones, start, product(axisAngle(dir, twist), swing)),
  );
  p.joints[mid] = hinge;
}

export function solve(person, model, targets = person.pins, poles = {}) {
  for (const [end, goal] of Object.entries(targets)) {
    if (!end.endsWith("Tip")) limb(person, model, end, goal, poles[end]);
  }
  for (const [end, goal] of Object.entries(targets)) {
    if (!end.endsWith("Tip")) continue;
    const digit = end.slice(0, -3);
    for (let i = 0; i < 12; i++) {
      for (let j = 3; j >= 1; j--) {
        const bones = skeleton(person, model);
        if (Math.hypot(...sub(goal, bones[end].point)) < 0.00025) break;
        aim(person, bones, digit + j, end, goal);
        person.joints[digit + j] = limitRotation(person, digit + j, person.joints[digit + j]);
      }
      if (Math.hypot(...sub(goal, skeleton(person, model)[end].point)) < 0.00025) break;
    }
  }
  const solved = skeleton(person, model);
  return Object.fromEntries(
    Object.entries(targets).map(([end, target]) => [
      end,
      Math.hypot(...sub(solved[end].point, target)),
    ]),
  );
}

export function euler([x, y, z, w]) {
  return [
    Math.atan2(2 * (x * w - y * z), 1 - 2 * (x * x + y * y)),
    Math.asin(Math.max(-1, Math.min(1, 2 * (x * z + y * w)))),
    Math.atan2(2 * (z * w - x * y), 1 - 2 * (y * y + z * z)),
  ].map((r) => (r * 180) / Math.PI);
}

const ranges = {
  pelvis: [
    [-65, 65],
    [-95, 95],
    [-50, 50],
  ],
  spine: [
    [-32, 55],
    [-32, 32],
    [-32, 32],
  ],
  chest: [
    [-28, 38],
    [-44, 44],
    [-30, 30],
  ],
  upperChest: [
    [-20, 30],
    [-25, 25],
    [-25, 25],
  ],
  neck: [
    [-40, 45],
    [-50, 50],
    [-35, 35],
  ],
  head: [
    [-38, 40],
    [-48, 48],
    [-28, 28],
  ],
  Clavicle: [
    [-25, 25],
    [-38, 38],
    [-38, 38],
  ],
  Shoulder: [
    [-180, 85],
    [-90, 90],
    [-175, 175],
  ],
  Elbow: [
    [-155, 14],
    [-80, 80],
    [-10, 10],
  ],
  Wrist: [
    [-78, 78],
    [-85, 85],
    [-40, 40],
  ],
  Hand: [
    [-32, 32],
    [-25, 25],
    [-22, 22],
  ],
  Hip: [
    [-145, 55],
    [-65, 65],
    [-70, 70],
  ],
  Knee: [
    [0, 155],
    [-12, 12],
    [-7, 7],
  ],
  Ankle: [
    [-55, 75],
    [-45, 45],
    [-35, 35],
  ],
  Foot: [
    [-30, 35],
    [-25, 25],
    [-25, 25],
  ],
  Toes: [
    [-80, 50],
    [-10, 10],
    [-10, 10],
  ],
};
export function limits(name) {
  const key = name.replace(/^(left|right)/, "");
  if (key === "Thumb1")
    return [
      [-50, 100],
      [-75, 75],
      [-65, 65],
    ];
  if (key.endsWith("1"))
    return [
      [-25, 105],
      [-25, 25],
      [-35, 35],
    ];
  return (
    ranges[key] ?? [
      [-10, 110],
      [-6, 6],
      [-8, 8],
    ]
  );
}
export function limitRotation(p, key, q) {
  if (p.overrides.includes(key)) return q;
  const bounds = limits(key);
  return euler(q).reduce(
    (acc, d, i) => product(acc, axisAngle(axes[i], rad(clamp(d, ...bounds[i])))),
    identity,
  );
}
export function turnJoint(p, model, name, axis, angle, world = false) {
  const change = axisAngle(axis, angle);
  const b = world ? skeleton(p, model) : null;
  const q = world
    ? localRotation(b, name, product(change, b[name].rotation))
    : product(p.joints[name] ?? identity, change);
  p.joints[name] = limitRotation(p, name, q);
}
export function opposite(key) {
  return key.replace(/^(left|right)/, (side) => (side === "left" ? "right" : "left"));
}
export function mirrorPose(p, side, key = null) {
  const original = { ...p.joints };
  for (const k of new Set(Object.keys(original).flatMap((k) => [k, opposite(k)]))) {
    if (!k.startsWith(side) || (key && k !== key)) continue;
    const dest = opposite(k);
    if (!original[k]) delete p.joints[dest];
    else {
      const [x, y, z, w] = original[k];
      p.joints[dest] = [x, -y, -z, w];
    }
  }
}

export const jointLabel = (k) =>
  ({ spine: "Lower spine", chest: "Thoracic spine", upperChest: "Upper chest" })[k] ??
  k
    .replace(/([A-Z1-3])/g, " $1")
    .replace("Toes", "Toe base")
    .replace(/^./, (s) => s.toUpperCase());
