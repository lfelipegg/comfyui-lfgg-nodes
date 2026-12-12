import {
  add,
  sub,
  mul,
  rotate,
  conjugate,
  product,
  identity,
  unit,
  opposite,
  skeleton,
  distance,
  solve,
  axes,
  axisAngle,
  rad,
  sides,
} from "./rig.mjs";
import { contactPoint, overlap, plantNearby, pose, sideOf, sole } from "./posing.mjs";
import { geometry, project } from "./preview.mjs";
import { parseScene } from "./scene.mjs";

import { neutral } from "./fit.mjs";
export function heading([, y, , w]) {
  return Math.hypot(y, w) < 1e-7 ? identity : unit([0, y, 0, w]);
}
const reflectVector = ([x, y, z]) => [-x, y, z];
const reflectRotation = ([x, y, z, w]) => [x, -y, -z, w];
const swap = (map, fn) => Object.fromEntries(Object.entries(map).map(([k, v]) => [opposite(k), fn(v)]));
export function reflect(t) {
  return {
    ...t,
    angle: -t.angle,
    roles: t.roles.map((r) => ({
      ...r,
      offset: reflectVector(r.offset),
      rotation: reflectRotation(r.rotation),
      joints: swap(r.joints, reflectRotation),
      poles: swap(r.poles, reflectVector),
      contacts: swap(r.contacts, (c) => ({
        ...c,
        joint: opposite(c.joint),
        offset: reflectVector(c.offset),
      })),
    })),
  };
}

export function bottom(p, model, thumbnail = false) {
  const { data } = geometry(p, model, thumbnail);
  let min = Infinity;
  for (let i = 1; i < data.length; i += 7) min = Math.min(min, data[i]);
  return min;
}

