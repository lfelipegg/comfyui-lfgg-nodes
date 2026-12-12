import { add, conjugate, product, rotate, skeleton, sub } from "./rig.mjs";
import { checked } from "./camera.mjs";
import { targetBone, targetFrame, targets } from "./framing.mjs";

export const modes = { off: "Off", position: "Position", rotation: "Position + Rotation" };
export const fieldsMatch = (value, keys) =>
  value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).length === keys.length &&
  keys.every((k) => Object.hasOwn(value, k));

export function validTarget(target, follow, joints, relative = false) {
  const kind = target?.kind;
  if (
    typeof kind !== "string" ||
    !Object.hasOwn(targets, kind) ||
    typeof follow !== "string" ||
    !Object.hasOwn(modes, follow)
  )
    return false;
  if (kind === "all") return follow !== "rotation" && fieldsMatch(target, ["kind"]);
  const keys = relative ? ["kind"] : ["kind", "id"];
  if (kind === "joint") {
    if (!joints.includes(target.joint)) return false;
    keys.push("joint");
  }
  return fieldsMatch(target, keys);
}

export function restoreShots(scene, metadata, model) {
  const first = scene.figures[0],
    joints = Object.keys(skeleton(first, model)).filter((k) => k !== "root");
  const bounded =
    metadata &&
    typeof metadata === "object" &&
    !Array.isArray(metadata) &&
    Object.keys(metadata).length <= 8;
  return Object.fromEntries(
    scene.cameras.map(({ id }) => {
      if (!metadata || (bounded && !Object.hasOwn(metadata, id)))
        return [id, { target: { kind: "figure", id: first.id }, follow: "off" }];
      const shot = bounded && metadata[id],
        target = shot?.target;
      if (
        fieldsMatch(shot, ["target", "follow"]) &&
        validTarget(target, shot.follow, joints) &&
        (target.kind === "all" || scene.figures.some((f) => f.id === target.id))
      )
        return [id, { target: { ...target }, follow: shot.follow }];
      return [id, { target: null, follow: "off" }];
    }),
  );
}

// The applied transform is the offset source. Never replay a lock on load,
// selection, camera edits or history restoration.
export function resolveFollow(before, after, shots, model) {
  const warnings = [];
  if (JSON.stringify(before.figures) === JSON.stringify(after.figures)) return warnings;
  const groups = new Map();
  function anchor(scene, t) {
    if (t.kind !== "all")
      return targetBone(
        scene.figures.find((f) => f.id === t.id),
        t,
        model,
      );
    if (!groups.has(scene)) groups.set(scene, targetFrame(scene, t, model));
    return groups.get(scene);
  }
  for (const c of after.cameras) {
    const shot = shots[c.id],
      t = shot.target;
    if (!t) continue;
    if (t.kind !== "all" && !after.figures.some((p) => p.id === t.id)) {
      shot.follow = "off";
      shot.target = null;
      warnings.push(c.name + " lost its subject. Retarget or frame all.");
      continue;
    }
    if (shot.follow === "off") continue;
    const a = anchor(before, t),
      b = anchor(after, t);
    const turn = shot.follow === "rotation" && a.rotation.some((v, i) => v !== b.rotation[i]);
    if (!turn && a.point.every((v, i) => v === b.point[i])) continue;
    const delta = turn ? product(b.rotation, conjugate(a.rotation)) : null;
    const position = turn
      ? add(b.point, rotate(delta, sub(c.position, a.point)))
      : add(c.position, sub(b.point, a.point));
    try {
      checked({ position });
      c.position = position;
      if (turn) c.rotation = product(delta, c.rotation);
    } catch {
      shot.follow = "off";
      warnings.push(c.name + " reached the position limit. Follow stopped.");
    }
  }
  return warnings;
}
