import { pixelBudget } from "../ratio_preview.mjs";
import { resolveFollow, restoreShots } from "./follow.mjs";
import { angleView, fitView, pivotInFrame, targetFrame, targets, visible } from "./framing.mjs";
import { checked, orbit, pan, viewpoint } from "./camera.mjs";
import {
  prepareRotation,
  moveTarget,
  followContacts,
  pose,
  plantNearby,
  sideOf,
} from "./posing.mjs";
import {
  jointLabel,
  opposite,
  axes,
  add,
  mirrorPose,
  mul,
  rotate,
  skeleton,
  turnJoint,
} from "./rig.mjs";
import { record, restoreMeasurements, spacing } from "./measurements.mjs";
import { review } from "./review.mjs";
import { neutral } from "./fit.mjs";
import { decodeStill } from "./capture.mjs";
import { viewport } from "./viewport.mjs";
import { dispose, draw, drawGuide } from "./preview.mjs";

import { button, disclosure, element, inspect, line, select } from "./controls.mjs";

export function cameraBudget(size, count, linked) {
  if (!size) return "No aligned local size. Check the sizing inputs.";
  const prefix = linked ? "Linked estimate · " : "";
  return prefix + size.join(" × ") + " × " + count + " · " + pixelBudget(size, count).label;
}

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
    composing: !!options.compose,
    tab: "Body",
    free: false,
    pan: false,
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
  dialog.className = "lfgg-studio lfgg-node-ui lfgg-editor";
  dialog.setAttribute("aria-label", "Pose Studio");
  const header = element("header"),
    footer = element("footer");
  const workspace = element("div"),
    previewArea = element("div"),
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
  const caption = element("strong"),
    hint = element("span"),
    notice = element("span"),
    navigation = element("div"),
    outside = element("span");
  previewArea.className = "lfgg-view";
  caption.className = "lfgg-view-title";
  navigation.className = "lfgg-navigation";
  outside.setAttribute("role", "status");
  const title = line(caption, notice, outside);
  const inspectionActions = line();
  title.append(inspectionActions);
  previewArea.append(title, stage, navigation);
  workspace.append(previewArea, controls);
  controls.addEventListener("focusin", (e) => {
    const row = e.target.closest(".lfgg-adjust") ?? e.target.closest("label") ?? e.target;
    row.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
  const status = element("div");
  status.setAttribute("role", "status");
  const past = [],
    future = [];
  // Fit belongs to this draft only. Keep it out of shots and executable inputs.
  let fitted = new Set(),
    markerTimer;
  const snapshot = () => structuredClone({ draft, figureId, cameraId, metadata, fitted });
  function markPivot() {
    clearTimeout(markerTimer);
    ui.marked = true;
    markerTimer = setTimeout(() => {
      ui.marked = false;
      if (dialog.open && ui.composing) handles();
    }, 850);
  }
  let gesture, timer, pendingPose;
  function settleCameras() {
    if (!pendingPose) return;
    const before = pendingPose;
    pendingPose = null;
    const messages = resolveFollow(before, draft, metadata.shots, model);
    for (const id of fitted) if (!metadata.shots[id]?.target) fitted.delete(id);
    return messages.join(" ");
  }
  ui.follow = (follow) => change(() => (shot().follow = follow));
  const lastValid = new Map();
  for (const c of draft.cameras)
    if (visible(draft, c, ratio, model)) lastValid.set(c.id, viewpoint(c));
  const shot = () => metadata.shots[cameraId];
  ui.pivot = () => ui.frame.point;
  ui.report = (message) => (status.textContent = message);
  ui.fitting = () => fitted.has(cameraId);
  ui.setFit = (on) => change(() => (on ? fitted.add(cameraId) : fitted.delete(cameraId)));
  ui.target = (target, fit = false) => {
    try {
      const frame = targetFrame(draft, target, model);
      const view = fit ? fitView(camera(), frame, ratio) : null;
      change(() => {
        if (view) Object.assign(camera(), view);
        if (fit) fitted.add(cameraId);
        else fitted.delete(cameraId);
        markPivot();
        shot().target = target;
        if (target.kind === "all" && shot().follow === "rotation") shot().follow = "position";
      });
    } catch (error) {
      rebuild();
      ui.report(error.message);
    }
  };
  ui.angle = (name) =>
    ui.motion(null, (v) => angleView(v, ui.frame, name, ui.fitting() ? ratio : null), true);
  const recover = button("Last valid view", () =>
    ui.motion(null, (v) => Object.assign(v, lastValid.get(cameraId))),
  );
  function checkView() {
    if (!ui.composing) return;
    const ok = visible(draft, camera(), ratio, model);
    if (ok) lastValid.set(cameraId, viewpoint(camera()));
    recover.hidden = ok || !lastValid.has(cameraId);
    status.textContent = !ok ? camera().name + " misses every figure. Try Frame all." : "";
  }
  ui.finish = (kind) => {
    if (kind && gesture !== kind) return;
    clearTimeout(timer);
    gesture = null;
    if (kind) checkView();
  };
  ui.motion = (kind, fn, keepFit = false) => {
    try {
      const v = viewpoint(camera());
      fn(v);
      checked(v);
      if (!kind || gesture !== kind) {
        ui.finish();
        remember(false);
        gesture = kind;
      }
      if (!keepFit) fitted.delete(cameraId);
      markPivot();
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
    const previous = snapshot();
    dest.push(previous);
    ({ draft, figureId, cameraId, metadata, fitted } = source.pop());
    // A wrist edit at close range should undo without losing that inspection.
    if (cameraId !== previous.cameraId || figureId !== previous.figureId) clearInspection();
    ui.contact = ui.goal = null;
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
              fitted.delete(cameraId);
              enterCamera();
              markPivot();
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
  const poseMode = button("Pose", () => {
    if (ui.composing) set("composing", false);
  });
  const cameraMode = button("Camera", () => {
    if (ui.inspection) chooseInspection(false);
    else if (!ui.composing) {
      enterCamera();
      rebuild();
    }
  });
  const output = select("Output", [], cameraId, (id) => {
    ui.endDrag();
    clearInspection();
    cameraId = id;
    rebuild();
  });
  const actions = disclosure("Actions");
  actions.className = "lfgg-actions";
  const addCamera = button("Add camera", () => {
    if (ui.inspection) chooseInspection(true);
    else duplicate("cameras");
  });
  header.append(line(poseMode, cameraMode), output, addCamera, actions, line(undo, redo));
  dialog.addEventListener("pointerdown", (e) => {
    if (!actions.contains(e.target)) actions.open = false;
  });
  actions.addEventListener("focusout", (e) => {
    if (e.relatedTarget && !actions.contains(e.relatedTarget)) actions.open = false;
  });
  function clearInspection() {
    ui.inspection = ui.focus = null;
    ui.free = false;
  }
  function enterCamera() {
    clearInspection();
    ui.composing = true;
    ui.contact = null;
    ui.pan = false;
  }
  function useInspection(compose) {
    change(() => {
      Object.assign(camera(), viewpoint(ui.inspection));
      fitted.delete(cameraId);
      if (compose) enterCamera();
      else clearInspection();
    });
  }
  function chooseInspection(adding) {
    const prompt = element("dialog");
    const question = adding ? "Start the new camera from…" : "Keep this inspection?";
    prompt.className = "lfgg-choice";
    prompt.setAttribute("aria-label", question);
    const choose = (name, action) =>
      button(name, () => {
        prompt.close();
        action();
      });
    prompt.append(
      element("strong", question),
      element(
        "p",
        adding
          ? camera().name + " will stay unchanged."
          : "Use this view to replace " + camera().name + " in the draft.",
      ),
      line(
        choose("Use this view", () =>
          adding ? duplicate("cameras", true) : useInspection(true),
        ),
        choose((adding ? "Duplicate " : "Return to ") + camera().name, () => {
          if (adding) duplicate("cameras");
          else {
            enterCamera();
            rebuild();
          }
        }),
      ),
      button("Keep inspecting", () => prompt.close()),
    );
    prompt.onclose = () => prompt.remove();
    dialog.append(prompt);
    prompt.showModal();
  }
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
    const navigating = ui.composing || ui.free;
    overlay.setAttribute(
      "aria-label",
      navigating
        ? (ui.composing ? "Camera" : "Inspection") +
            " viewport. Arrow keys orbit, Shift and arrows pan."
        : "3D pose viewport. Drag joints to pose, Alt for depth. F to focus.",
    );
    poseMode.setAttribute("aria-pressed", String(!ui.composing));
    cameraMode.setAttribute("aria-pressed", String(ui.composing));
    const toggle = (label, k, active = ui[k], fn = () => set(k, !ui[k])) => {
      const control = button(label, fn);
      control.setAttribute("aria-pressed", String(active));
      return control;
    };
    navigation.replaceChildren();
    inspectionActions.replaceChildren();
    inspectionActions.hidden = !ui.inspection;
    if (navigating)
      navigation.append(
        toggle("Orbit", "pan", !ui.pan, () => set("pan", false)),
        toggle("Pan", "pan", ui.pan, () => set("pan", true)),
      );
    if (ui.composing) {
      if (shot().target && shot().target.kind !== "all")
        navigation.append(
          button("Reframe " + ui.region.toLowerCase(), () => ui.target(shot().target, true)),
        );
      navigation.append(
        button("Frame all", () => ui.target({ kind: "all" }, true)),
        recover,
      );
      hint.textContent = ui.pan
        ? "Drag anywhere to pan · Scroll to zoom"
        : "Drag to orbit around " +
          (shot().target?.id
            ? ui.subject.name + "’s " + ui.region.toLowerCase()
            : "all figures") +
          " · Scroll to zoom";
    } else {
      const inspect = button(ui.free ? "Resume posing" : "Inspect freely", () => {
        ui.contact = null;
        ui.inspect();
        ui.pan = false;
        ui.free = !ui.free;
        if (!ui.free) ui.clean = false;
        rebuild();
      });
      inspect.dataset.lfggFocus = "inspect";
      navigation.append(
        inspect,
        button("Inspect " + jointLabel(ui.joint).toLowerCase(), focusJoint),
      );
      if (ui.inspection)
        inspectionActions.append(
          button("Use view for " + camera().name, () => useInspection(false)),
          button("Return to " + camera().name, () => {
            clearInspection();
            rebuild();
          }),
        );
      if (ui.inspection)
        navigation.append(
          button("Frame all", () => {
            try {
              const group = targetFrame(draft, { kind: "all" }, model);
              Object.assign(ui.inspection, fitView(ui.inspection, group, ratio));
              ui.focus = group.point;
              rebuild();
            } catch (error) {
              ui.report(error.message);
            }
          }),
        );
      hint.textContent = ui.free
        ? "Drag anywhere to " + (ui.pan ? "pan" : "orbit") + " · Scroll to zoom"
        : ui.clean
          ? "Handles hidden · Drag to inspect"
          : "Drag a joint to pose · Drag empty space to inspect";
    }
    navigation.append(hint);
    ui.cursor();
    if (ui.composing) return;
    const choice = (label, options, k) =>
      select(
        label,
        options.map((x) => [x, x]),
        ui[k],
        (v) => set(k, v),
      );
    return {
      pose: [
        line(
          choice("Tool", ["Direct", "Move", "Rotate"], "tool"),
          choice("Space", ["Local", "World"], "space"),
        ),
        line(toggle("Symmetry", "mirror"), button("Reset joint", resetJoint)),
      ],
      display: [line(toggle("Skeleton", "skeleton"), toggle("X-ray", "xray"))],
    };
  }
  overlay.tabIndex = 0;
  overlay.onkeydown = (e) => {
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && key === "z") {
      e.preventDefault();
      (e.shiftKey ? redo : undo).click();
      return;
    }
    if (ui.free && key === "f") {
      e.preventDefault();
      focusJoint();
      return;
    }
    if (ui.composing || ui.free) {
      ui.cursor(e.shiftKey);
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const step = {
        arrowleft: [-1, 0],
        arrowright: [1, 0],
        arrowup: [0, -1],
        arrowdown: [0, 1],
      }[key];
      if (step) {
        e.preventDefault();
        const [x, y] = step;
        const pivot = ui.composing
          ? ui.pivot()
          : (ui.focus ?? add(person().position, [0, person().height / 2, 0]));
        const move = (v) =>
          e.shiftKey
            ? pan(v, pivot, x * 5, y * 5, overlay.clientHeight)
            : orbit(v, pivot, -x * 2, -y * 2);
        if (ui.composing) ui.motion(null, move);
        else {
          move(ui.inspection);
          paint();
        }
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
  const budget = element("output");
  budget.setAttribute("aria-label", "Camera pixel budget");
  const savedState = () => JSON.stringify([draft, metadata]);
  const applied = savedState();
  const dismiss = () => {
    ui.endDrag();
    ui.finish();
    settleCameras();
    if (savedState() === applied) return dialog.close();
    const prompt = element("dialog");
    prompt.className = "lfgg-choice";
    prompt.setAttribute("aria-label", "Discard draft?");
    const keep = button("Keep editing", () => prompt.close());
    prompt.append(
      element("strong", "Discard changes to this scene?"),
      element("p", "Saved library entries will stay in this browser."),
      line(keep, button("Discard", () => {
        prompt.close();
        dialog.close();
      })),
    );
    prompt.onclose = () => prompt.remove();
    dialog.append(prompt);
    prompt.showModal();
    keep.focus();
  };
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    dismiss();
  });
  footer.append(
    status,
    budget,
    button("Cancel", dismiss),
    button("Apply", () => {
      try {
        ui.endDrag();
        ui.finish();
        settleCameras();
        const lost = draft.cameras.find((c) => !visible(draft, c, ratio, model));
        if (lost) {
          cameraId = lost.id;
          enterCamera();
          rebuild();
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
      ? "Inspecting · " + camera().name + " unchanged"
      : ui.composing
        ? "Editing " + camera().name + " · Draft"
        : "Posing · " + jointLabel(ui.joint) + " · " + camera().name;
    outside.textContent =
      ui.composing && shot().target && !pivotInFrame(camera(), ui.pivot(), ratio)
        ? ui.region + " outside frame"
        : "";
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
  const entries = (items) => items.map((o) => [o.id, o.name]);
  function duplicate(kind, useView = false) {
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
        if (useView) Object.assign(copy, viewpoint(ui.inspection));
        else if (ui.fitting()) fitted.add(copy.id);
        cameraId = copy.id;
        enterCamera();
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
          fitted.delete(cameraId);
          cameraId = items[0].id;
          clearInspection();
        }
      }),
    );
    control.disabled = items.length === 1;
    return control;
  }
  function cameraActions() {
    const rename = element("input");
    rename.maxLength = 64;
    rename.value = camera().name;
    rename.setAttribute("aria-label", "View name");
    const saveName = () => {
      const name = rename.value.trim();
      if (!name) return rename.focus();
      actions.open = false;
      if (name !== camera().name) change(() => (camera().name = name));
      actions.firstElementChild.focus();
    };
    rename.onkeydown = (e) => {
      if (e.key === "Enter") saveName();
    };
    const menu = element("div");
    menu.append(
      rename,
      button("Rename camera", saveName),
      button("Save as preset", () => ui.cameras(true)),
      element("span", "Saves immediately in this browser."),
      button("My cameras", () => ui.cameras(false)),
      remove("cameras"),
    );
    menu.addEventListener("click", (e) => {
      if (e.target.tagName === "BUTTON") {
        actions.open = false;
        actions.firstElementChild.focus();
      }
    });
    actions.replaceChildren(element("summary", "Actions"), menu);
  }
  function poseTools(tools) {
    tools.figure = select("Figure", entries(draft.figures), figureId, (id) => {
      figureId = id;
      ui.contact = null;
      ui.focus = null;
      rebuild();
    });
    tools.figures = disclosure(
      "Manage figures",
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
    );
    tools.importPhotos = button("Import photos", () =>
      review(dialog, draft, model, metadata, (figures, selection, name, estimate) =>
        change(() => {
          clearInspection();
          ui.inspection = estimate ? { ...structuredClone(camera()), ...estimate } : null;
          draft.figures = figures;
          figureId = selection[0].target ?? selection[0].figure.id;
          metadata.label = name;
          for (const entry of selection) {
            const id = entry.target ?? entry.figure.id;
            metadata.measurements = metadata.measurements.filter((item) => item.id !== id);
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
    );
  }
  const expanded = new Set();
  function rebuild() {
    ui.endDrag();
    ui.finish();
    const warning = settleCameras();
    budget.textContent = cameraBudget(options.size, draft.cameras.length, options.unresolved);
    const switching = dialog.classList.contains("lfgg-composing") !== ui.composing;
    dialog.classList.toggle("lfgg-composing", ui.composing);
    const focused = document.activeElement;
    const fields = () => [...dialog.querySelectorAll("input,button,select,summary")];
    const identity = (el) =>
      el.dataset.lfggFocus ??
      el.getAttribute("aria-label") ??
      el.labels?.[0]?.textContent ??
      el.textContent;
    const oldFields = fields();
    const key = oldFields.includes(focused) ? identity(focused) : null;
    const index =
      key == null ? -1 : oldFields.filter((el) => identity(el) === key).indexOf(focused);
    for (const item of controls.querySelectorAll("details")) {
      const title = item.firstElementChild.textContent;
      if (item.open) expanded.add(title);
      else expanded.delete(title);
    }
    const scroll = switching ? 0 : controls.scrollTop;
    undo.disabled = !past.length;
    redo.disabled = !future.length;
    status.textContent = "";
    output.lastElementChild.replaceChildren(
      ...draft.cameras.map((c) => new Option(c.name, c.id)),
    );
    output.lastElementChild.value = cameraId;
    cameraActions();
    ui.shot = shot();
    ui.subject = draft.figures.find((f) => f.id === shot().target?.id) ?? person();
    if (ui.composing) {
      const t = shot().target;
      ui.region = t?.joint ? jointLabel(t.joint) : targets[t?.kind ?? "all"];
      ui.subjects = entries(draft.figures);
      ui.joints = Object.keys(skeleton(ui.subject, model)).filter((k) => k !== "root");
      ui.frame = targetFrame(draft, t ?? { kind: "all" }, model);
    }
    const tools = toolbar();
    if (!ui.composing) poseTools(tools);
    inspect({
      panel: controls,
      tools,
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
    if (entry && !ui.composing) {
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
      const floor = Math.min(
        ...draft.figures.flatMap((f) => {
          const b = skeleton(f, model);
          return [b.leftHeel.point[1], b.rightHeel.point[1]];
        }),
      );
      controls.append(element("span", "Estimated floor Y · " + floor.toFixed(3) + " m"));
    }
    if (metadata.label && !ui.composing)
      controls.append(element("span", "Relink · " + metadata.label));
    if (ui.composing) {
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
      ui.crop.append(element("strong", "Local preview guide"), input);
      if (guide)
        ui.crop.append(
          button("Clear guide", () => {
            guideRevision++;
            guide.close();
            guide = null;
            rebuild();
          }),
        );
      ui.crop.append(
        button("Done with crop", () => {
          ui.crop.open = false;
          ui.crop.firstElementChild.focus();
        }),
      );
    }
    notice.textContent = [
      options.unresolved && "Linked size unresolved. Using local dimensions.",
      guide && "Local guide · preview only",
    ]
      .filter(Boolean)
      .join(" · ");
    const help = disclosure(
      "Viewport shortcuts",
      element(
        "p",
        ui.composing
          ? "Choose Orbit or Pan and drag. Arrows orbit, Shift-arrows pan. Fit adjusts framing on angle changes. Wheel adjusts the lens. Distance changes perspective. Ctrl or ⌘ Z undoes an edit."
          : "Drag skin to pose or empty space to orbit. Shift pans. Alt changes depth. Q direct · W move · R rotate · F focus · H hide · X X-ray · Backspace reset. Arrow keys adjust selection, Alt for Z, Shift for fine steps.",
      ),
    );
    controls.append(help);
    checkView();
    if (warning) ui.report(warning);
    if (ui.composing && background && !guide)
      controls.append(element("p", "Run to see the connected background."));
    for (const item of controls.querySelectorAll("details"))
      item.open = expanded.has(item.firstElementChild.textContent);
    controls.scrollTop = scroll;
    paint();
    if (focused.disabled) {
      (focused === undo ? redo : focused === redo ? undo : overlay).focus();
    } else if (index >= 0 && !focused.isConnected) {
      const replacement = fields().filter((el) => identity(el) === key)[index];
      (replacement && !replacement.disabled && replacement.getClientRects().length
        ? replacement
        : overlay
      ).focus();
    }
  }
  const observer = new ResizeObserver(paint);
  dialog.onclose = () => {
    ui.endDrag();
    ui.finish();
    dialog.querySelector("dialog[open]")?.close();
    guide?.close();
    clearTimeout(markerTimer);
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
