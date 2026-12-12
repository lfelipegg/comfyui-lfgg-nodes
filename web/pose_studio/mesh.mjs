import {
  add,
  clamp,
  conjugate,
  digits,
  mul,
  rotate,
  proportions,
  skeleton,
  sub,
  unit,
} from "./rig.mjs";

function fingerRows(digit, bones) {
  const radius = [11, 9, 9, 8.5, 7.5][digits.indexOf(digit)];
  const sizes = [
    0.35, 1.16, 1.04, 1, 0.99, 0.89, 0.87, 0.88, 0.8, 0.78, 0.72, 0.59, 0.39, 0.04,
  ];
  return [-0.18, 0, 0.4, 0.87, 1, 1.36, 1.85, 2, 2.5, 2.82, 2.94, 3.04, 3.1, 3.13]
    .map((t, i) => {
      const j = clamp(Math.floor(t), 0, 2);
      const [, x, y, z] = bones[j].map((v, k) => v + (bones[j + 1][k] - v) * (t - j));
      const r = sizes[i] * radius;
      return [y, x, z, r, r * 1.08];
    })
    .reverse();
}

function details(person, head, section) {
  const { jaw, lids, mouth, brows } = person.face;
  const gaze = add(
    head.rest,
    rotate(conjugate(head.rotation), mul(sub(person.gaze, head.point), 1760 / person.height)),
  );
  function oval(center, radii, color = 1, slope = 0, tilt = 0, smile = false) {
    section(11, 16, color, (i, a) => {
      const lat = -1.56 + i * 0.312;
      const x = radii[0] * Math.cos(lat) * Math.cos(a);
      const curve = smile ? (x / 25) ** 2 : 0;
      return add(center, [
        x,
        radii[1] * Math.sin(lat) + tilt * x + 8 * mouth * curve,
        radii[2] * Math.cos(lat) * Math.sin(a) + slope * x - 5 * curve,
      ]);
    });
  }
  oval([0, 1607, 95], [13, 19, 16]);
  oval([0, 1622, 95], [9, 29, 12]);
  for (const sign of [-1, 1]) {
    oval([sign * 75, 1618, 0], [13, 26, 15]);
    oval([sign * 82, 1618, 2], [7, 17, 11], 0.8);
    const eye = [sign * 32, 1634, 88],
      open = 1 - lids,
      slope = -sign * 0.46;
    oval(eye, [17, 1 + open * 7, 6], 1.14, slope);
    if (open > 0.1) {
      const aim = sub(gaze, eye);
      const [x, y] = mul(aim, 1 / Math.max(1, Math.hypot(...aim)));
      oval(add(eye, [9 * x, 4 * y * open, 6 + slope * 9 * x]), [5, 5 * open, 2.6], 0.29, slope);
    }
    oval([sign * 33, 1653 + 10 * brows, 85], [20, 3.2, 4], 0.6, slope, -sign * 0.1 * brows);
  }
  oval([0, 1570 - 7 * jaw, 99], [25, 1.8 + 9 * jaw, 4.5], 0.48, 0, 0, true);
}

function weights(part, side, y, model) {
  const chain = [["pelvis", 1]];
  if (part === "leg")
    return [
      ...chain,
      [side + "Hip", 1],
      [side + "Knee", (568 - y) / 156],
      [side + "Ankle", (135 - y) / 95],
      [side + "Foot", (90 - y) / 65],
      [side + "Toes", y < 85 ? 1 : 0],
    ];
  const torso = part === "torso";
  chain.push(
    ["spine", torso ? (y - 870) / 215 : 1],
    ["chest", torso ? (y - 1050) / 220 : 1],
    ["upperChest", torso ? (y - 1200) / 190 : 1],
  );
  if (torso || part === "head") {
    if (torso) {
      const band = clamp((y - 1250) / 110, 0, 1) * clamp((1470 - y) / 60, 0, 1);
      chain.push(["rightClavicle", band], ["leftClavicle", band]);
    }
    chain.push(["neck", torso ? (y - 1400) / 90 : 1], ["head", torso ? (y - 1480) / 40 : 1]);
  } else {
    chain.push(
      [side + "Clavicle", 1],
      [side + "Shoulder", 1],
      [side + "Elbow", (1145 - y) / 145],
      [side + "Wrist", part === "arm" ? (858 - y) / 83 : 1],
      [side + "Hand", part === "arm" ? (800 - y) / 62 : 1],
    );
    if (digits.includes(part))
      for (const [i, , py] of model[part].slice(0, 3))
        chain.push([side + part + (i + 1), (py + 6 - y) / 12]);
  }
  return chain;
}

function sectionRows(person, part, model, sign) {
  const { hips, shoulders, build } = person;
  const rows = digits.includes(part) ? fingerRows(part, model[part]) : model[part];
  const side = sign === 1 ? "left" : "right";
  return rows.map(([y, x, z, rx, rz]) => {
    const chain = weights(part, side, y, model);
    if (part === "leg") x += 92 * (hips - 1);
    else if (part === "torso") {
      rx *=
        1 +
        (hips - 1) * clamp((1100 - y) / 200, 0, 1) +
        (shoulders - 1) * clamp(Math.min((y - 1100) / 300, (1460 - y) / 60), 0, 1);
    } else if (part === "head") y -= clamp((1580 - y) / 60, 0, 1) * person.face.jaw * 17;
    else x += 195 * (shoulders - 1);
    if (["arm", "leg", "torso"].includes(part)) {
      rx *= 1 + 0.65 * (build - 1);
      rz *= 1 + 0.8 * (build - 1);
    }
    // Widen the joint cap during flexion. Pure axial twist adds no volume.
    for (const [joint, span, gain] of model.correctives[part] ?? []) {
      const q = person.joints[side + joint];
      if (!q) continue;
      const band = Math.max(0, 1 - ((y - model.pivots[joint][2]) / span) ** 2);
      const swell = gain * band * band * (q[0] ** 2 + q[2] ** 2);
      rx *= 1 + swell;
      rz *= 1 + swell * 0.45;
    }
    return { chain, y, x: x * sign, z, rx, rz };
  });
}

