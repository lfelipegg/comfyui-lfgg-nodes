function requireField(valid, reason) {
  if (!valid) throw new Error("LFGG Pose Studio: " + reason);
}

export function readDocument(text, limit = 512 * 1024) {
  requireField(
    typeof text === "string" &&
      text.length <= limit &&
      new TextEncoder().encode(text).length <= limit,
    "expected scene text up to 512 KiB",
  );
  // JSON.parse validates grammar but keeps only the last occurrence of a key.
  let scene;
  try {
    scene = JSON.parse(text);
  } catch {
    throw new Error("LFGG Pose Studio: malformed scene JSON");
  }
  const stack = [];
  for (const [token, literal, colon] of text.matchAll(/("(?:[^"\\]|\\.)*")\s*(:)?|[{}\[\]]/g)) {
    if (token === "{" || token === "[") {
      stack.push(token === "{" ? new Set() : null);
      requireField(stack.length <= 12, "scene nesting exceeds 12 levels");
    } else if (token === "}" || token === "]") {
      stack.pop();
    } else {
      const value = JSON.parse(literal);
      requireField(!/[\ud800-\udfff]/u.test(value), "invalid Unicode");
      if (colon) {
        const keys = stack.at(-1);
        requireField(!keys.has(value), "duplicate JSON key");
        keys.add(value);
      }
    }
  }
  return scene;
}

export function parseScene(text, cameraLayout) {
  const scene = readDocument(text);
  validate(scene);
  requireField(
    scene.cameras.map((c) => c.id).join(",") === cameraLayout,
    "camera_layout must match ordered camera IDs",
  );
  return scene;
}
const limbs = new Set(),
  joints = new Set(["spine", "chest", "neck", "head"]),
  targets = new Set();
for (const side of ["left", "right"]) {
  for (const joint of ["Shoulder", "Elbow", "Wrist", "Hip", "Knee", "Ankle"]) {
    limbs.add(side + joint);
    joints.add(side + joint);
  }
  targets.add(side + "Wrist");
  targets.add(side + "Ankle");
  for (const digit of ["Thumb", "Index", "Middle", "Ring", "Little"]) {
    targets.add(side + digit + "Tip");
    for (let i = 1; i <= 3; i++) joints.add(side + digit + i);
  }
}

function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function fields(obj, keys, label) {
  const expected = keys.split(" ");
  requireField(
    object(obj) &&
      Object.keys(obj).length === expected.length &&
      expected.every((key) => Object.hasOwn(obj, key)),
    "missing or unexpected fields in " + label,
  );
}

function range(value, low, high, label) {
  requireField(
    Number.isFinite(value) && value >= low && value <= high,
    label + " must be a number from " + low + " to " + high,
  );
}

function vector(v, label, rotation = false) {
  requireField(Array.isArray(v) && v.length === (rotation ? 4 : 3), "invalid " + label);
  for (const component of v) range(component, -100, 100, label);
  if (rotation)
    requireField(
      Math.abs(v.reduce((sum, x) => sum + x * x, 0) - 1) <= 1e-6,
      label + " must be a unit quaternion",
    );
}