// Only a hand on the target arm depends on the other hand's solve.
// Torso and leg targets are fixed before following these edges.
export function contactOrder(figures) {
  const ordered = [],
    done = new Set(),
    active = new Set();
  function visit(p, hand) {
    const c = p.contacts[hand];
    if (!c || done.has(c)) return;
    if (active.has(c)) throw Error("Cyclic hand contacts. Release a contact first.");
    active.add(c);
    const other = figures.find((f) => f.id === c.id);
    if (!other) throw Error("Missing contact target");
    if (/Elbow|Wrist|Hand|Thumb|Index|Middle|Ring|Little/.test(c.joint))
      visit(other, sideOf(c.joint) + "Hand");
    ordered.push([p, hand, c]);
    done.add(c);
    active.delete(c);
  }
  for (const p of figures) for (const hand of Object.keys(p.contacts)) visit(p, hand);
  return ordered;
}
const supportAreas = {
  Feet: ["left foot", "right foot"],
  Foot: ["left foot", "right foot"],
  Knee: ["left knee", "right knee"],
  Knees: ["left knee", "right knee"],
  Palm: ["left palm", "right palm"],
  Palms: ["left palm", "right palm"],
  Forearms: ["left forearm", "right forearm"],
  Seat: ["seat"],
  Shoulders: ["shoulders"],
  Back: ["trunk", "shoulders"],
  Belly: ["trunk", "seat"],
  Side: ["trunk", "seat", "left knee", "right knee"],
};
const cm = (d) => (100 * d).toFixed(1) + " cm";
export function candidate(
  original,
  template,
  model,
  { fit = false, mirror = false, thumbnail = false, ids, release = [], camera, ratio = 1 } = {},
) {
  const t = mirror ? reflect(template) : template;
  const scene = structuredClone(original),
    { figures } = scene,
    { roles } = t;
  const mapping = ids ?? roles.map((_, i) => figures[i]?.id ?? "");
  if (
    mapping.length !== roles.length ||
    !mapping[0] ||
    new Set(mapping.filter(Boolean)).size !== mapping.filter(Boolean).length
  )
    throw Error("Choose a different figure for each role and an existing anchor.");
  const count = figures.length + mapping.filter((id) => !id).length;
  if (count > 6)
    throw Error(
      count + " figures needed. Assign " + (count - 6) + " more existing figure(s). Maximum 6.",
    );
  const cast = mapping.map((id) => {
    if (id) {
      const p = figures.find((p) => p.id === id);
      if (!p) throw Error("Unknown figure");
      return p;
    }
    const p = neutral(figures.length);
    figures.push(p);
    return p;
  });
  const anchor = cast[0],
    origin = [...anchor.position],
    yaw = heading(anchor.rotation);
  const scale = cast.reduce((sum, p) => sum + p.height, 0) / (cast.length * 1.76);
  const warnings = [],
    conflicts = [],
    moves = [];
  let blocked = false;
  function conflict(p, group, key, gap, reason, required = false) {
    const id = [p.id, group, key].join("/");
    const released = release.includes(id);
    conflicts.push({ id, released, label: p.name + " · " + key + " · " + reason + " " + cm(gap) });
    if (released) delete p[group][key];
    else if (required) blocked = true;
    return released;
  }
  for (const [i, p] of cast.entries()) {
    const r = structuredClone(roles[i]);
    if (t.partial) {
      Object.assign(p.joints, r.joints);
      Object.assign(p.poles, r.poles);
    } else {
      p.position = add(origin, rotate(yaw, mul(r.offset, scale)));
      p.rotation = product(yaw, r.rotation);
      p.joints = r.joints;
      p.poles = r.poles;
    }
    for (const side of sides) {
      if (
        p.plants[side]?.mode === "auto" &&
        (!t.partial ||
          Object.keys(r.joints).some(
            (k) => k === "pelvis" || (k.startsWith(side) && /Hip|Knee|Ankle|Foot|Toes/.test(k)),
          ))
      )
        delete p.plants[side];
    }
    if (fit && r.support === "Airborne" && !t.partial) {
      // A dive can rotate the torso below the floor about the original root.
      // Lift only intersecting poses, leaving existing flight heights alone.
      const depth = scene.floor - bottom(p, model, thumbnail);
      if (depth > 0) p.position[1] += depth + 0.05 * p.height;
    } else if (!t.partial && r.support !== "Airborne") {
      // Authored ensembles share an implied stage. Personal poses retain the saved
      // relative elevations, including stairs, until explicitly grounded.
      if (fit) p.position[1] += scene.floor - bottom(p, model, thumbnail);
      else if (i && t.sharedFloor && roles[0].support !== "Airborne")
        p.position[1] +=
          bottom(anchor, model, thumbnail) + r.offset[1] * scale - bottom(p, model, thumbnail);
    }
    const b = skeleton(p, model);
    for (const [key, target] of Object.entries(p.pins)) {
      const d = distance(b[key].point, target);
      if (d > 0.0005) conflict(p, "pins", key, d, "pin", t.partial);
    }
    for (const [side, v] of Object.entries(p.plants)) {
      const gap = distance(sole(p, b, side), v.point);
      if (gap > 0.0005 && v.mode !== "auto") conflict(p, "plants", side, gap, "foot", t.partial);
    }
    if (!t.partial && (Object.keys(p.pins).length || Object.keys(p.plants).length)) pose(scene, p, model);
  }
  for (const [i, p] of cast.entries()) {
    const targets = roles[i].contacts;
    for (const [hand, c] of Object.entries(p.contacts)) {
      const gap = distance(skeleton(p, model)[hand].point, contactPoint(scene, c, model));
      if ((targets[hand] || gap > 0.0005) && conflict(p, "contacts", hand, gap, "contact", t.partial))
        continue;
    }
    for (const [hand, c] of Object.entries(targets)) {
      if (p.contacts[hand]) {
        warnings.push(p.name + " · kept " + hand + " contact instead of template contact");
        continue;
      }
      const leader = cast[c.role];
      p.contacts[hand] = { id: leader.id, joint: c.joint, offset: mul(c.offset, leader.height / 1.76) };
    }
  }
  let ordered = [];
  try {
    ordered = contactOrder(figures);
  } catch (error) {
    blocked = true;
    warnings.push(error.message);
  }
  for (const [p, hand, c] of ordered) {
    if (!cast.includes(p)) continue;
    const wrist = sideOf(hand) + "Wrist",
      goal = contactPoint(scene, c, model);
    // Refine the palm centre without borrowing trunk motion or disturbing pins.
    if (
      !t.partial &&
      !Object.keys(p.pins).some((k) => sideOf(k) === sideOf(hand) && !k.endsWith("Ankle"))
    ) {
      for (let n = 0; n < 5; n++) {
        const b = skeleton(p, model);
        if (distance(b[hand].point, goal) < 0.0005) break;
        solve(
          p,
          model,
          { [wrist]: add(b[wrist].point, sub(goal, b[hand].point)) },
          p.poles[wrist] ? { [wrist]: rotate(p.rotation, p.poles[wrist]) } : {},
        );
      }
    }
  }
  if (thumbnail) return { scene, cast };
  for (const [i, p] of cast.entries()) {
    const b = skeleton(p, model),
      r = roles[i];
    if (!t.partial && r.support !== "Airborne") plantNearby(scene, p, model);
    const report = (k, d) => {
      if (Math.abs(d) > 0.005) warnings.push(p.name + " · " + k + " gap " + cm(d));
    };
    for (const [k, v] of Object.entries(p.pins)) report(k, distance(b[k].point, v));
    for (const [k, v] of Object.entries(p.plants)) report(k + " sole", distance(sole(p, b, k), v.point));
    for (const [k, v] of Object.entries(p.contacts))
      report(k + " contact", distance(b[k].point, contactPoint(scene, v, model)));
    const hint = overlap(scene, p, model);
    if (hint) warnings.push(p.name + " · " + hint);
    if (!t.partial) {
      const gap = bottom(p, model, thumbnail) - scene.floor;
      if (r.support !== "Airborne" || gap < 0) report("floor", gap);
      if (fit && Object.hasOwn(supportAreas, r.support)) {
        const { surfaces } = geometry(p, model);
        const areas = supportAreas[r.support];
        const expected = ["Palms", "Knees", "Forearms"].includes(r.support)
          ? areas
          : [areas.reduce((a, b) => (surfaces[a] < surfaces[b] ? a : b))];
        for (const area of expected)
          if (surfaces[area] - scene.floor > 0.01) report(area, surfaces[area] - scene.floor);
      }
      const start = original.figures.find((f) => f.id === p.id)?.position ?? origin;
      moves.push(p.name + " · Δ XYZ " + sub(p.position, start).map(cm).join(", ") + " · " + r.support);
    }
    if (camera) {
      const { data } = geometry(p, model, thumbnail);
      for (let n = 0; n < data.length; n += 7) {
        const [x, y, z] = project(data.subarray(n, n + 3), camera, ratio, 1);
        if (z <= 0.02 || x < 0 || x > ratio || y < 0 || y > 1) {
          warnings.push(camera.name + " crops " + p.name);
          break;
        }
      }
    }
  }
  // Evaluate incoming dependencies after the target arm has finished moving.
  for (const p of figures.filter((f) => !cast.includes(f))) {
    for (const [hand, c] of Object.entries(p.contacts)) {
      if (!cast.some((f) => f.id === c.id)) continue;
      const gap = distance(skeleton(p, model)[hand].point, contactPoint(scene, c, model));
      if (gap > 0.0005) conflict(p, "contacts", hand, gap, "incoming contact", true);
    }
  }
  parseScene(JSON.stringify(scene), original.cameras.map((c) => c.id).join(","));
  return { scene, cast, conflicts, blocked, warnings, moves };
}

