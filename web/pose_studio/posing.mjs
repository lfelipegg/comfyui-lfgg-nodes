import {
  add,
  align,
  axisAngle,
  axes,
  conjugate,
  distance,
  identity,
  limitRotation,
  localRotation,
  mul,
  opposite,
  product,
  rad,
  rotate,
  sides,
  skeleton,
  solve,
  sub,
  unit,
} from "./rig.mjs";

export const sideOf = (key) => (key.startsWith("left") ? "left" : "right");
const yaw = (q) => {
  const d = rotate(q, axes[2]);
  return axisAngle(axes[1], Math.atan2(d[0], d[2]));
};
export const sole = (p, b, side) => {
  const toes = b[side + "Toes"];
  return add(
    toes.point,
    rotate(toes.rotation, [0, ((-0.02 * p.height) / 1.76) * (p.lengths[side + "Ankle"] ?? 1), 0]),
  );
};
export function plant(scene, p, model, side, mode = "flat") {
  const b = skeleton(p, model),
    point = sole(p, b, side);
  point[1] = scene.floor;
  p.plants[side] = { mode, point, rotation: yaw(b[side + "Foot"].rotation) };
}
export function prepareRotation(p, key) {
  if (!/(Hip|Knee|Ankle|Foot)$/.test(key)) return;
  const side = sideOf(key);
  if (p.plants[side]?.mode === "auto") delete p.plants[side];
}

export function plantNearby(scene, p, model, except = "") {
  if (!scene.autoPlant) return;
  const b = skeleton(p, model);
  for (const side of sides) {
    if (side === except || p.plants[side] || p.pins[side + "Ankle"]) continue;
    if (
      Math.abs(sole(p, b, side)[1] - scene.floor) < 0.018 &&
      Math.abs(b[side + "Heel"].point[1] - scene.floor) < 0.035
    )
      plant(scene, p, model, side, "auto");
  }
}

function footGoal(p, b, side, plant) {
  const ankle = b[side + "Ankle"],
    foot = b[side + "Foot"],
    toes = b[side + "Toes"];
  const scale = p.height / 1760;
  const ankleRotation = product(plant.rotation, conjugate(p.joints[side + "Foot"] ?? identity));
  const offset = add(
    add(
      rotate(ankleRotation, mul(sub(foot.rest, ankle.rest), scale)),
      rotate(plant.rotation, mul(sub(toes.rest, foot.rest), scale)),
    ),
    [0, -20 * scale * (p.lengths[side + "Ankle"] ?? 1), 0],
  );
  return { goal: sub(plant.point, offset), ankleRotation };
}

export function heelLift(p, side, degrees) {
  const plant = p.plants[side];
  plant.mode = degrees ? "toe" : "flat";
  plant.rotation = product(yaw(plant.rotation), axisAngle(axes[0], rad(degrees)));
  p.joints[side + "Toes"] = axisAngle(axes[0], -rad(degrees));
}

// Roll only as much as needed to keep the ball down at full extension.
function rollFoot(p, b, side, plant) {
  const hip = b[side + "Hip"].point,
    knee = b[side + "Knee"].point;
  const length = distance(hip, knee) + distance(knee, b[side + "Ankle"].point);
  const flat = yaw(plant.rotation);
  const rotation = (degrees) => product(flat, axisAngle(axes[0], rad(degrees)));
  const gap = (degrees) =>
    distance(hip, footGoal(p, b, side, { ...plant, rotation: rotation(degrees) }).goal) - length;
  const oldLift = Math.abs(plant.rotation[0]) + Math.abs(plant.rotation[2]) > 1e-5;
  let lo = 0,
    hi = 52;
  if (gap(0) > 0.002 && gap(hi) < gap(0)) {
    for (let i = 0; i < 9; i++) {
      const mid = (lo + hi) / 2;
      if (gap(mid) > 0) lo = mid;
      else hi = mid;
    }
  } else hi = 0;
  if (hi || oldLift) {
    plant.rotation = rotation(hi);
    p.joints[side + "Toes"] = axisAngle(axes[0], -rad(hi));
  }
}

function reach(p, model, end, goal) {
  const side = sideOf(end),
    arm = end.endsWith("Wrist");
  const start = side + (arm ? "Shoulder" : "Hip"),
    mid = side + (arm ? "Elbow" : "Knee");
  const chain = arm
    ? [
        [side + "Clavicle", 0.42],
        ["upperChest", 0.27],
        ["chest", 0.32],
        ["spine", 0.42],
        ["pelvis", 0.65],
      ]
    : [["pelvis", 0.7]];
  for (const [joint, fraction] of chain) {
    const b = skeleton(p, model),
      a = b[start].point;
    const length = distance(a, b[mid].point) + distance(b[mid].point, b[end].point);
    const delta = distance(goal, a) - length;
    if (delta < 0.0001) break;
    const pivot = b[joint],
      r = sub(a, pivot.point),
      toward = unit(sub(goal, a));
    const change = align(r, add(r, mul(toward, Math.min(0.15, delta * fraction))));
    const q = localRotation(b, joint, product(change, pivot.rotation));
    p.joints[joint] = limitRotation(p, joint, q);
  }
}

function stabilize(p, model, targets) {
  const b = skeleton(p, model),
    orientations = {};
  for (const side of sides) {
    const end = side + "Ankle",
      plant = p.plants[side];
    if (!plant || p.pins[end]) continue;
    if (plant.mode === "auto") rollFoot(p, b, side, plant);
    const { goal, ankleRotation } = footGoal(p, b, side, plant);
    targets[end] = goal;
    orientations[end] = ankleRotation;
  }
  const poles = Object.fromEntries(
    Object.entries(p.poles).map(([k, v]) => [k, rotate(p.rotation, v)]),
  );
  const errors = solve(p, model, { ...targets, ...p.pins }, poles);
  const after = skeleton(p, model);
  for (const [end, q] of Object.entries(orientations))
    p.joints[end] = limitRotation(p, end, localRotation(after, end, q));
  return errors;
}

