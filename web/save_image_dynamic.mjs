import { UI, initializeRoot } from "./node_ui.mjs";
import { omitPresentationValues } from "./editor_view.mjs";

const installed = new WeakMap();
const lengths = { date: 10, time: 8, datetime: 19, width: 1, height: 1, batch: 1, counter: 5, model: 1 };

function sanitize(value) {
  const clean = value.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").replace(/[. ]+$/, s => "_".repeat(s.length));
  return /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\.|$)/i.test(clean) ? "_" + clean : clean;
}

// Validate known lengths with minimum-width stand-ins. Only the server knows
// the final component lengths, timestamp, batch position and available counter.
export function destinationPreview(path, file, modelLinked = false) {
  let counter = false;
  function render(template, measure) {
    if (typeof template !== "string" || template.length > 1024 || [...template].length > 512)
      throw Error("Use templates up to 512 characters.");
    return template.replace(/\{\{|\}\}|\{(\w+):?\}|[{}]/g, (token, field) => {
      if (token === "{{" || token === "}}") return token[0];
      if (!Object.hasOwn(lengths, field)) throw Error("Check braces and token names.");
      if (field === "counter") counter = true;
      if (field === "model" && !modelLinked) return "unknown_model";
      return measure ? "0".repeat(lengths[field]) : "{" + field + "}";
    });
  }
  function format(measure) {
    const folder = render(path, measure).replaceAll("\\", "/");
    if (/^(\/|[a-z]:)/i.test(folder)) throw Error("Use a relative output folder.");
    const parts = folder.split("/").filter(part => part && part !== ".");
    if (parts.includes("..")) throw Error("Remove parent folder segments.");
    let stem = render(file, measure).replace(/(?:\.png)+$/i, "");
    if (!stem.trim()) throw Error("Enter a filename before .png.");
    stem = sanitize(stem);
    if (!counter) stem += measure ? "_00000_" : "_{counter}_";
    const components = parts.map(sanitize);
    if (measure && [...components, stem].some(part => [...part].length > 200))
      throw Error("Keep folder names and the filename stem within 200 characters.");
    return [...components, stem + ".png"].join("/");
  }
  format(true);
  return format(false);
}

export function installDestination(node, { document = globalThis.document } = {}) {
  if (node.comfyClass !== "LFGG_SaveImageDynamic" || !document || !node.addDOMWidget) return;
  if (installed.has(node)) return installed.get(node);
  const fields = ["path_template", "filename_template", "save_metadata"].map(name =>
    node.widgets?.find(w => w.name === name));
  if (!fields.every(Boolean)) return;
  const [folder, file, metadata] = fields;
  const root = document.createElement("div");
  const title = document.createElement("div");
  const path = document.createElement("div");
  const status = document.createElement("div");
  title.textContent = "Relative destination";
  root.setAttribute("aria-live", "polite");
  Object.assign(root.style, { padding: UI.inset + "px", overflowWrap: "anywhere", overflow: "auto", boxSizing: "border-box" });
  path.style.userSelect = "text";
  root.append(title, path, status);
  initializeRoot(node, root, document, title);
  const linked = name => node.inputs?.some(slot => slot.name === name && slot.link != null);
  const refresh = () => {
    try {
      path.textContent = linked(folder.name) || linked(file.name)
        ? "Template controlled upstream. Run to resolve."
        : destinationPreview(folder.value, file.value, linked("model_name"));
    } catch (error) {
      path.textContent = error.message;
    }
    status.textContent = linked(metadata.name) ? "Metadata controlled upstream."
      : metadata.value ? "Metadata requested. Server settings may disable it." : "Metadata off.";
  };
  const widget = node.addDOMWidget("lfgg_destination", "lfgg_destination", root, {
    serialize: false, getMinHeight: () => 132,
  });
  widget.serialize = false;
  installed.set(node, widget);
  for (const [owner, hook] of [...fields.map(w => [w, "callback"]), [node, "onConfigure"], [node, "onConnectionsChange"]]) {
    const original = owner[hook];
    owner[hook] = function (...args) {
      const result = original?.apply(this, args);
      refresh();
      return result;
    };
  }
  const serialize = node.onSerialize;
  node.onSerialize = function (data) {
    const result = serialize?.apply(this, arguments);
    omitPresentationValues(node, data, [widget]);
    return result;
  };
  refresh();
  return widget;
}