export function elevation(t) {
  if (t.name === "Team hands in" || t.name === "Five-point floor star") return -62;
  if (t.roles.length > 2 && t.roles.some((r) => ["Chair", "Seat"].includes(r.support))) return -31;
  return -14;
}

// Fit projected extents in camera space. No output camera is mutated.
export function inspection(figures, model, angle = 0, pitch = -10, selection = [], thumbnail = false) {
  const rotation = product(axisAngle(axes[1], rad(angle)), axisAngle(axes[0], rad(pitch)));
  const inv = conjugate(rotation),
    lo = [Infinity, Infinity, Infinity],
    hi = lo.map((v) => -v);
  function include(v, pad = 0) {
    rotate(inv, v).forEach((x, i) => {
      lo[i] = Math.min(lo[i], x - pad);
      hi[i] = Math.max(hi[i], x + pad);
    });
  }
  for (const p of figures) {
    if (selection.length) {
      const b = skeleton(p, model);
      for (const [k, v] of Object.entries(b))
        if (selection.includes(k) || selection.includes(v.parent))
          include(v.point, /Thumb|Index|Middle|Ring|Little/.test(k) ? 0.04 : 0.15);
    } else {
      const { data } = geometry(p, model, thumbnail);
      for (let i = 0; i < data.length; i += 7) include(data.subarray(i, i + 3));
    }
  }
  const center = mul(add(lo, hi), 0.5);
  center[2] = hi[2] + Math.max(hi[0] - lo[0], hi[1] - lo[1]) * 1.78;
  return { rotation, position: rotate(rotation, center), fov: 36 };
}
