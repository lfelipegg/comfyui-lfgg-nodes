import { initializeRoot, setWidgetHidden } from "../node_ui.mjs";
import { omitPresentationValues } from "../editor_view.mjs";
import { loadScene, parseScene } from "./scene.mjs";
import { dispose, draw } from "./preview.mjs";
import { edit } from "./editor.mjs";

const installed = new WeakMap();
const input = (node, name) => node.widgets.find((w) => w.name === name);
const linked = (node, name) => node.inputs?.some((i) => i.name === name && i.link != null);
const layout = (scene) => scene.cameras.map((c) => c.id).join(",");
let model;
async function profiles() {
  if (model) return model;
  const response = await fetch(new URL("./rig.json", import.meta.url), { mode: "same-origin" });
  if (!response.ok) throw Error("Rig unavailable. Check the pack installation.");
  model = await response.json();
  return model;
}

function aspect(node) {
  const get = (key) => input(node, key)?.value;
  const ratio = get("aspect_ratio");
  const [w, h] =
    ratio === "Custom"
      ? [get("custom_ratio_width"), get("custom_ratio_height")]
      : String(ratio).split(":").map(Number);
  const limit = Math.min(16384, Math.floor(get("long_side") / get("divisible_by")));
  let best = Infinity,
    result = 1,
    area = 0;
  for (let x = 1; x <= limit; x++) {
    const ideal = (x * h) / w;
    for (const y of [
      Math.min(limit, Math.max(1, Math.floor(ideal))),
      Math.min(limit, Math.max(1, Math.ceil(ideal))),
    ]) {
      const error = Math.max(x * h, y * w) / Math.min(x * h, y * w);
      if (error < best || (error === best && x * y > area)) {
        best = error;
        result = x / y;
        area = x * y;
      }
    }
  }
  return result;
}

function slots(node, scene) {
  while (node.outputs.length < scene.cameras.length + 2)
    node.addOutput("camera_" + (node.outputs.length - 1), "IMAGE");
  scene.cameras.forEach((camera, i) => {
    node.outputs[i + 2].name = "camera_" + (i + 1);
    node.outputs[i + 2].label = camera.name;
  });
}

function apply(node, app, previous, next, metadata) {
  const text = JSON.stringify(next);
  const order = layout(next);
  parseScene(text, order);
  const graph = node.graph;
  const links = [];
  const ids = next.cameras.map((c) => c.id);
  const old = previous.cameras.map((c) => c.id);
  if (old.filter((id) => ids.includes(id)).some((id, i) => ids[i] !== id))
    throw Error("Keep the surviving cameras in their original order.");
  for (const [i, id] of old.entries()) {
    for (const key of node.outputs[i + 2].links ?? []) {
      const link = graph.links[key];
      const target = link && graph.getNodeById(link.target_id);
      if (!ids.includes(id))
        throw Error("Disconnect " + previous.cameras[i].name + " before removing it.");
      if (
        !target ||
        link.origin_id !== node.id ||
        link.origin_slot !== i + 2 ||
        target.inputs[link.target_slot]?.link !== key
      )
        throw Error("Check the camera links before applying.");
      links.push({ key, target, slot: link.target_slot, id });
    }
  }
  const saved = structuredClone(graph.serialize());
  app.canvas.emitBeforeChange();
  graph.beforeChange(node);
  try {
    for (let i = old.length - 1; i >= 0; i--)
      if (!ids.includes(old[i])) node.removeOutput(i + 2);
    slots(node, next);
    for (const { key, target, slot, id } of links) {
      const index = ids.indexOf(id) + 2;
      const link = graph.links[key];
      if (
        !link ||
        link.origin_id !== node.id ||
        link.origin_slot !== index ||
        link.target_id !== target.id ||
        link.target_slot !== slot ||
        !node.outputs[index].links?.includes(key) ||
        target.inputs[slot]?.link !== key
      )
        throw Error(
          "The host could not preserve all camera links. Disconnect affected views first.",
        );
    }
    input(node, "scene").value = text;
    input(node, "camera_layout").value = order;
    node.properties.lfggCameraShots = structuredClone(metadata.shots);
    if (metadata.measurements.length) node.properties.lfggMeasurements = metadata.measurements;
    else delete node.properties.lfggMeasurements;
    if (metadata.label) node.properties.lfggCaptureLabel = metadata.label;
    else delete node.properties.lfggCaptureLabel;
  } catch (error) {
    graph.configure(saved);
    throw error;
  } finally {
    graph.afterChange(node);
    app.canvas.emitAfterChange();
  }
  node.setDirtyCanvas(true, true);
}

