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
  joint("spine", "root", [0, 985, 0]);
  joint("chest", "spine", [0, 1180, 0]);
  joint("neck", "chest", [0, 1450, -10]);
  joint("head", "neck", [0, 1540, 0]);
  for (const side of sides) {
    const sign = side === "left" ? 1 : -1;
    const armX = (x) => sign * (x + 195 * (person.shoulders - 1));
    const legX = (x) => sign * (x + 92 * (person.hips - 1));
    const arm = proportions(person, side, true),
      leg = proportions(person, side, false);
    joint(side + "Shoulder", "chest", [armX(195), 1365, -5]);
    joint(side + "Elbow", side + "Shoulder", arm([armX(250), 1072, -14]));
    joint(side + "Wrist", side + "Elbow", arm([armX(271), 805, 47]));
    joint(side + "Hip", "root", [legX(92), 905, 0]);
    joint(side + "Knee", side + "Hip", leg([legX(108), 490, 14]));
    joint(side + "Ankle", side + "Knee", leg([legX(126), 85, 0]));
    for (const digit of digits) {
      for (const [i, x, y, z] of model[digit]) {
        const key = side + digit;
        joint(
          key + (i === 3 ? "Tip" : i + 1),
          i === 0 ? side + "Wrist" : key + i,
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

function limb(person, model, end, goal, pole) {
  const bones = skeleton(person, model);
  const middle = bones[end].parent;
  const start = bones[middle].parent;
  const a = bones[start].point,
    b = bones[middle].point,
    c = bones[end].point;
  const upper = Math.hypot(...sub(b, a)),
    lower = Math.hypot(...sub(c, b));
  const ray = sub(goal, a);
  const d = clamp(Math.hypot(...ray), Math.abs(upper - lower) + 1e-7, upper + lower - 1e-7);
  const dir = Math.hypot(...ray) > 1e-7 ? unit(ray) : [0, -1, 0];
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const radius = Math.sqrt(Math.max(0, upper * upper - along * along));
  const bend = pole ?? rotate(person.rotation, [0, 0, end.endsWith("Ankle") ? 1 : -1]);
  const normal = sub(bend, mul(dir, dot(bend, dir)));
  const perpendicular =
    Math.hypot(...normal) > 1e-6
      ? unit(normal)
      : unit(cross(dir, Math.abs(dir[0]) > 0.8 ? [0, 1, 0] : [1, 0, 0]));
  const elbow = add(a, add(mul(dir, along), mul(perpendicular, radius)));
  aim(person, bones, start, middle, elbow);
  aim(person, skeleton(person, model), middle, end, add(a, mul(dir, d)));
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
