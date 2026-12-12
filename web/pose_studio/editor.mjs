import { resolveFollow, restoreShots } from "./follow.mjs";
import { angleView, fitView, targetFrame, visible } from "./framing.mjs";
import { checked, orbit, pan, viewpoint } from "./camera.mjs";
import {
  prepareRotation,
  moveTarget,
  followContacts,
  pose,
  plantNearby,
  sideOf,
} from "./posing.mjs";
import { opposite, axes, add, mirrorPose, mul, rotate, skeleton, turnJoint } from "./rig.mjs";
import { record, restoreMeasurements, spacing } from "./measurements.mjs";
import { review } from "./review.mjs";
import { neutral } from "./fit.mjs";
import { decodeStill } from "./capture.mjs";
import { viewport } from "./viewport.mjs";
import { dispose, draw, drawGuide } from "./preview.mjs";

import { button, element, inspect, line, select } from "./controls.mjs";

export function edit(
  initial,
  model,
  ratio,
  preview,
  background,
  apply,
  label = "",
  measurements = [],
  options = {},
) {
  let metadata = {
      label,
      measurements: restoreMeasurements(initial.figures, measurements, model),
    },
    guide = null,
    guideRevision = 0;
  const guideCanvas = element("canvas");
  let draft = structuredClone(initial);
  let figureId = draft.figures[0].id,
    cameraId = preview;
  const ui = {
    tab: options.compose ? "Camera" : "Body",
    segment: "1",
    joint: "leftWrist",
    side: "left",
    digit: "Index",
    clean: false,
    inspection: null,
    tool: "Direct",
    space: "Local",
    size: 1,
    mirror: false,
    xray: false,
    skeleton: false,
    assist: false,
    contact: null,
    focus: null,
    background,
  };
  metadata.shots = restoreShots(draft, options.shots, model);
  const person = () => draft.figures.find((f) => f.id === figureId);
  const camera = () => draft.cameras.find((c) => c.id === cameraId);
  const dialog = element("dialog");
  dialog.className = "lfgg-studio lfgg-node-ui";
  dialog.setAttribute("aria-label", "Pose Studio");
  const header = element("header"),
    footer = element("footer");
  const workspace = element("div"),
    list = element("aside"),
    controls = element("section");
  workspace.className = "lfgg-workspace";
  const stage = element("div"),
    frame = element("div"),
    view = element("canvas"),
    overlay = element("canvas");
  stage.className = "lfgg-stage";
  frame.className = "lfgg-frame";
  frame.append(guideCanvas, view, overlay);
  stage.append(frame);
  workspace.append(list, stage, controls);
  const status = element("div");
  status.setAttribute("role", "status");
  const past = [],
    future = [];
  const snapshot = () => structuredClone({ draft, figureId, cameraId, metadata });
  let gesture, timer, pendingPose;
  function settleCameras() {
    if (!pendingPose) return;
    const before = pendingPose;
    pendingPose = null;
    return resolveFollow(before, draft, metadata.shots, model).join(" ");
  }
  ui.follow = (follow) => change(() => (shot().follow = follow));
  const lastValid = new Map();
  for (const c of draft.cameras)
    if (visible(draft, c, ratio, model)) lastValid.set(c.id, viewpoint(c));
  const shot = () => metadata.shots[cameraId];
  ui.pivot = () => ui.frame.point;
  ui.report = (message) => (status.textContent = message);
  ui.target = (target, fit = false) => {
    try {
      const frame = targetFrame(draft, target, model);
      const view = fit ? fitView(camera(), frame, ratio) : null;
      change(() => {
        if (view) Object.assign(camera(), view);
        shot().target = target;
        if (target.kind === "all" && shot().follow === "rotation") shot().follow = "position";
      });
    } catch (error) {
      ui.report(error.message);
    }
  };
  ui.angle = (name) => ui.motion(null, (v) => angleView(v, ui.frame, name));
  const recover = button("Last valid view", () =>
    ui.motion(null, (v) => Object.assign(v, lastValid.get(cameraId))),
  );
  function checkView() {
    if (ui.tab !== "Camera" || ui.inspection) return;
    const ok = visible(draft, camera(), ratio, model);
    if (ok) lastValid.set(cameraId, viewpoint(camera()));
    recover.hidden = ok || !lastValid.has(cameraId);
    status.textContent = !ok
      ? camera().name + " misses every figure. Retarget and reframe, or use Frame all."
      : "Drag to orbit · Shift-drag to pan · Scroll to zoom";
  }
  ui.finish = (kind) => {
    if (kind && gesture !== kind) return;
    clearTimeout(timer);
    gesture = null;
    if (kind) checkView();
  };
  ui.motion = (kind, fn) => {
    try {
      const v = viewpoint(camera());
      fn(v);
      checked(v);
      if (!kind || gesture !== kind) {
        ui.finish();
        remember(false);
        gesture = kind;
      }
      Object.assign(camera(), v);
      undo.disabled = false;
      redo.disabled = true;
      if (kind === "wheel") {
        clearTimeout(timer);
        timer = setTimeout(() => ui.finish("wheel"), 240);
      }
      paint();
      if (!kind) checkView();
    } catch (error) {
      ui.syncView?.();
      status.textContent = error.message;
    }
  };
  function restore(source, dest) {
    ui.endDrag();
    ui.finish();
    settleCameras();
    if (!source.length) return;
    dest.push(snapshot());
    ({ draft, figureId, cameraId, metadata } = source.pop());
    ui.inspection = ui.focus = ui.contact = ui.goal = null;
    rebuild();
  }
  const undo = button("Undo", () => restore(past, future));
  const redo = button("Redo", () => restore(future, past));
  function remember(poseEdit = true) {
    settleCameras();
    past.push(snapshot());
    if (poseEdit) pendingPose = past.at(-1).draft;
    if (past.length > 60) past.shift();
    future.length = 0;
  }
  function change(fn) {
    ui.endDrag();
    ui.finish();
    ui.contact = ui.goal = null;
    remember();
    fn();
    rebuild();
  }
  const set = (key, v) => {
    ui[key] = v;
    rebuild();
  };
  ui.backgroundTab = () => set("tab", "Background");
  ui.cameras = async (saving) => {
    try {
      const { cameraLibrary } = await import("./camera_library.mjs");
      if (dialog.open && !dialog.querySelector("dialog[open]"))
        cameraLibrary(dialog, {
          scene: draft,
          camera: camera(),
          shot: shot(),
          subject: ui.subject,
          ratio,
          model,
          guide,
          saving,
          accept: ({ view, shot }) =>
            change(() => {
              Object.assign(camera(), view);
              metadata.shots[cameraId] = shot;
            }),
        });
    } catch (e) {
      ui.report(e.message);
    }
  };
  ui.library = async (mode, shortcut) => {
    try {
      const { library } = await import("./library.mjs");
      if (dialog.open && !dialog.querySelector("dialog[open]"))
        library(dialog, draft, person(), model, camera(), ratio, mode, shortcut, (next) =>
          change(() => {
            draft = next;
          }),
        );
    } catch (error) {
      status.textContent = error.message;
    }
  };
  const toolBar = element("div");
  toolBar.className = "lfgg-line";
  const caption = element("strong");
  caption.className = "lfgg-view-title";
  header.append(caption, undo, redo, toolBar);
  ui.move = (key, point) => {
    const residual = moveTarget(draft, person(), model, key, point, ui);
    ui.goal = { key, residual, id: figureId, selection: ui.joint };
  };
  ui.settle = (joint = "") => {
    const p = person();
    prepareRotation(p, joint);
    if (ui.mirror && /^(left|right)/.test(joint)) {
      prepareRotation(p, opposite(joint));
      mirrorPose(p, sideOf(joint), joint);
    }
    pose(draft, p, model);
    followContacts(draft, model);
  };
  ui.pick = (p, key) => {
    if (p.id !== figureId) {
      figureId = p.id;
      ui.contact = null;
    }
    if (key === "placement" || key === "gaze") return;
    ui.joint = key;
    if (/^(left|right)/.test(key)) ui.side = sideOf(key);
    const finger = key.match(/(Thumb|Index|Middle|Ring|Little)([123]|Tip)$/);
    if (finger) {
      ui.tab = "Hand";
      ui.digit = finger[1];
      ui.segment = finger[2] === "Tip" ? "3" : finger[2];
    } else if (ui.tab !== "Face" || !["head", "neck"].includes(key)) ui.tab = "Joint";
  };
  ui.inspect = () => (ui.inspection ??= structuredClone(camera()));
  function focusJoint() {
    const p = person(),
      view = ui.inspect();
    ui.focus = skeleton(p, model)[ui.joint].point;
    const distance = ui.tab === "Hand" ? 0.34 : ui.tab === "Face" ? 0.55 : 1.15;
    view.position = add(ui.focus, rotate(view.rotation, [0, 0, (distance * p.height) / 1.76]));
    view.fov = 38;
    rebuild();
  }
  function resetJoint() {
    change(() => {
      const p = person();
      const joint = ui.joint.replace(/Tip$/, "3");
      delete p.joints[joint];
      const end = joint.replace(/Elbow$/, "Wrist").replace(/Knee$/, "Ankle");
      delete p.poles[end];
      ui.settle(joint);
    });
  }
  function toolbar() {
    overlay.setAttribute(
      "aria-label",
      ui.tab === "Camera"
        ? "Camera viewport. Arrow keys orbit, Shift and arrows pan."
        : "3D pose viewport. Drag joints to pose, Alt for depth. F to focus.",
    );
    if (ui.tab === "Camera") {
      toolBar.replaceChildren(button("Pose", () => set("tab", "Body")));
      if (!ui.inspection)
        toolBar.prepend(
          button("Frame all", () => ui.target({ kind: "all" }, true)),
          recover,
          button("Save camera", () => ui.cameras(true)),
          button("My cameras", () => ui.cameras(false)),
        );
      return;
    }
    const choice = (label, options, k) =>
      select(
        label,
        options.map((x) => [x, x]),
        ui[k],
        (v) => set(k, v),
      );
    const toggle = (name, k) => {
      const e = button(name, () => set(k, !ui[k]));
      e.setAttribute("aria-pressed", String(ui[k]));
      return e;
    };
    toolBar.replaceChildren(
      choice("Tool", ["Direct", "Move", "Rotate"], "tool"),
      choice("Space", ["Local", "World"], "space"),
      toggle("Skeleton", "skeleton"),
      toggle("X-ray", "xray"),
      toggle("Symmetry", "mirror"),
      button("Focus", focusJoint),
      button("Reset joint", resetJoint),
    );
  }
  overlay.tabIndex = 0;
  overlay.onkeydown = (e) => {
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && key === "z") {
      e.preventDefault();
      (e.shiftKey ? redo : undo).click();
      return;
    }
    if (ui.tab === "Camera") {
      if (ui.inspection || e.altKey || e.ctrlKey || e.metaKey) return;
      const step = {
        arrowleft: [-1, 0],
        arrowright: [1, 0],
        arrowup: [0, -1],
        arrowdown: [0, 1],
      }[key];
      if (step) {
        e.preventDefault();
        const [x, y] = step;
        ui.motion(null, (v) =>
          e.shiftKey
            ? pan(v, ui.pivot(), x * 5, y * 5, overlay.clientHeight)
            : orbit(v, ui.pivot(), -x * 2, -y * 2),
        );
      }
      return;
    }
    const action = {
      q: () => set("tool", "Direct"),
      w: () => set("tool", "Move"),
      r: () => set("tool", "Rotate"),
      f: focusJoint,
      h: () => set("clean", !ui.clean),
      x: () => set("xray", !ui.xray),
      backspace: resetJoint,
    }[key];
    if (typeof action === "function") {
      e.preventDefault();
      action();
      return;
    }
    const direction = { arrowleft: -1, arrowright: 1, arrowup: 1, arrowdown: -1 }[key];
    if (!direction) return;
    e.preventDefault();
    const axis = e.altKey ? 2 : ["arrowup", "arrowdown"].includes(key) ? 1 : 0;
    change(() => {
      const p = person(),
        name = ui.joint,
        b = skeleton(p, model);
      plantNearby(draft, p, model);
      if (ui.tool !== "Rotate" && /(Ankle|Wrist|Hand|Foot|Tip)$/.test(name)) {
        const delta = mul(axes[axis], direction * (e.shiftKey ? 0.001 : 0.01));
        const point = add(
          p.pins[name] ?? b[name].point,
          ui.space === "World" ? delta : rotate(b[name].rotation, delta),
        );
        ui.move(name, point);
        if (/(Ankle|Foot)$/.test(name)) plantNearby(draft, p, model);
        return;
      } else
        turnJoint(
          p,
          model,
          name.replace(/Tip$/, "3"),
          axes[axis],
          (direction * Math.PI) / (e.shiftKey ? 180 : 36),
          ui.space === "World",
        );
      ui.settle(name.replace(/Tip$/, "3"));
    });
  };
  footer.append(
    status,
    button("Cancel", () => dialog.close()),
    button("Apply", () => {
      try {
        ui.endDrag();
        ui.finish();
        settleCameras();
        const lost = draft.cameras.find((c) => !visible(draft, c, ratio, model));
        if (lost) {
          cameraId = lost.id;
          ui.inspection = ui.focus = ui.contact = null;
          set("tab", "Camera");
          return;
        }
        apply(draft, metadata, cameraId);
        dialog.close();
      } catch (error) {
        status.textContent = error.message;
      }
    }),
  );
  dialog.append(header, workspace, footer);
  const handles = viewport(
    overlay,
    model,
    ui,
    () => ({ scene: draft, person: person(), camera: ui.inspection ?? camera() }),
    remember,
    paint,
    rebuild,
    status,
  );
  function paint() {
    if (!dialog.open) return;
    caption.textContent = ui.inspection
      ? "Inspecting · output unchanged"
      : ui.tab === "Camera"
        ? "Editing " + camera().name
        : "Pose Studio · " + camera().name;
    ui.syncView?.();
    const width = Math.min(stage.clientWidth, stage.clientHeight * ratio);
    frame.style.width = width + "px";
    frame.style.height = width / ratio + "px";
    const density = Math.min(2, window.devicePixelRatio, 1600 / Math.max(width, width / ratio));
    const w = Math.max(1, Math.round(width * density)),
      h = Math.max(1, Math.round((width / ratio) * density));
    for (const c of [guideCanvas, view, overlay])
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
    try {
      drawGuide(guideCanvas, guide, camera().background);
      draw(view, draft, ui.inspection ?? camera(), model, Boolean(guide));
      handles();
    } catch (error) {
      status.textContent = error.message;
    }
  }
  function rebuild() {
    ui.endDrag();
    ui.finish();
    const warning = settleCameras();
    const switching = dialog.classList.contains("lfgg-composing") !== (ui.tab === "Camera");
    dialog.classList.toggle("lfgg-composing", ui.tab === "Camera");
    if (switching) list.scrollTop = controls.scrollTop = workspace.scrollTop = 0;
    const toolbarFocus = [...toolBar.querySelectorAll("button,select")].indexOf(
      document.activeElement,
    );
    toolbar();
    if (toolbarFocus >= 0)
      toolBar.querySelectorAll("button,select")[toolbarFocus]?.focus({ preventScroll: true });
    const focused = document.activeElement;
    const container = list.contains(focused) ? list : controls;
    const fields = () => [...container.querySelectorAll("input,button,select")];
    const index = fields().indexOf(focused);
    const focusLabel = focused?.getAttribute("aria-label");
    undo.disabled = !past.length;
    redo.disabled = !future.length;
    status.textContent = background ? "Run to see the composite in Preview Image" : "";
    const entries = (items) => items.map((o) => [o.id, o.name]);
    function duplicate(kind) {
      const figures = kind === "figures",
        items = draft[kind];
      if (items.length >= (figures ? 6 : 8)) {
        status.textContent = figures
          ? "A scene holds up to six figures."
          : "A scene holds up to eight cameras.";
        return;
      }
      change(() => {
        const copy = structuredClone(figures ? person() : camera());
        const sourceId = copy.id;
        copy.id = (figures ? "f" : "c") + crypto.randomUUID();
        copy.name = (figures ? "Figure " : "Camera ") + (items.length + 1);
        if (figures) {
          figureId = copy.id;
          copy.position[0] += 0.56;
          for (const pin of Object.values(copy.pins)) pin[0] += 0.56;
          copy.gaze[0] += 0.56;
          for (const plant of Object.values(copy.plants)) plant.point[0] += 0.56;
          for (const [key, c] of Object.entries(copy.contacts)) {
            if (c.id === sourceId) c.id = copy.id;
            else delete copy.contacts[key];
          }
        } else {
          metadata.shots[copy.id] = structuredClone(shot());
          cameraId = copy.id;
          ui.inspection = ui.focus = null;
        }
        items.push(copy);
      });
    }
    function remove(kind) {
      const items = draft[kind],
        figures = kind === "figures";
      const control = button(figures ? "Remove figure" : "Remove camera", () =>
        change(() => {
          if (items.length === 1) return;
          items.splice(items.indexOf(figures ? person() : camera()), 1);
          if (figures) {
            figureId = items[0].id;
            ui.contact = null;
            for (const f of items)
              for (const [key, c] of Object.entries(f.contacts))
                if (!items.some((other) => other.id === c.id)) delete f.contacts[key];
          } else {
            delete metadata.shots[cameraId];
            cameraId = items[0].id;
            ui.inspection = null;
          }
        }),
      );
      control.disabled = items.length === 1;
      return control;
    }
    list.replaceChildren(
      ...(ui.tab === "Camera"
        ? []
        : [
            element("strong", "Figures"),
            select("Figure", entries(draft.figures), figureId, (id) => {
              figureId = id;
              ui.contact = null;
              ui.focus = null;
              rebuild();
            }),
            button("Add figure", () => {
              if (draft.figures.length === 6) {
                status.textContent = "A scene holds up to six figures.";
                return;
              }
              change(() => {
                const f = neutral(draft.figures.length);
                f.position[0] = person().position[0] + 0.56;
                draft.figures.push(f);
                figureId = f.id;
              });
            }),
            button("Duplicate figure", () => duplicate("figures")),
            remove("figures"),
            button("Import photos", () =>
              review(dialog, draft, model, metadata, (figures, selection, name, estimate) =>
                change(() => {
                  ui.inspection = estimate
                    ? { ...structuredClone(camera()), ...estimate }
                    : null;
                  draft.figures = figures;
                  figureId = selection[0].target ?? selection[0].figure.id;
                  metadata.label = name;
                  for (const entry of selection) {
                    const id = entry.target ?? entry.figure.id;
                    metadata.measurements = metadata.measurements.filter(
                      (item) => item.id !== id,
                    );
                    metadata.measurements.push(
                      record(
                        figures.find((f) => f.id === id),
                        entry.status,
                        model,
                      ),
                    );
                  }
                }),
              ),
            ),
          ]),
      element("strong", "Output cameras"),
      select("Camera", entries(draft.cameras), cameraId, (id) => {
        ui.endDrag();
        cameraId = id;
        ui.focus = null;
        ui.inspection = null;
        rebuild();
      }),
      ...(ui.tab === "Camera"
        ? []
        : [
            button("Camera", () => {
              ui.contact = null;
              set("tab", "Camera");
            }),
          ]),
      line(
        button("Add camera", () => duplicate("cameras")),
        remove("cameras"),
      ),
    );
    ui.shot = shot();
    if (ui.tab === "Camera") {
      const t = shot().target;
      ui.subject = draft.figures.find((f) => f.id === t?.id) ?? person();
      ui.subjects = entries(draft.figures);
      ui.joints = Object.keys(skeleton(ui.subject, model)).filter((k) => k !== "root");
      ui.frame = targetFrame(draft, t ?? { kind: "all" }, model);
    }
    inspect({
      panel: controls,
      list,
      draft,
      p: person(),
      c: camera(),
      model,
      change,
      rebuild,
      ui,
      view: ui.inspection ?? camera(),
      background,
    });
    metadata.measurements = restoreMeasurements(draft.figures, metadata.measurements, model);
    const entry = metadata.measurements.find((m) => m.id === figureId);
    if (entry) {
      const details = element("details");
      const states = new Set(Object.values(entry.joints).map((j) => j.state));
      const label = states.has("Edited")
        ? "Edited"
        : states.size > 1
          ? "Partial"
          : [...states][0];
      details.append(element("summary", "Capture · " + label));
      details.append(element("p", "Experimental · accuracy pending"));
      for (const [name, joint] of Object.entries(entry.joints)) {
        details.append(
          element(
            "p",
            name +
              " · " +
              joint.state +
              (joint.views.length
                ? " · views " + joint.views.map((n) => n + 1).join(", ")
                : "") +
              (joint.residual == null ? "" : " · " + joint.residual + " px"),
          ),
        );
      }
      for (const gap of spacing(draft.figures, metadata.measurements, model, person()))
        details.append(
          element(
            "p",
            "Pelvis to " + gap.name + " · " + gap.meters.toFixed(3) + " m · " + gap.state,
          ),
        );
      controls.append(details);
    }
    if (entry) {
      const floor = Math.min(
        ...draft.figures.flatMap((f) => {
          const b = skeleton(f, model);
          return [b.leftHeel.point[1], b.rightHeel.point[1]];
        }),
      );
      list.append(element("span", "Estimated floor Y · " + floor.toFixed(3) + " m"));
    }
    if (metadata.label) list.append(element("span", "Relink · " + metadata.label));
    if (ui.tab === "Background") {
      const input = element("input");
      input.type = "file";
      input.accept = "image/jpeg,image/png";
      input.setAttribute("aria-label", "Local preview guide");
      input.onchange = async () => {
        if (!input.files.length) return;
        const ticket = ++guideRevision;
        try {
          const next = await decodeStill(input.files[0]);
          if (ticket !== guideRevision || !dialog.open) {
            next.close();
            return;
          }
          guide?.close();
          guide = next;
          rebuild();
        } catch (error) {
          status.textContent = error.message;
        }
      };
      controls.append(element("strong", "Local preview guide"), input);
      if (guide)
        controls.append(
          button("Clear guide", () => {
            guideRevision++;
            guide.close();
            guide = null;
            rebuild();
          }),
        );
    }
    if (guide) list.append(element("strong", "Local guide · preview only"));
    const help = element("details");
    help.append(
      element("summary", "Viewport shortcuts"),
      element(
        "p",
        ui.tab === "Camera"
          ? "Drag or use arrows to orbit. Shift pans. Wheel adjusts the lens. Distance changes perspective. Ctrl or ⌘ Z undoes an edit."
          : "Drag skin to pose or empty space to orbit. Shift pans. Alt changes depth. Q direct · W move · R rotate · F focus · H hide · X X-ray · Backspace reset. Arrow keys adjust selection, Alt for Z, Shift for fine steps.",
      ),
    );
    list.append(help);
    checkView();
    if (warning) ui.report(warning);
    if (ui.tab === "Camera" && background && !guide)
      controls.append(element("p", "Run to see the connected background."));
    if (options.unresolved)
      list.prepend(element("strong", "Linked size unresolved. Using local dimensions."));
    paint();
    if (index >= 0 && !focused.isConnected) {
      const replacement =
        (focusLabel && fields().find((f) => f.getAttribute("aria-label") === focusLabel)) ||
        (switching ? overlay : fields()[index]);
      (replacement && !replacement.disabled ? replacement : undo).focus({
        preventScroll: true,
      });
    }
  }
  const observer = new ResizeObserver(paint);
  dialog.onclose = () => {
    ui.endDrag();
    ui.finish();
    dialog.querySelector("dialog[open]")?.close();
    guide?.close();
    observer.disconnect();
    dispose(view);
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
  observer.observe(stage);
  rebuild();
  return dialog;
}