export const articulated = new Set([...joints, "pelvis", "upperChest"]);
const poleKeys = new Set();
for (const side of ["left", "right"]) {
  for (const part of ["Clavicle", "Hand", "Foot", "Toes"]) articulated.add(side + part);
  for (const part of ["Wrist", "Ankle"]) poleKeys.add(side + part);
}
export function constraints(p, figures) {
  requireField(object(p.plants) && object(p.poles) && object(p.contacts), "invalid constraints");
  for (const [name, d] of Object.entries(p.poles)) {
    requireField(poleKeys.has(name), "unknown bend target");
    vector(d, "bend direction");
    requireField(Math.hypot(...d) > 1e-6, "zero bend direction");
  }
  for (const [side, plant] of Object.entries(p.plants)) {
    fields(plant, "mode point rotation", "plant");
    requireField(
      ["left", "right"].includes(side) && ["flat", "toe", "auto"].includes(plant.mode),
      "invalid foot plant",
    );
    vector(plant.point, "plant");
    vector(plant.rotation, "plant", true);
  }
  for (const [hand, contact] of Object.entries(p.contacts)) {
    fields(contact, "id joint offset", "contact");
    requireField(
      ["leftHand", "rightHand"].includes(hand) &&
        figures.some((f) => f.id === contact.id) &&
        articulated.has(contact.joint) &&
        !(contact.id === p.id && contact.joint === hand),
      "unknown contact",
    );
    vector(contact.offset, "contact");
  }
}
export function validateFigure(figure, enhanced) {
  const allowedJoints = enhanced ? articulated : joints;
  fields(
    figure,
    "id name position rotation height build shoulders hips lengths joints pins overrides face gaze" +
      (enhanced ? " poles plants contacts" : ""),
    "figure",
  );
  range(figure.height, 0.8, 2.6, "height");
  for (const key of ["build", "shoulders", "hips"]) range(figure[key], 0.55, 1.6, key);
  for (const [key, allowed] of [
    ["lengths", limbs],
    ["pins", targets],
    ["joints", allowedJoints],
  ]) {
    requireField(object(figure[key]), "invalid " + key);
    for (const [joint, value] of Object.entries(figure[key])) {
      requireField(allowed.has(joint), "unknown " + key + " reference");
      if (key === "lengths") range(value, 0.6, 1.4, joint);
      else vector(value, joint, key === "joints");
    }
  }
  const { overrides, face } = figure;
  requireField(
    Array.isArray(overrides) &&
      overrides.length <= allowedJoints.size &&
      overrides.every((j) => allowedJoints.has(j)) &&
      new Set(overrides).size === overrides.length,
    "invalid joint overrides",
  );
  vector(figure.gaze, "gaze");
  fields(face, "brows lids mouth jaw", "face");
  for (const [name, value] of Object.entries(face))
    range(value, ["brows", "mouth"].includes(name) ? -1 : 0, 1, name);
}

function validateCamera(camera) {
  fields(camera, "id name position rotation fov background", "camera");
  range(camera.fov, 5, 120, "vertical field of view");
  fields(camera.background, "zoom x y", "background");
  range(camera.background.zoom, 1, 16, "zoom");
  for (const key of ["x", "y"]) range(camera.background[key], 0, 1, key);
}

function validate(scene) {
  const enhanced = scene.version === 2 && scene.rig === 2;
  fields(
    scene,
    "version rig figures cameras backdrop" + (enhanced ? " floor autoPlant" : ""),
    "scene",
  );
  if (enhanced) {
    range(scene.floor, -100, 100, "floor");
    requireField(typeof scene.autoPlant === "boolean", "invalid automatic planting");
  }
  requireField(enhanced || (scene.version === 1 && scene.rig === 1), "unsupported scene or rig");
  requireField(["light", "gray", "dark"].includes(scene.backdrop), "invalid backdrop");
  const seen = new Set();
  for (const [key, limit, check] of [
    ["figures", 6, validateFigure],
    ["cameras", 8, validateCamera],
  ]) {
    const items = scene[key];
    requireField(
      Array.isArray(items) && items.length >= 1 && items.length <= limit,
      "expected 1 to " + limit + " " + key,
    );
    for (const item of items) {
      check(item, enhanced);
      const { name, id } = item;
      requireField(
        typeof id === "string" && /^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/.test(id) && !seen.has(id),
        "expected unique figure and camera IDs",
      );
      seen.add(id);
      requireField(
        typeof name === "string" &&
          name.trim() &&
          [...name].length <= 64 &&
          !/[\x00-\x1f\x7f]/.test(name),
        "enter a short one-line name",
      );
      vector(item.position, "position");
      vector(item.rotation, "rotation", true);
    }
  }
  if (enhanced) for (const p of scene.figures) constraints(p, scene.figures);
}

export function loadScene(text, layout) {
  const scene = parseScene(text, layout);
  if (scene.version === 1) {
    Object.assign(scene, { version: 2, rig: 2, floor: 0, autoPlant: true });
    for (const p of scene.figures) Object.assign(p, { poles: {}, plants: {}, contacts: {} });
  }
  return scene;
}