// Targets are ephemeral. Only solved local rotations and explicit constraints travel.
export function pose(scene, p, model, key = "", goal = null, assist = false) {
  const targets = {};
  let preserve = null,
    before = null;
  if (goal) {
    const side = sideOf(key),
      b = skeleton(p, model);
    let end = key;
    if (key.endsWith("Hand") || key.endsWith("Foot")) {
      end = side + (key.endsWith("Hand") ? "Wrist" : "Ankle");
      preserve = [end, b[end].rotation];
      goal = sub(goal, sub(b[key].point, b[end].point));
    }
    if (end.endsWith("Ankle") && p.plants[side]?.mode === "auto") {
      delete p.plants[side];
    }
    if (end.endsWith("Ankle") && p.plants[side]) return stabilize(p, model, targets);
    if (Object.keys(p.pins).length || Object.keys(p.plants).length)
      before = { bones: b, joints: { ...p.joints }, plants: structuredClone(p.plants) };
    if (end.endsWith("Tip") && assist && !p.pins[side + "Wrist"]) {
      const wrist = side + "Wrist";
      targets[wrist] = add(b[wrist].point, sub(goal, b[end].point));
      reach(p, model, wrist, targets[wrist]);
    }
    if (!p.pins[end] && !end.endsWith("Tip")) reach(p, model, end, goal);
    targets[end] = goal;
  }
  let errors = stabilize(p, model, { ...targets });
  if (before) {
    // A trunk adjustment can put a different chain beyond full extension.
    // Retry with just the local clavicle if that would break a held target.
    const after = skeleton(p, model);
    const lostPin = Object.entries(p.pins).some(
      ([name, target]) =>
        distance(after[name].point, target) >
        Math.max(0.001, distance(before.bones[name].point, target) + 1e-6),
    );
    const lostFoot = Object.entries(p.plants).some(
      ([side, plant]) =>
        distance(sole(p, after, side), plant.point) >
        Math.max(0.002, distance(sole(p, before.bones, side), plant.point) + 1e-6),
    );
    if (lostPin || lostFoot) {
      const clavicle = sideOf(key) + "Clavicle";
      if (p.joints[clavicle]) before.joints[clavicle] = p.joints[clavicle];
      p.joints = before.joints;
      p.plants = before.plants;
      errors = stabilize(p, model, targets);
    }
  }
  if (preserve) {
    const [end, q] = preserve;
    p.joints[end] = limitRotation(p, end, localRotation(skeleton(p, model), end, q));
    if (Object.keys(p.pins).some((k) => k.endsWith("Tip"))) stabilize(p, model, targets);
  }
  return errors;
}

// All editor entry points share the same world target, pin and symmetry rules.
export function moveTarget(scene, p, model, key, point, { mirror, assist }) {
  if (p.pins[key]) p.pins[key] = [...point];
  pose(scene, p, model, key, point, assist);
  if (mirror) {
    const rel = rotate(conjugate(p.rotation), sub(point, p.position));
    rel[0] *= -1;
    const other = opposite(key);
    if (!p.pins[other])
      pose(scene, p, model, other, add(p.position, rotate(p.rotation, rel)), assist);
  }
  followContacts(scene, model);
  return distance(skeleton(p, model)[key].point, point);
}

export function attach(p, hand, leader, joint, point, model) {
  if (p === leader && hand === joint) return;
  const bone = skeleton(leader, model)[joint];
  p.contacts[hand] = {
    id: leader.id,
    joint,
    offset: rotate(conjugate(bone.rotation), sub(point, bone.point)),
  };
}

export function contactPoint(scene, c, model) {
  const target = scene.figures.find((f) => f.id === c.id);
  const bone = skeleton(target, model)[c.joint];
  return add(bone.point, rotate(bone.rotation, c.offset));
}

export function followContacts(scene, model) {
  const seen = new Set();
  function update(p) {
    if (seen.has(p)) return;
    seen.add(p);
    for (const [hand, c] of Object.entries(p.contacts)) {
      const leader = scene.figures.find((f) => f.id === c.id);
      if (!leader) {
        delete p.contacts[hand];
        continue;
      }
      update(leader);
      if (p.pins[sideOf(hand) + "Wrist"]) continue;
      const target = contactPoint(scene, c, model);
      if (distance(skeleton(p, model)[hand].point, target) > 0.0005)
        pose(scene, p, model, hand, target);
    }
  }
  scene.figures.forEach(update);
}

// Conservative overlap hints for the torso and limbs. These never move a pose.
export function overlap(scene, p, model) {
  const b = skeleton(p, model);
  for (const f of scene.figures) {
    const other = f === p ? b : skeleton(f, model);
    for (const side of sides) {
      for (const key of ["Hand", "Elbow", "Knee", "Foot"]) {
        const point = b[side + key].point;
        for (const name of [
          "head",
          "upperChest",
          "chest",
          "pelvis",
          side === "left" ? "rightKnee" : "leftKnee",
        ]) {
          if (
            key === "Hand" &&
            p.contacts[side + key]?.id === f.id &&
            p.contacts[side + key].joint === name
          )
            continue;
          const radius =
            ((name === "head" ? 0.078 : name.endsWith("Knee") ? 0.084 : 0.115) * f.height) / 1.76;
          if (distance(point, other[name].point) < radius)
            return side + key + " may overlap " + f.name + " · " + name;
        }
      }
    }
  }
  return "";
}
