import { landmarks, footSites, midpoint, distance } from "./fit.mjs";
import { skeleton } from "./rig.mjs";

// Compare the solved rig, never a raw observation. This checksum only tracks
// changes for presentation. It cannot authenticate a workflow's claims.
function fingerprint(point) {
  let key = 2166136261;
  for (const coord of point) key = Math.imul(key ^ Math.round(coord * 1e6), 16777619);
  return key >>> 0;
}
export function record(figure, status, model) {
  const bones = skeleton(figure, model),
    joints = {};
  for (const [name, bone] of Object.entries(bones)) {
    if (name === "root") continue;
    const site = landmarks.includes(name) || footSites.includes(name);
    const joint = status?.[name];
    const views =
      Array.isArray(joint?.views) && joint.views.length <= 8
        ? [...new Set(joint.views.filter((n) => Number.isInteger(n) && n >= 0 && n < 8))]
        : [];
    const residual =
      Number.isFinite(joint?.residual) && joint.residual >= 0 ? +joint.residual.toFixed(3) : null;
    const key = fingerprint(site ? bone.point : [...bone.point, ...bone.rotation]);
    let state =
      site && joint?.state === "Measured" && views.length >= 2 && residual !== null && residual <= 8
        ? "Measured"
        : "Estimated";
    if (joint?.state === "Edited" || (joint?.key != null && joint.key !== key)) state = "Edited";
    joints[name] = {
      key,
      state,
      views: state === "Edited" ? [] : views,
      residual: state === "Edited" ? null : residual,
    };
  }
  return { id: figure.id, joints };
}
export function restoreMeasurements(figures, records, model) {
  if (!Array.isArray(records) || records.length > 6) return [];
  return figures.flatMap((f) => {
    const old = records.find((item) => item?.id === f.id);
    return old ? [record(f, old.joints, model)] : [];
  });
}
export function spacing(figures, records, model, selected) {
  const pelvis = (f) => {
    const bones = skeleton(f, model);
    return midpoint(bones.leftHip.point, bones.rightHip.point);
  };
  const origin = pelvis(selected);
  return figures
    .filter((f) => f !== selected)
    .map((f) => {
      const states = [selected, f].flatMap((p) => {
        const joints = records.find((m) => m.id === p.id)?.joints;
        return [joints?.leftHip.state, joints?.rightHip.state];
      });
      const state = states.includes("Edited")
        ? "Edited"
        : states.every((s) => s === "Measured")
          ? "Measured"
          : "Estimated";
      return { name: f.name, meters: distance(origin, pelvis(f)), state };
    });
}
