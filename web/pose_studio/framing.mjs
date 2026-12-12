import {
  add,
  axes,
  conjugate,
  dot,
  identity,
  mul,
  product,
  rad,
  rotate,
  skeleton,
  sub,
} from "./rig.mjs";
import { geometry, project } from "./preview.mjs";
import { heading } from "./templates.mjs";
import { orientation, orient, viewpoint } from "./camera.mjs";

export const targets = {
  figure: "Full body",
  waist: "Waist up",
  face: "Face",
  left: "Left hand",
  right: "Right hand",
  joint: "Selected joint",
  all: "All figures",
};
export const anglesByName = {
  Front: [0, 0],
  Back: [0, 180],
  Left: [0, 90],
  Right: [0, -90],
  "Three-quarter left": [0, 45],
  "Three-quarter right": [0, -45],
  High: [-35, 0],
  Low: [25, 0],
  Overhead: [-90, 0],
};
const angleRotation = (t, name) => product(t.facing, orientation(...anglesByName[name]));
export function matchesAngle(c, t, name) {
  // q and -q describe the same rotation.
  return Math.abs(dot(c.rotation, angleRotation(t, name))) > 1 - 1e-10;
}
export function angleView(c, t, name, fitRatio) {
  const rotation = angleRotation(t, name);
  if (fitRatio != null) Object.assign(c, fitView({ ...c, rotation }, t, fitRatio));
  else orient(c, t.point, rotation);
}

// This checks the pivot only. A crop can still contain visible geometry.
export function pivotInFrame(c, point, ratio) {
  const [x, y, depth] = project(point, c, ratio, 1);
  return depth >= 0.02 && x >= 0 && x <= ratio && y >= 0 && y <= 1;
}

export function targetBone(person, { kind, joint }, model) {
  const key =
    { waist: "chest", face: "head", left: "leftHand", right: "rightHand", joint }[kind] ??
    "root";
  return skeleton(person, model)[key];
}

// Compute the pivot in the subject's frame, independent of the current view.
export function targetFrame(scene, { kind, id, joint }, model) {
  const group = kind === "all",
    person = group ? null : scene.figures.find((f) => f.id === id);
  if (!group && !person) throw Error("Subject removed. Retarget or frame all.");
  const bone = person ? targetBone(person, { kind, joint }, model) : null;
  const rotation = bone?.rotation ?? identity,
    facing = person ? heading(person.rotation) : identity;
  const points = [];
  if (kind === "joint") {
    if (!bone) throw Error("Joint unavailable. Choose another joint.");
    const radius = person.height * (/Tip|[123]$/.test(joint) ? 0.019 : 0.066);
    for (const axis of axes)
      for (const sign of [-1, 1]) points.push(add(bone.point, mul(axis, sign * radius)));
    return { point: bone.point, rotation, facing, points };
  }
  const inverse = conjugate(rotation),
    lo = [Infinity, Infinity, Infinity],
    hi = lo.map((v) => -v);
  for (const f of group ? scene.figures : [person]) {
    const { data, regionsByPart } = geometry(f, model);
    function include(i) {
      const p = [data[i], data[i + 1], data[i + 2]];
      points.push(p);
      const local = rotate(inverse, p);
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], local[k]);
        hi[k] = Math.max(hi[k], local[k]);
      }
    }
    if (group || kind === "figure") for (let i = 0; i < data.length; i += 7) include(i);
    else regionsByPart[kind].forEach(include);
  }
  const point = rotate(rotation, mul(add(lo, hi), 0.5));
  return { point, rotation, facing, points };
}

// For a point at local z the usable half-height is .9 * (distance - z) * tan(fov/2).
export function fitDistance(c, t, ratio) {
  const inverse = conjugate(c.rotation),
    slope = 0.9 * Math.tan(rad(c.fov) / 2);
  let d = 0.021;
  for (const point of t.points) {
    const [x, y, z] = rotate(inverse, sub(point, t.point));
    d = Math.max(d, z + Math.max(0.021, Math.abs(x) / (slope * ratio), Math.abs(y) / slope));
  }
  return d;
}
export function fitView(camera, t, ratio) {
  const c = viewpoint(camera),
    ray = rotate(c.rotation, axes[2]);
  let lower = 0,
    upper = Infinity;
  for (const [i, v] of ray.entries()) {
    if (Math.abs(v) < 1e-10) continue;
    const a = (-100 - t.point[i]) / v,
      b = (100 - t.point[i]) / v;
    lower = Math.max(lower, Math.min(a, b));
    upper = Math.min(upper, Math.max(a, b));
  }
  for (;;) {
    const d = Math.max(lower, fitDistance(c, t, ratio));
    c.position = add(t.point, mul(ray, d));
    if (d <= upper && c.position.every((v) => Math.abs(v) <= 100)) return c;
    if (c.fov === 120)
      throw Error("Cannot fit this target. Change angle or move figures closer.");
    c.fov = Math.min(120, c.fov * 1.25);
  }
}

// Clip in homogeneous coordinates before division. A face can fill the
// entire output rectangle even when all three corners are outside it.
const planes = [
  ([, , d]) => d - 0.02,
  ([x, , d]) => d + x,
  ([x, , d]) => d - x,
  ([, y, d]) => d + y,
  ([, y, d]) => d - y,
];
export function intersects(polygon) {
  for (const plane of planes) {
    const clipped = [];
    let a = polygon.at(-1),
      da = plane(a);
    for (const b of polygon) {
      const db = plane(b);
      if (da >= 0 !== db >= 0) clipped.push(add(a, mul(sub(b, a), da / (da - db))));
      if (db >= 0) clipped.push(b);
      a = b;
      da = db;
    }
    if (clipped.length < 3) return false;
    polygon = clipped;
  }
  return polygon.some(([x, y, z], i) => {
    const [a, b, d] = polygon[0],
      [u, v, w] = polygon[(i + 1) % polygon.length];
    return (
      Math.abs((x / z - a / d) * (v / w - b / d) - (y / z - b / d) * (u / w - a / d)) > 1e-14
    );
  });
}
export function visible(scene, c, ratio, model) {
  const inv = conjugate(c.rotation),
    s = Math.tan(rad(c.fov) / 2);
  return scene.figures.some((f) => {
    const { data, indices } = geometry(f, model),
      points = [],
      codes = [];
    for (let i = 0; i < data.length; i += 7) {
      const [x, y, z] = rotate(inv, [
        data[i] - c.position[0],
        data[i + 1] - c.position[1],
        data[i + 2] - c.position[2],
      ]);
      const p = [x / (s * ratio), y / s, -z];
      const code =
        (p[2] < 0.02 ? 1 : 0) |
        (p[0] < z ? 2 : 0) |
        (p[0] > -z ? 4 : 0) |
        (p[1] < z ? 8 : 0) |
        (p[1] > -z ? 16 : 0);
      if (!code) return true;
      points.push(p);
      codes.push(code);
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        d = indices[i + 2];
      if (!(codes[a] & codes[b] & codes[d]) && intersects([points[a], points[b], points[d]]))
        return true;
    }
    return false;
  });
}
