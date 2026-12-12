import { readDocument, articulated, validateFigure, constraints } from "./scene.mjs";
import { digits, sides, identity, conjugate, rotate, product, sub, mul } from "./rig.mjs";
import { heading, contactOrder } from "./templates.mjs";
import { neutral } from "./fit.mjs";

export const regions = {
  Torso: ["pelvis", "spine", "chest", "upperChest"],
  "Head and neck": ["neck", "head"],
};
for (const side of sides) {
  const name = side === "left" ? "Left " : "Right ";
  regions[name + "arm"] = ["Clavicle", "Shoulder", "Elbow"].map((k) => side + k);
  regions[name + "hand"] = [side + "Wrist", side + "Hand"];
  for (const d of digits) {
    const keys = [1, 2, 3].map((i) => side + d + i);
    regions[name + d.toLowerCase()] = keys;
    regions[name + "hand"].push(...keys);
  }
  regions[name + "leg"] = [side + "Hip", side + "Knee"];
  regions[name + "foot"] = [side + "Ankle", side + "Foot", side + "Toes"];
}
const applicable = (joints, key) =>
  Object.hasOwn(joints, key.replace("Wrist", "Shoulder").replace("Ankle", "Hip"));
export function saveTemplate(cast, { name, tags = [], labels = [], parts, supports = [] }) {
  const partial = parts !== undefined;
  if (!cast.length || (partial && (!parts.length || cast.length !== 1)))
    throw Error("Choose a figure and at least one joint.");
  const inverse = conjugate(heading(cast[0].rotation)),
    scale = (1.76 * cast.length) / cast.reduce((s, p) => s + p.height, 0);
  const roles = cast.map((p, i) => {
    const contacts = {};
    if (!partial)
      for (const [hand, c] of Object.entries(p.contacts)) {
        const role = cast.findIndex((f) => f.id === c.id);
        if (role >= 0)
          contacts[hand] = {
            role,
            joint: c.joint,
            offset: mul(c.offset, 1.76 / cast[role].height),
          };
      }
    const joints = partial
      ? Object.fromEntries(parts.map((k) => [k, p.joints[k] ?? identity]))
      : p.joints;
    return {
      label: labels[i] || "Role " + (i + 1),
      support: partial ? "Partial" : supports[i] || "Feet",
      offset: partial
        ? [0, 0, 0]
        : mul(rotate(inverse, sub(p.position, cast[0].position)), scale),
      rotation: partial ? identity : product(inverse, p.rotation),
      joints,
      contacts,
      poles: Object.fromEntries(
        Object.entries(p.poles).filter(([k]) => !partial || applicable(joints, k)),
      ),
    };
  });
  return validateTemplate(
    structuredClone({
      id: crypto.randomUUID(),
      version: 1,
      rig: 2,
      sharedFloor: false,
      name,
      style: "Personal",
      angle: 24,
      roles,
      tags,
      partial,
    }),
  );
}
export const maxBytes = 16 * 1024 * 1024;
export const supports = [
  "Feet",
  "Foot",
  "Chair",
  "Wall",
  "Knee",
  "Knees",
  "Palm",
  "Palms",
  "Seat",
  "Side",
  "Forearms",
  "Back",
  "Belly",
  "Shoulders",
  "Airborne",
  "Partial",
];
const bytes = (text) => new TextEncoder().encode(text).length;
function check(condition, message = "Invalid pose file") {
  if (!condition) throw Error(message);
}
function fields(o, list) {
  const keys = list.split(" ");
  check(
    o &&
      typeof o === "object" &&
      !Array.isArray(o) &&
      Object.keys(o).length === keys.length &&
      keys.every((k) => Object.hasOwn(o, k)),
    "Missing or unknown pose fields",
  );
}
function label(s, n = 64) {
  check(
    typeof s === "string" &&
      s.trim() &&
      s.length <= n &&
      !/[\x00-\x1f\x7f\ud800-\udfff]/u.test(s),
    "Enter a short, single-line label.",
  );
}
export function validateTemplate(t) {
  fields(t, "id version rig sharedFloor name style angle roles tags partial");
  check(t.version === 1 && t.rig === 2, "Unsupported pose or rig version");
  check(
    typeof t.id === "string" &&
      /^[a-z0-9_-]{1,96}$/.test(t.id) &&
      Number.isFinite(t.angle) &&
      Math.abs(t.angle) <= 360,
  );
  label(t.name);
  label(t.style, 32);
  check(Array.isArray(t.tags) && t.tags.length <= 16, "Use up to 16 tags");
  t.tags.forEach((tag) => label(tag, 32));
  check(
    typeof t.sharedFloor === "boolean" &&
      typeof t.partial === "boolean" &&
      Array.isArray(t.roles) &&
      t.roles.length >= 1 &&
      t.roles.length <= (t.partial ? 1 : 6),
  );
  const figures = t.roles.map((r, i) => {
    fields(r, "label offset rotation joints contacts poles support");
    label(r.label);
    check(
      supports.includes(r.support) && (r.support === "Partial") === t.partial,
      "Invalid support",
    );
    const f = {
      ...neutral(i),
      id: "r" + i,
      position: r.offset,
      rotation: r.rotation,
      joints: r.joints,
      poles: r.poles,
    };
    validateFigure(f, true);
    check(i || r.offset.every((x) => x === 0), "Expected relative placement");
    check(r.contacts && typeof r.contacts === "object" && !Array.isArray(r.contacts));
    for (const [key, c] of Object.entries(r.contacts)) {
      fields(c, "role joint offset");
      check(
        Number.isInteger(c.role) &&
          ["leftHand", "rightHand"].includes(key) &&
          Array.isArray(c.offset) &&
          c.offset.every((v) => Number.isFinite(v)) &&
          c.offset.length === 3 &&
          Math.hypot(...c.offset) <= 0.5,
        "Invalid hand target",
      );
      f.contacts[key] = { id: "r" + c.role, joint: c.joint, offset: c.offset };
    }
    if (t.partial)
      check(
        Object.keys(r.joints).length &&
          Object.keys(r.joints).every((k) => articulated.has(k)) &&
          Object.keys(r.poles).every((k) => applicable(r.joints, k)) &&
          !Object.keys(r.contacts).length &&
          r.rotation.every((v, i) => v === identity[i]),
        "Invalid partial pose",
      );
    return f;
  });
  for (const f of figures) constraints(f, figures);
  contactOrder(figures);
  check(bytes(JSON.stringify(t)) <= 256 * 1024, "Pose exceeds 256 KiB");
  return t;
}
function validate(entries) {
  check(Array.isArray(entries) && entries.length <= 512, "Limit is 512 poses");
  entries.forEach(validateTemplate);
  check(new Set(entries.map((t) => t.id)).size === entries.length, "Duplicate pose ID");
  return entries;
}
export function encode(entries) {
  const text = JSON.stringify({ version: 1, entries: validate(entries) });
  check(bytes(text) <= maxBytes, "Backup exceeds 16 MiB");
  return text;
}
export function decode(text) {
  const file = readDocument(text, maxBytes);
  fields(file, "version entries");
  check(file.version === 1, "Unsupported library version");
  return validate(file.entries);
}
export async function readBackup(file) {
  check(file.size <= maxBytes, "Backup exceeds 16 MiB");
  return decode(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
}
export const duplicate = (list, t) =>
  list.find((x) => x.id === t.id) ?? list.find((x) => x.name === t.name);
export function merge(list, incoming, choices = []) {
  return validate(mergeEntries(list, incoming, choices));
}
export function mergeEntries(list, incoming, choices = []) {
  const result = list.slice(),
    replaced = new Set();
  incoming.forEach((t, i) => {
    const existing = duplicate(list, t);
    if (choices[i] === "skip") return;
    if (existing && choices[i] === "replace") {
      check(!replaced.has(existing), "Choose only one replacement per entry.");
      replaced.add(existing);
      result[result.indexOf(existing)] = { ...t, id: existing.id };
    } else result.push({ ...t, id: crypto.randomUUID() });
  });
  return result;
}

// Compare and replace the complete bounded snapshot in one transaction.
// Never acknowledge a request before commit, or overwrite a newer tab's changes.
export function collection(previous, next, storage) {
  return transact(previous, next, storage, {
    database: "lfgg.pose-studio",
    storeName: "poses",
    encode,
    decode,
  });
}
export function transact(previous, next, storage, { database, storeName, encode, decode }) {
  return new Promise((resolve, reject) => {
    const open = (storage ?? indexedDB).open(database, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(storeName);
    open.onerror = () => reject(open.error);
    open.onblocked = () => {
      open.onsuccess = () => open.result.close();
      reject(Error("Close other Pose Studio tabs and retry."));
    };
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction(storeName, next ? "readwrite" : "readonly"),
          store = tx.objectStore(storeName),
          read = store.get("library");
        let result;
        tx.onabort = () => reject(tx.error ?? Error("Library write interrupted."));
        tx.oncomplete = () => resolve(result);
        read.onsuccess = () => {
          try {
            result = read.result === undefined ? [] : decode(read.result);
            if (next) {
              check(
                JSON.stringify(result) === JSON.stringify(previous),
                "Library changed in another tab. Reopen and retry.",
              );
              store.put(encode(next), "library");
              result = next;
            }
          } catch (error) {
            reject(error);
            tx.abort();
          }
        };
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}
