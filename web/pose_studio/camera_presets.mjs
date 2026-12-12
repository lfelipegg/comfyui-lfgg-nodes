import { articulated, readDocument } from "./scene.mjs";
import {
  digits,
  sides,
  add,
  conjugate,
  distance,
  mul,
  product,
  rad,
  rotate,
  unit,
} from "./rig.mjs";
import { project } from "./preview.mjs";
import { checked, viewpoint } from "./camera.mjs";
import { fitDistance, targetFrame, visible } from "./framing.mjs";
import { validTarget, fieldsMatch } from "./follow.mjs";
import { mergeEntries, transact } from "./collection.mjs";

const joints = [
  ...articulated,
  ...sides.flatMap((side) =>
    ["Heel", "ToeTip", ...digits.map((d) => d + "Tip")].map((k) => side + k),
  ),
];
const format = "lfgg-camera-presets";
export const maxBytes = 512 * 1024;
const within = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;
const vector = (v, size, max) =>
  Array.isArray(v) && v.length === size && v.every((x) => within(x, -max, max));
function check(ok, message = "Invalid camera preset.") {
  if (!ok) throw Error(message);
}
function validate(p) {
  const exact = p?.type === "exact";
  check(
    fieldsMatch(p, [
      "name",
      "id",
      "type",
      "rotation",
      "fov",
      "background",
      ...(exact ? ["position"] : ["target", "follow", "placement", "scale"]),
    ]),
    "Missing or unknown camera fields.",
  );
  check(
    typeof p.name === "string" &&
      p.name.trim() &&
      p.name.length <= 64 &&
      !/[\x00-\x1f\x7f\ud800-\udfff]/u.test(p.name),
    "Enter a single-line name up to 64 characters.",
  );
  check(typeof p.id === "string" && /^[a-z0-9_-]{1,96}$/.test(p.id));
  check(
    vector(p.rotation, 4, 1) &&
      Math.abs(Math.hypot(...p.rotation) - 1) < 1e-7 &&
      within(p.fov, 5, 120),
  );
  const bg = p.background;
  check(
    fieldsMatch(bg, ["zoom", "x", "y"]) &&
      within(bg.zoom, 1, 16) &&
      within(bg.x, 0, 1) &&
      within(bg.y, 0, 1),
  );
  if (exact) check(vector(p.position, 3, 100));
  else
    check(
      p.type === "relative" &&
        validTarget(p.target, p.follow, joints, true) &&
        vector(p.placement, 2, 1e6) &&
        within(p.scale, 1e-10, 1e6),
    );
  return p;
}

export function save(name, type, c, shot, scene, ratio, model) {
  const preset = {
    name,
    type,
    id: crypto.randomUUID(),
    background: { ...c.background },
    fov: c.fov,
  };
  if (type === "exact") return validate({ ...preset, ...viewpoint(c) });
  check(shot.target, "Choose a framing target first.");
  const t = targetFrame(scene, shot.target, model);
  const [x, y, d] = project(t.point, c, ratio, 1);
  check(d >= 0.02, "Target behind the lens. Reframe or save an exact view.");
  const { kind, joint } = shot.target;
  return validate({
    ...preset,
    target: joint ? { kind, joint } : { kind },
    follow: shot.follow,
    rotation: product(conjugate(t.rotation), c.rotation),
    placement: [x / ratio, y],
    scale: distance(c.position, t.point) / fitDistance(c, t, ratio),
  });
}

export function recall(p, scene, id, ratio, model) {
  validate(p);
  let view, shot;
  if (p.type === "exact") {
    view = viewpoint(p);
    shot = { target: { kind: "all" }, follow: "off" };
  } else {
    const target = p.target.kind === "all" ? { kind: "all" } : { ...p.target, id };
    const t = targetFrame(scene, target, model);
    shot = { target, follow: p.follow };
    view = { fov: p.fov, rotation: product(t.rotation, p.rotation) };
    const [u, v] = p.placement,
      h = 2 * Math.tan(rad(p.fov) / 2);
    const ray = unit([(0.5 - u) * ratio * h, (v - 0.5) * h, 1]);
    view.position = add(
      t.point,
      rotate(view.rotation, mul(ray, p.scale * fitDistance(view, t, ratio))),
    );
  }
  view.background = { ...p.background };
  checked(view);
  check(
    visible(scene, view, ratio, model),
    "Preset misses every figure. Keep the current view and use Frame all or choose another preset.",
  );
  return { view, shot };
}

function validateEntries(entries) {
  check(Array.isArray(entries) && entries.length <= 512, "Limit is 512 cameras.");
  entries.forEach(validate);
  check(
    new Set(entries.map((p) => p.id)).size === entries.length,
    "Duplicate camera preset ID.",
  );
  return entries;
}
export function encode(entries) {
  const text = JSON.stringify({ format, version: 1, entries: validateEntries(entries) });
  check(new TextEncoder().encode(text).length <= maxBytes, "Camera backup exceeds 512 KiB.");
  return text;
}
export function decode(text) {
  const file = readDocument(text, maxBytes);
  check(
    fieldsMatch(file, ["format", "version", "entries"]) &&
      file.format === format &&
      file.version === 1,
    "Expected a version 1 My cameras backup.",
  );
  return validateEntries(file.entries);
}
export async function readBackup(file) {
  check(file.size <= maxBytes, "Camera backup exceeds 512 KiB.");
  return decode(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
}
export const merge = (list, incoming, choices) =>
  validateEntries(mergeEntries(list, incoming, choices));
export const collection = (previous, next, storage) =>
  transact(previous, next, storage, {
    database: "lfgg.pose-studio.cameras",
    storeName: "cameras",
    encode,
    decode,
  });
