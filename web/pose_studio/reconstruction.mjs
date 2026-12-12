import { readDocument } from "./scene.mjs";
import { add, cross, dot, mul, sub, unit, skeleton } from "./rig.mjs";
import {
  distance,
  midpoint,
  observed,
  landmarks,
  evidence,
  footSites,
  fitRig,
  neutral,
  applyFeatures,
} from "./fit.mjs";

const transpose = (A) => A.map((_, i) => A.map((row) => row[i]));
const multiply = (A, p) => A.map((row) => dot(row, p));
const vector = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
const matrix = (A) => Array.isArray(A) && A.length === 3 && A.every((row) => vector(row, 3));
function requireValid(ok, field) {
  if (!ok) throw Error("Invalid calibration. Check " + field + ".");
}
function fields(value, keys) {
  requireValid(
    value && typeof value === "object" && Object.keys(value).sort().join(" ") === keys,
    "manifest fields",
  );
}
export function parseCapture(text, names) {
  requireValid(
    typeof text === "string" &&
      text.length <= 262144 &&
      new TextEncoder().encode(text).length <= 262144,
    "256 KiB limit",
  );
  const obj = readDocument(text, 262144);
  fields(obj, "units version views");
  const { version, units, views } = obj;
  requireValid(version === 1 && ["m", "mm"].includes(units), "version and units");
  requireValid(
    Array.isArray(views) && views.length >= 2 && views.length <= 8 && views.length === names.length,
    "two to eight views",
  );
  const ids = new Set(),
    files = new Set(names),
    centers = [];
  return views.map((view) => {
    fields(view, "K R distortion height id image t width");
    const { K, R, id, image, width, height, distortion } = view;
    requireValid(
      typeof id === "string" && /^[\w-]{1,48}$/.test(id) && !ids.has(id),
      "unique view IDs",
    );
    ids.add(id);
    requireValid(
      typeof image === "string" &&
        /^[^/\\:\x00-\x1f]{1,240}\.(png|jpe?g)$/i.test(image) &&
        files.delete(image),
      "selected image names",
    );
    requireValid(
      [width, height].every((n) => Number.isSafeInteger(n) && n > 0) && width * height <= 24000000,
      "oriented dimensions",
    );
    requireValid(
      matrix(K) &&
        K[0][1] === 0 &&
        K[1][0] === 0 &&
        K[2][0] === 0 &&
        K[2][1] === 0 &&
        K[2][2] === 1 &&
        [K[0][0], K[1][1]].every((f) => f >= 1 && f <= 1e6) &&
        Math.abs(K[0][2]) < width * 10 &&
        Math.abs(K[1][2]) < height * 10,
      "pinhole intrinsics",
    );
    requireValid(
      vector(distortion, 5) && distortion.every((x) => Math.abs(x) <= 100),
      "five distortion coefficients",
    );
    requireValid(
      matrix(R) &&
        R.every((row) => Math.abs(dot(row, row) - 1) < 1e-5) &&
        distance(cross(R[0], R[1]), R[2]) < 1e-5 &&
        Math.abs(dot(R[0], R[1])) < 1e-5,
      "proper rotation",
    );
    requireValid(vector(view.t, 3), "translation");
    const t = mul(view.t, units === "mm" ? 0.001 : 1),
      inverse = transpose(R);
    const center = multiply(inverse, mul(t, -1));
    requireValid(
      center.every((x) => Math.abs(x) <= 1000) && centers.every((c) => distance(center, c) > 0.001),
      "distinct camera centers in range",
    );
    centers.push(center);
    return { ...view, t, center, inverse };
  });
}

function distort([k1, k2, p1, p2, k3], x, y) {
  const r = x * x + y * y,
    scale = 1 + r * (k1 + r * (k2 + r * k3));
  return [
    x * scale + 2 * p1 * x * y + p2 * (r + 2 * x * x),
    y * scale + p1 * (r + 2 * y * y) + 2 * p2 * x * y,
  ];
}
export function projectCalibrated({ K, R, t, distortion }, point) {
  const [u, v, d] = add(multiply(R, point), t);
  if (d <= 0) return null;
  const [x, y] = distort(distortion, u / d, v / d);
  return { x: x * K[0][0] + K[0][2], y: y * K[1][1] + K[1][2] };
}
function ray({ K, inverse, distortion, width, height }, p) {
  if (
    !p ||
    !(
      p.confidence >= 0.5 &&
      p.confidence <= 1 &&
      p.x >= 0 &&
      p.y >= 0 &&
      p.x < width &&
      p.y < height
    )
  )
    return null;
  const u = (p.x - K[0][2]) / K[0][0],
    v = (p.y - K[1][2]) / K[1][1];
  let x = u,
    y = v;
  for (let i = 0; i < 25; i++) {
    const [a, b] = distort(distortion, x, y);
    if (Math.hypot(a - u, b - v) < 1e-9) return unit(multiply(inverse, [x, y, 1]));
    x += u - a;
    y += v - b;
  }
  return null;
}
function intersect(a, b, u, v) {
  const w = sub(b, a),
    c = dot(u, v),
    det = 1 - c * c;
  if (det < 0.00122) return null; // About two degrees of parallax.
  const d = (dot(w, u) - c * dot(w, v)) / det,
    e = c * d - dot(w, v);
  if (d <= 0 || e <= 0) return null;
  return midpoint(add(a, mul(u, d)), add(b, mul(v, e)));
}
function error(view, point, pixel) {
  const projected = projectCalibrated(view, point);
  return projected ? Math.hypot(projected.x - pixel.x, projected.y - pixel.y) : Infinity;
}

