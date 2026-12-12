// Run from the checkout. Print one JSON record per full pose and body profile.
import { readFileSync } from "node:fs";
import { catalog } from "../../../web/pose_studio/catalog.mjs";
import { neutral } from "../../../web/pose_studio/fit.mjs";
import { contactPoint, sole } from "../../../web/pose_studio/posing.mjs";
import { distance, skeleton } from "../../../web/pose_studio/rig.mjs";
import { loadScene } from "../../../web/pose_studio/scene.mjs";
import { candidate } from "../../../web/pose_studio/templates.mjs";

const model = JSON.parse(readFileSync("web/pose_studio/rig.json"));
const initial = loadScene(readFileSync("tests/fixtures/pose_studio/standing.json", "utf8"), "front");
const profiles = {
  neutral: { height: 1.76, build: 1, shoulders: 1, hips: 1 },
  slim: { height: 1.68, build: 0.82, shoulders: 0.9, hips: 0.95 },
  broad: { height: 1.86, build: 1.16, shoulders: 1.15, hips: 1 },
};
function body(name, index) {
  if (name === "mixed") name = index % 2 ? "broad" : "slim";
  if (name === "custom")
    return {
      ...neutral(index),
      ...profiles.neutral,
      lengths: { leftShoulder: 0.84, rightElbow: 1.17, leftHip: 1.2, rightKnee: 0.85 },
    };
  return { ...neutral(index), ...profiles[name] };
}

for (const [i, t] of catalog(model).entries()) {
  if (t.partial || i < Number(process.argv[2]) || i >= Number(process.argv[3])) continue;
  for (const name of [...Object.keys(profiles), "mixed", "custom"]) {
    const figures = t.roles.map((_, index) => body(name, index));
    const { scene, cast, warnings, blocked } = candidate({ ...initial, figures }, t, model, { fit: true });
    if (blocked) throw Error(t.id + " blocked on " + name);
    const gaps = [], soles = [];
    for (const p of cast) {
      const bones = skeleton(p, model);
      for (const [hand, target] of Object.entries(p.contacts))
        gaps.push(100 * distance(bones[hand].point, contactPoint(scene, target, model)));
      for (const [side, plant] of Object.entries(p.plants))
        soles.push(100 * distance(sole(p, bones, side), plant.point));
    }
    console.log(JSON.stringify({ i, id: t.id, name, warnings, gaps, soles }));
  }
}
