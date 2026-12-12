import { distance, midpoint } from "../../../web/pose_studio/fit.mjs";

export function summary(values) {
  const n = values.length,
    rank = Math.ceil(0.95 * n),
    passed = values.filter((x) => x <= 0.05).length;
  const misses = values.filter((x) => !Number.isFinite(x)).length;
  return {
    n,
    passed,
    misses,
    coverage: n ? (n - misses) / n : 0,
    p95: n ? [...values].sort((a, b) => a - b)[rank - 1] : null,
    pass: n > 0 && passed >= rank,
  };
}

// The frozen identity protocol must flag swaps and unresolved matches before scoring.
export function score(truth, results) {
  const joints = [],
    spacing = [];
  const pelvis = (p) => midpoint(p.joints.leftHip, p.joints.rightHip);
  const measured = (p, key) =>
    p?.measured.includes(key) &&
    p.joints[key]?.length === 3 &&
    p.joints[key].every(Number.isFinite);
  const centers = [];
  for (const ref of truth) {
    const matches = results.filter((p) => p.id === ref.id && !p.unresolved && !p.swapped);
    const match = matches.length === 1 ? matches[0] : null;
    for (const key of ref.visible)
      joints.push(measured(match, key) ? distance(match.joints[key], ref.joints[key]) : Infinity);
    const fitted = measured(match, "leftHip") && measured(match, "rightHip") ? pelvis(match) : null;
    const actual = pelvis(ref);
    for (const other of centers)
      spacing.push(
        other.fitted && fitted
          ? Math.abs(distance(actual, other.actual) - distance(fitted, other.fitted))
          : Infinity,
      );
    centers.push({ fitted, actual });
  }
  return { joints: summary(joints), spacing: summary(spacing) };
}