// Provisional geometric gates. These have no held-out accuracy qualification.
export function triangulate(views, pixels) {
  const rays = views.map((v, i) => ray(v, pixels[i]));
  let best = null;
  for (let i = 0; i < views.length; i++)
    for (let j = i + 1; j < views.length; j++) {
      if (!rays[i] || !rays[j]) continue;
      const point = intersect(views[i].center, views[j].center, rays[i], rays[j]);
      if (!point || point.some((x) => !Number.isFinite(x) || Math.abs(x) > 100)) continue;
      const residuals = views.map((v, k) => (rays[k] ? error(v, point, pixels[k]) : Infinity));
      const support = residuals.flatMap((r, k) => (r <= 4 ? [k] : []));
      if (!support.includes(i) || !support.includes(j)) continue;
      const mean = support.reduce((total, k) => total + residuals[k], 0) / support.length;
      if (
        !best ||
        support.length > best.views.length ||
        (support.length === best.views.length && mean < best.mean)
      )
        best = { point, views: support, mean };
    }
  if (best && best.views.length > 2) {
    const point = refine(views, rays, best.views);
    if (point && point.every((x) => Math.abs(x) <= 100)) {
      const residuals = best.views.map((k) => error(views[k], point, pixels[k]));
      if (residuals.every((r) => r <= 4)) {
        best.point = point;
        best.mean = residuals.reduce((a, b) => a + b, 0) / residuals.length;
      }
    }
  }
  return best;
}

// Minimize the sum of squared perpendicular distances to all consensus rays.
// The projector for a unit ray u is I - uuᵀ. Solve its 3×3 normal system.
function refine(views, rays, support) {
  const rows = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ],
    rhs = [0, 0, 0];
  for (const k of support) {
    const u = rays[k],
      c = views[k].center;
    for (let i = 0; i < 3; i++) {
      rhs[i] += c[i] - u[i] * dot(u, c);
      for (let j = 0; j < 3; j++) rows[i][j] += Number(i === j) - u[i] * u[j];
    }
  }
  const cofactors = rows.map((_, i) => cross(rows[(i + 1) % 3], rows[(i + 2) % 3]));
  const determinant = dot(rows[0], cofactors[0]);
  if (determinant < 1e-9) return null;
  return cofactors.map((row) => dot(row, rhs) / determinant);
}

function matchScore(a, b, left, right) {
  const one = observed(left),
    two = observed(right);
  const hits = landmarks.map((name) => triangulate([a, b], [one[name], two[name]])).filter(Boolean);
  if (hits.length < 4) return -Infinity;
  return hits.reduce((score, hit) => score + 1 - hit.mean / 8, 0);
}
export function associate(views, results) {
  const anchor = results.reduce(
    (best, v, i) => (v.people.length > results[best].people.length ? i : best),
    0,
  );
  const rows = results[anchor].people.map((_, i) => views.map((_, k) => (k === anchor ? i : null)));
  for (const [k, view] of views.entries()) {
    if (k === anchor) continue;
    const scores = results[anchor].people.map((a) =>
      results[k].people.map((b) => matchScore(views[anchor], view, a, b)),
    );
    for (const [i, row] of scores.entries()) {
      const high = Math.max(...row),
        j = row.indexOf(high);
      if (
        Number.isFinite(high) &&
        row.every((s, m) => m === j || s < high - 1) &&
        scores.every((s, m) => m === i || s[j] < high - 1)
      )
        rows[i][k] = j;
    }
  }
  return rows;
}

export function reconstruct(views, results, matches, model) {
  return matches.map((row, index) => {
    const observations = row.map((id, k) => (id == null ? {} : observed(results[k].people[id])));
    const raw = {},
      points = {},
      status = {};
    for (const name of evidence) {
      const hit = triangulate(
        views,
        observations.map((o) => o[name]),
      );
      if (hit) {
        raw[name] = hit;
        points[name] = hit.point;
      }
    }
    if (!points.leftHip || !points.rightHip) return { figure: null, status };
    // Dimensions outside the rig envelope indicate bad units or swapped IDs.
    const width = distance(points.leftHip, points.rightHip);
    if (width < 0.045 || width > 0.44) return { figure: null, status };
    if (points.leftShoulder && points.rightShoulder) {
      const torso = distance(
        midpoint(points.leftHip, points.rightHip),
        midpoint(points.leftShoulder, points.rightShoulder),
      );
      if (torso < 0.17 || torso > 0.75) return { figure: null, status };
    }
    const figure = fitRig(neutral(index), points, model, true);
    applyFeatures(
      figure,
      row.map((id, k) => results[k].people[id]?.features),
      model,
    );
    const bones = skeleton(figure, model);
    for (const name of [...landmarks, ...footSites]) {
      const support = raw[name]?.views ?? [];
      const residual = support.length
        ? Math.max(...support.map((k) => error(views[k], bones[name].point, observations[k][name])))
        : null;
      if (observations.some((o) => o[name]?.edited)) {
        status[name] = { state: "Edited", views: [], residual: null };
        continue;
      }
      status[name] =
        support.length >= 2 && residual <= 8
          ? { state: "Measured", views: support, residual }
          : {
              state: "Estimated",
              views: support,
              residual: Number.isFinite(residual) ? residual : null,
            };
    }
    return { figure, status };
  });
}