export function install(node, app) {
  if ((node.comfyClass ?? node.type) !== "LFGG_PoseStudio" || installed.has(node)) return;

  const root = document.createElement("div");
  root.className = "lfgg-pose";
  const heading = document.createElement("label");
  heading.textContent = "Preview camera";
  initializeRoot(node, root, document, heading);
  if (!document.querySelector("link[data-lfgg-pose]")) {
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = new URL("./studio.css", import.meta.url).href;
    style.dataset.lfggPose = "true";
    document.head.append(style);
  }
  const select = document.createElement("select");
  const compose = document.createElement("button");
  compose.textContent = "Edit camera";
  compose.title = "Edit the selected output camera";
  select.setAttribute("aria-label", "Preview camera");
  heading.append(select);
  const actions = document.createElement("div");
  actions.className = "lfgg-preview-actions";
  actions.append(heading, compose);
  const open = document.createElement("button");
  open.textContent = "Edit scene";
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-label", "Applied pose");
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  root.append(actions, canvas, open, status);
  const widget = node.addDOMWidget("lfgg_pose_preview", "lfgg_pose_preview", root, {
    serialize: false,
    getMinHeight: () => 304,
  });
  widget.serialize = false;
  const sceneWidget = input(node, "scene"),
    layoutWidget = input(node, "camera_layout");
  let editor,
    disposed = false,
    ready = false;
  const locked = () => linked(node, "scene") || linked(node, "camera_layout");
  const current = () => loadScene(sceneWidget.value, layoutWidget.value);
  const signature = () =>
    JSON.stringify(node.widgets.filter((w) => w !== widget).map((w) => w.value)) +
    JSON.stringify(node.inputs?.map((i) => i.link));
  const unresolvedSize = () =>
    [
      "aspect_ratio",
      "long_side",
      "divisible_by",
      "custom_ratio_width",
      "custom_ratio_height",
    ].some((key) => linked(node, key));
  function refresh(selectedId) {
    if (disposed) return;
    const unresolved = locked();
    compose.disabled = open.disabled = select.disabled = unresolved || !ready;
    status.textContent = unresolved
      ? "Linked scene or layout unresolved. Disconnect to edit."
      : linked(node, "background")
        ? "Run to see the composite in Preview Image"
        : "";
    if (!unresolved && unresolvedSize())
      status.textContent = "Linked size unresolved. Framing uses the last local dimensions.";
    try {
      if (unresolved) {
        canvas.hidden = true;
        return;
      }
      const scene = current();
      if (!node.outputs.slice(scene.cameras.length + 2).some((o) => o.links?.length)) {
        while (node.outputs.length > scene.cameras.length + 2)
          node.removeOutput(node.outputs.length - 1);
        slots(node, scene);
      }
      const selected = typeof selectedId === "string" ? selectedId : select.value;
      select.replaceChildren(...scene.cameras.map((c) => new Option(c.name, c.id)));
      select.value = scene.cameras.some((c) => c.id === selected)
        ? selected
        : scene.cameras[0].id;
      if (!ready) return;
      const ratio = aspect(node);
      canvas.width = Math.max(1, Math.round(480 * Math.min(ratio, 1)));
      canvas.height = Math.max(1, Math.round(480 * Math.min(1 / ratio, 1)));
      canvas.hidden = false;
      draw(
        canvas,
        scene,
        scene.cameras.find((c) => c.id === select.value),
        model,
      );
      setWidgetHidden(node, sceneWidget, true);
      setWidgetHidden(node, layoutWidget, true);
    } catch (e) {
      fail(e);
    }
  }
  function fail(error) {
    canvas.hidden = true;
    compose.disabled = open.disabled = true;
    status.textContent = error.message;
    setWidgetHidden(node, sceneWidget, false);
    setWidgetHidden(node, layoutWidget, false);
  }
  select.onchange = refresh;
  installed.set(node, { root, open, compose });
  open.onclick = compose.onclick = (event) => {
    const composing = event.currentTarget === compose;
    // Nodes 2.0 can retain the previous DOM widget when Undo replaces a node.
    // Resolve the current owner only on open. Never redirect an existing draft.
    if (disposed) {
      const live = app.graph?.getNodeById(node.id);
      const active = live && installed.get(live);
      if (active && active.root !== root) {
        root.replaceWith(active.root);
        (composing ? active.compose : active.open).click();
      }
      return;
    }
    try {
      const before = current(),
        token = signature();
      const label = node.properties.lfggCaptureLabel;
      editor = edit(
        before,
        model,
        aspect(node),
        select.value,
        linked(node, "background"),
        (next, metadata, selected) => {
          if (disposed || !node.graph || locked() || token !== signature())
            throw Error("The node changed. Cancel and reopen the editor.");
          apply(node, app, before, next, metadata);
          refresh(selected);
        },
        typeof label === "string" && /^[\p{L}\p{N} _-]{1,40}$/u.test(label) ? label : "",
        node.properties.lfggMeasurements,
        {
          compose: composing,
          unresolved: unresolvedSize(),
          shots: node.properties.lfggCameraShots,
        },
      );
    } catch (e) {
      status.textContent = e.message;
    }
  };
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    dispose(canvas);
    fail(Error("Graphics context lost. Applied values are preserved."));
  });
  canvas.addEventListener("webglcontextrestored", refresh);
  const serialize = node.onSerialize,
    configure = node.onConfigure;
  node.onSerialize = function (data) {
    const result = serialize?.apply(this, arguments);
    omitPresentationValues(node, data, [widget]);
    return result;
  };
  node.onConfigure = function (...args) {
    const result = configure?.apply(this, args);
    if (node.title === "LFGG_PoseStudio") node.title = "LFGG Pose Studio";
    queueMicrotask(refresh);
    return result;
  };
  const change = node.onConnectionsChange;
  node.onConnectionsChange = function (...args) {
    const result = change?.apply(this, args);
    queueMicrotask(refresh);
    return result;
  };
  const remove = node.onRemoved;
  node.onRemoved = function (...args) {
    disposed = true;
    editor?.close();
    dispose(canvas);
    return remove?.apply(this, args);
  };
  for (const w of node.widgets.filter((w) => w !== widget)) {
    const callback = w.callback;
    w.callback = function (...args) {
      const result = callback?.apply(this, args);
      queueMicrotask(refresh);
      return result;
    };
  }
  // Trim only empty reserved positions on a fresh node. Restored wires
  // must survive even while a linked scene is unresolved.
  while (node.outputs.length > 3 && !node.outputs.at(-1).links?.length)
    node.removeOutput(node.outputs.length - 1);
  try {
    slots(node, current());
  } catch (error) {
    fail(error);
  }
  compose.disabled = open.disabled = true;
  profiles()
    .then(() => {
      ready = true;
      refresh();
    })
    .catch(fail);
}