export function mesh(person, model, thumbnail = false) {
  const bones = skeleton(person, model);
  const surfaces = {},
    regionsByPart = { face: [], waist: [], left: [], right: [] };
  const data = [],
    indices = [];
  const scale = person.height / 1760;
  function transform(key, point) {
    const bone = bones[key];
    return add(bone.point, rotate(bone.rotation, mul(sub(point, bone.rest), scale)));
  }
  function section(rows, n, color, vertex) {
    const base = data.length / 7;
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < n; j++) {
        const index = base + i * n + j,
          next = base + i * n + ((j + 1) % n);
        const point = vertex(i, (j * 2 * Math.PI) / n);
        data.push(...point, 0, 0, 0, color);
        if (i + 1 < rows) indices.push(index, index + n, next, next, index + n, next + n);
      }
  }
  for (const part of Object.keys(model)) {
    if (part === "pivots" || part === "correctives") continue;
    const middle = part === "head" || part === "torso";
    for (const sign of middle ? [1] : [1, -1]) {
      const shape = proportions(person, sign === 1 ? "left" : "right", part !== "leg");
      let rows = sectionRows(person, part, model, sign);
      // At tile size keep the joint caps but spend fewer vertices on the
      // circumference and fingertips. Inspection always uses the full mesh.
      if (thumbnail && digits.includes(part))
        rows = rows.filter((_, i) => i % 3 === 0 || i === rows.length - 1);
      const samples = thumbnail ? (middle ? 10 : 6) : middle ? 24 : 16;
      const side = sign === 1 ? "left " : "right ";
      // Classify rings in rest space, measure height only after skinning.
      const regions = rows.map(({ y }) => {
        if (part === "leg") {
          if (y <= 100) return side + "foot";
          if (Math.abs(y - 490) < 75) return side + "knee";
          if (y > 780) return "seat";
        }
        if (part === "arm") {
          if (y <= 806) return side + "palm";
          if (y <= 1090) return side + "forearm";
        }
        if (part === "torso") return y < 940 ? "seat" : y < 1300 ? "trunk" : "shoulders";
      });
      section(rows.length, samples, 1, (i, a) => {
        const { x, y, z, rx, rz, chain } = rows[i];
        const rest = [x + rx * Math.cos(a), y, z + rz * Math.sin(a)];
        const point = middle ? rest : shape(rest, part === "leg" ? y < 85 : y < 805);
        let result = point;
        for (let k = chain.length - 1; k >= 0; k--) {
          let [key, t] = chain[k];
          let q = person.joints[key];
          if (!q || t <= 0) continue;
          if (key.endsWith("Toes")) t = (rest[2] - 70) / 58;
          if (part === "torso" && key.endsWith("Clavicle"))
            t *= clamp(
              (((key === "leftClavicle" ? 1 : -1) * rest[0]) / person.shoulders - 45) / 135,
              0,
              1,
            );
          if (t <= 0) continue;
          if (t < 1) {
            t = t * t * (3 - 2 * t);
            const a = mul(q, q[3] < 0 ? -t : t);
            a[3] += 1 - t;
            q = unit(a);
          }
          const pivot = bones[key].rest;
          result = add(pivot, rotate(q, sub(result, pivot)));
        }
        const world = transform("root", result);
        if (!thumbnail) {
          const sideKey = sign === 1 ? "left" : "right";
          const hand = digits.includes(part) || (part === "arm" && y <= 806);
          if (hand) regionsByPart[sideKey].push(data.length);
          if (part === "head") regionsByPart.face.push(data.length);
          if (
            part === "head" ||
            (part !== "leg" && (part === "torso" ? y >= 970 : result[1] >= 970))
          )
            regionsByPart.waist.push(data.length);
        }
        const key = regions[i];
        if (key) surfaces[key] = Math.min(surfaces[key] ?? Infinity, world[1]);
        return world;
      });
    }
  }
  if (!thumbnail)
    details(person, bones.head, (r, n, c, v) =>
      section(r, n, c, (i, a) => {
        regionsByPart.face.push(data.length);
        regionsByPart.waist.push(data.length);
        return transform("head", v(i, a));
      }),
    );
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 7,
      b = indices[i + 1] * 7,
      c = indices[i + 2] * 7;
    const x = data[b] - data[a],
      y = data[b + 1] - data[a + 1],
      z = data[b + 2] - data[a + 2];
    const u = data[c] - data[a],
      v = data[c + 1] - data[a + 1],
      w = data[c + 2] - data[a + 2];
    for (const index of [a, b, c]) {
      data[index + 3] += y * w - z * v;
      data[index + 4] += z * u - x * w;
      data[index + 5] += x * v - y * u;
    }
  }
  for (let i = 0; i < data.length; i += 7) {
    const [x, y, z] = unit(data.slice(i + 3, i + 6));
    data[i + 3] = x;
    data[i + 4] = y;
    data[i + 5] = z;
  }
  return {
    surfaces,
    regionsByPart,
    data: new Float32Array(data),
    indices: new Uint16Array(indices),
  };
}
