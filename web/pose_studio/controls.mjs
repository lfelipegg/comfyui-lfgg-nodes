import { modes } from "./follow.mjs";
import { anglesByName, matchesAngle, targets } from "./framing.mjs";
import { angles, dolly, orbit, orient, orientation } from "./camera.mjs";
import { plant, heelLift, pose, sideOf, plantNearby, followContacts } from "./posing.mjs";
import {
  distance,
  euler,
  jointLabel,
  limits,
  mirrorPose,
  axisAngle,
  conjugate,
  product,
  rotate,
  sides,
  digits,
  skeleton,
  sub,
  add,
  mul,
  identity,
} from "./rig.mjs";

export function element(tag, text) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (tag === "dialog") {
    // Replacing the focused field may leave focus on the document body.
    // Scope Escape to the innermost open studio while it owns the modal.
    const dismiss = (event) => {
      if (event.key !== "Escape" || !e.open || e.querySelector("dialog[open]")) return;
      event.stopPropagation();
      event.preventDefault();
      const actions = e.querySelector(":scope > header .lfgg-actions[open]");
      if (actions) {
        actions.open = false;
        actions.firstElementChild.focus();
      } else if (e.dispatchEvent(new Event("cancel", { cancelable: true }))) e.close();
    };
    window.addEventListener("keydown", dismiss, true);
    e.addEventListener("close", () => window.removeEventListener("keydown", dismiss, true), {
      once: true,
    });
    e.onkeydown = (event) => event.stopPropagation();
  }
  return e;
}
export function button(text, action) {
  const e = element("button", text);
  e.type = "button";
  e.onclick = action;
  return e;
}
export function select(label, options, value, change) {
  const row = element("label", label);
  const field = element("select");
  field.setAttribute("aria-label", label);
  for (const [key, name] of options) field.add(new Option(name, key));
  field.value = value;
  field.onchange = () => change(field.value);
  row.append(field);
  return row;
}
export function line(...children) {
  const row = element("div");
  row.className = "lfgg-line";
  row.append(...children);
  return row;
}

export function disclosure(title, ...children) {
  const details = element("details");
  details.append(element("summary", title), ...children);
  return details;
}

function field(label, value, action, min, max, step = 0.01) {
  const row = element("label", label),
    input = element("input");
  if (typeof value === "number") {
    Object.assign(input, { type: "number", min, max, step: "any", value: +value.toFixed(5) });
    input.step = step;
  } else {
    input.maxLength = 64;
    input.value = value;
  }
  input.onchange = () => {
    if (typeof value === "number") {
      const v = input.valueAsNumber;
      if (!Number.isFinite(v) || v < min || v > max) {
        input.value = value;
        return;
      }
      action(v);
    } else action(input.value);
  };
  row.append(input);
  return row;
}

export const axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const radians = (deg) => (deg * Math.PI) / 180;
const rx = (deg) => axisAngle(axes[0], radians(deg));
const ry = (deg) => axisAngle(axes[1], radians(deg));

function preset(p, name) {
  p.joints = {};
  for (const side of sides) {
    if (name === "Sit" || name === "Crouch") {
      p.joints[side + "Hip"] = rx(name === "Sit" ? -90 : -65);
      p.joints[side + "Knee"] = rx(name === "Sit" ? 90 : 118);
      p.joints[side + "Ankle"] = rx(name === "Sit" ? 0 : -53);
    }
  }
  if (name === "Crouch") p.joints.spine = rx(20);
  if (name === "Reach") {
    p.joints.leftShoulder = rx(-68);
    p.joints.leftElbow = rx(-41);
  }
}

export function inspect({
  panel,
  tools,
  draft,
  p,
  c,
  model,
  change,
  rebuild,
  ui,
  view,
  background,
}) {
  const bodyChange = (fn, joint = "") =>
    change(() => {
      plantNearby(draft, p, model);
      fn();
      ui.settle(joint);
    });
  const vector = (parent, label, point, update = bodyChange) =>
    parent.append(
      element("strong", label),
      ...["X", "Y", "Z"].map((name, i) =>
        field(name + " (m)", point[i], (v) => update(() => (point[i] = v)), -100, 100),
      ),
    );
  const number = (name, obj, key, min, max, action = bodyChange, step = 0.01) =>
    field(name, obj[key], (v) => action(() => (obj[key] = v)), min, max, step);
  const mode = (label, values, key) =>
    select(
      label,
      values.map((k) => [k, key === "joint" ? jointLabel(k) : k]),
      ui[key],
      (v) => {
        if (key === "joint") ui.pick(p, v);
        else ui[key] = v;
        ui.contact = null;
        if (key === "tab" && v === "Joint" && /(Tip|[123])$/.test(ui.joint))
          ui.joint = ui.side + "Hand";
        if (ui.tab === "Hand") ui.joint = ui.side + ui.digit + ui.segment;
        if (key === "tab" && v === "Face") ui.joint = "head";
        rebuild();
      },
    );
  ui.syncView = null;
  if (ui.composing) {
    panel.replaceChildren();
    cameraControls(panel, c, ui);
    const crop = c.background;
    ui.crop = disclosure(
      "Background crop",
      element(
        "p",
        background
          ? "Run to see the composite in Preview Image."
          : "Connect an IMAGE to use a background.",
      ),
      number("Zoom", crop, "zoom", 1, 16, change, 0.1),
      number("Pan X", crop, "x", 0, 1, change, 0.05),
      number("Pan Y", crop, "y", 0, 1, change, 0.05),
      button("Reset crop", () => change(() => (c.background = { x: 0.5, y: 0.5, zoom: 1 }))),
    );
    panel.append(ui.crop);
    return;
  }
  const tabs = mode("Edit", ["Body", "Joint", "Hand", "Face"], "tab");
  const center = add(p.position, [0, p.height * 0.5, 0]);

  const navigate = (fn) => {
    ui.focus = null;
    ui.inspection ??= structuredClone(c);
    fn(ui.inspection);
    rebuild();
  };
  const display = disclosure(
    "Display and inspection",
    ...tools.display,
    line(
      button("Side view", () => navigate((v) => orbit(v, center, 90))),
      button("Front view", () =>
        navigate((v) => {
          v.rotation = [...identity];
          v.position = add(center, [0, 0, Math.hypot(...sub(center, v.position))]);
        }),
      ),
    ),
    field(
      "Vertical FOV",
      view.fov,
      (v) => navigate((inspection) => (inspection.fov = v)),
      5,
      120,
      1,
    ),
    select(
      "Backdrop",
      ["light", "gray", "dark"].map((v) => [v, v]),
      draft.backdrop,
      (v) => change(() => (draft.backdrop = v)),
    ),
    button(ui.clean ? "Show handles" : "Hide handles", () => {
      ui.clean = !ui.clean;
      rebuild();
    }),
  );
  display.append(
    field(
      "Handle size",
      ui.size,
      (v) => {
        ui.size = v;
        rebuild();
      },
      0.5,
      2.5,
      0.1,
    ),
  );
  const toggle = (label, value, fn) => {
    const control = button(label, fn);
    control.setAttribute("aria-pressed", String(value));
    return control;
  };
  const floor = disclosure(
    "Floor and feet",
    toggle("Auto plant feet", draft.autoPlant, () =>
      change(() => {
        draft.autoPlant = !draft.autoPlant;
        for (const f of draft.figures)
          for (const side of sides) if (f.plants[side]?.mode === "auto") delete f.plants[side];
      }),
    ),
    field(
      "Floor Y (m)",
      draft.floor,
      (v) =>
        change(() => {
          draft.floor = v;
          for (const f of draft.figures) {
            for (const foot of Object.values(f.plants)) foot.point[1] = v;
            pose(draft, f, model);
          }
          followContacts(draft, model);
        }),
      -100,
      100,
    ),
  );
  tools.figures.append(field("Name", p.name, (v) => change(() => (p.name = v))));
  panel.replaceChildren(
    tools.figure,
    line(
      button("Browse poses", () => ui.library("Browse poses")),
      button("Save pose", () => ui.library("Save pose")),
    ),
    tools.figures,
    tools.importPhotos,
    tabs,
    ...tools.pose,
  );
  if (ui.tab === "Body") {
    const pose = (name) =>
      button(name, () => {
        if (
          Object.keys(p.pins).length ||
          Object.values(p.plants).some((f) => f.mode !== "auto") ||
          Object.keys(p.contacts).length ||
          draft.figures.some((f) => Object.values(f.contacts).some((c) => c.id === p.id))
        ) {
          const copy = structuredClone(p);
          preset(copy, name);
          ui.library(name, copy);
          return;
        }
        bodyChange(() => {
          preset(p, name);
          for (const side of sides) if (p.plants[side]?.mode === "auto") delete p.plants[side];
        });
      });
    panel.append(
      line(pose("Stand"), pose("Sit")),
      line(pose("Crouch"), pose("Reach")),
      button("Fit to floor", () => ui.library("Fit to floor", p)),
    );
    const shape = (name, values) =>
      button(name, () =>
        bodyChange(() => {
          [p.height, p.build, p.shoulders, p.hips] = values;
        }),
      );
    const proportions = disclosure(
      "Proportions",
      line(
        shape("Neutral", [1.76, 1, 1, 1]),
        shape("Broad", [1.86, 1.16, 1.15, 1]),
        shape("Slim", [1.68, 0.82, 0.9, 0.95]),
      ),
      number("Height (m)", p, "height", 0.8, 2.6),
      number("Build", p, "build", 0.55, 1.6),
      number("Shoulders", p, "shoulders", 0.55, 1.6),
      number("Hips", p, "hips", 0.55, 1.6),
    );
    panel.append(proportions);
    const placement = disclosure("Placement");
    vector(placement, "Position", p.position);
    panel.append(placement);
    placement.append(
      line(
        ...[-15, 15].map((d) =>
          button("Turn " + d + "°", () =>
            bodyChange(() => (p.rotation = product(ry(d), p.rotation))),
          ),
        ),
      ),
    );
  } else if (ui.tab === "Joint" || ui.tab === "Hand") {
    const bones = skeleton(p, model);
    let target;
    if (ui.tab === "Joint") {
      panel.append(
        mode(
          "Joint",
          Object.keys(bones).filter((k) => k !== "root" && !/(Tip|Heel|[123])$/.test(k)),
          "joint",
        ),
      );
      const side = sideOf(ui.joint);
      if (/(Hip|Knee|Ankle|Foot|Toes)$/.test(ui.joint)) {
        const foot = p.plants[side];
        panel.append(
          button(foot ? "Release foot" : "Plant foot", () =>
            bodyChange(() => {
              if (foot) delete p.plants[side];
              else plant(draft, p, model, side);
            }),
          ),
        );
        panel.append(
          field(
            "Heel lift (°)",
            foot ? Math.max(0, euler(foot.rotation)[0]) : 0,
            (v) =>
              bodyChange(() => {
                if (!p.plants[side]) plant(draft, p, model, side);
                heelLift(p, side, v);
              }),
            0,
            75,
            1,
          ),
        );
      }
      if (/(Wrist|Hand)$/.test(ui.joint)) {
        const hand = side + "Hand",
          contact = p.contacts[hand];
        panel.append(
          button(
            contact ? "Release contact" : ui.contact ? "Cancel contact" : "Touch surface",
            () => {
              if (contact) bodyChange(() => delete p.contacts[hand]);
              else {
                ui.free = false;
                ui.contact = ui.contact ? null : hand;
                ui.clean = false;
                rebuild();
              }
            },
          ),
        );
        if (contact) {
          const leader = draft.figures.find((f) => f.id === contact.id);
          panel.append(element("span", "Following " + leader.name + " · " + contact.joint));
          if (contact.joint.endsWith("Hand") && leader !== p)
            panel.append(
              button("Swap leader", () =>
                bodyChange(() => {
                  const own = bones[hand],
                    other = skeleton(leader, model)[contact.joint];
                  leader.contacts[contact.joint] = {
                    id: p.id,
                    joint: hand,
                    offset: rotate(conjugate(own.rotation), sub(other.point, own.point)),
                  };
                  delete p.contacts[hand];
                }),
              ),
            );
        }
      }
      rotationFields(panel, p, ui.joint, (fn) => bodyChange(fn, ui.joint));
      if (/(Shoulder|Elbow|Wrist|Hip|Knee|Ankle)$/.test(ui.joint)) {
        const label = ui.joint.endsWith("Wrist")
          ? "Hand scale"
          : ui.joint.endsWith("Ankle")
            ? "Foot scale"
            : "Bone length ×";
        panel.append(
          field(
            label,
            p.lengths[ui.joint] ?? 1,
            (v) => bodyChange(() => (p.lengths[ui.joint] = v)),
            0.6,
            1.4,
          ),
        );
      }
      target = ui.joint;
    } else {
      target = handFields(panel, p, ui, mode, (fn) =>
        change(() => {
          const old = { ...p.joints };
          fn();
          if (ui.mirror)
            for (const [name, q] of Object.entries(p.joints)) {
              if (name.startsWith(ui.side) && q !== old[name]) mirrorPose(p, ui.side, name);
            }
          ui.settle();
        }),
      );
      panel.append(
        toggle("Assist fingertip reach", ui.assist, () => {
          ui.assist = !ui.assist;
          rebuild();
        }),
      );
    }
    if (/(Wrist|Ankle|Tip)$/.test(target)) {
      const pin = p.pins[target];
      panel.append(
        button(pin ? "Release pin" : "Pin in world", () =>
          bodyChange(() => {
            if (pin) delete p.pins[target];
            else {
              if (target.endsWith("Ankle")) delete p.plants[sideOf(target)];
              p.pins[target] = [...bones[target].point];
            }
          }),
        ),
      );
      const point = pin ?? bones[target].point;
      vector(panel, jointLabel(target) + (pin ? " • pinned" : " • target"), point, (fn) =>
        change(() => {
          plantNearby(draft, p, model);
          fn();
          ui.move(target, point);
        }),
      );
      if (!target.endsWith("Tip"))
        panel.append(
          select(
            "Bend",
            [
              ["default", "Natural"],
              ["custom", "Viewport"],
              ["out", "Outward"],
              ["in", "Inward"],
              ["back", "Reverse"],
            ],
            p.poles[target] ? "custom" : "default",
            (v) =>
              change(() => {
                const sign = target.startsWith("left") ? 1 : -1;
                if (v === "custom") return;
                p.poles[target] = {
                  out: [sign, 0, 0],
                  in: [-sign, 0, 0],
                  back: [0, 0, target.endsWith("Ankle") ? -1 : 1],
                }[v];
                if (!p.poles[target]) delete p.poles[target];
                if (target.endsWith("Ankle") && p.plants[sideOf(target)]) pose(draft, p, model);
                else pose(draft, p, model, target, point, ui.assist);
                followContacts(draft, model);
              }),
          ),
        );
    }
    if (/^(left|right)/.test(ui.joint))
      panel.append(
        button("Mirror " + sideOf(ui.joint) + " side", () =>
          bodyChange(() => mirrorPose(p, sideOf(ui.joint))),
        ),
      );
  } else if (ui.tab === "Face") {
    const expression = (label, brows, lids, mouth, jaw) =>
      button(label, () => change(() => (p.face = { brows, lids, mouth, jaw })));
    panel.append(
      line(
        expression("Neutral", 0, 0, 0, 0),
        expression("Smile", 0.35, 0.22, 0.95, 0.16),
        expression("Surprised", 1, 0, 0, 0.88),
      ),
      ...["brows", "lids", "mouth", "jaw"].map((k) =>
        number(
          k[0].toUpperCase() + k.slice(1),
          p.face,
          k,
          ["brows", "mouth"].includes(k) ? -1 : 0,
          1,
          change,
          0.05,
        ),
      ),
    );
    vector(panel, "Gaze target", p.gaze, change);
  }
  panel.append(floor, display);
}

function rotationFields(panel, p, joint, update) {
  const angles = euler(p.joints[joint] ?? identity);
  const override = p.overrides.includes(joint);
  const bounds = limits(joint);
  panel.append(element("strong", "Local rotation"));
  angles.forEach((angle, i) => {
    const [lo, hi] = override ? [-180, 180] : bounds[i];
    panel.append(
      field(
        "XYZ"[i] + " (°)",
        angle,
        (v) =>
          update(() => {
            angles[i] = v;
            p.joints[joint] = angles.reduce(
              (q, d, k) => product(q, axisAngle(axes[k], radians(d))),
              identity,
            );
          }),
        lo,
        hi,
        1,
      ),
    );
  });
  const check = element("input");
  check.type = "checkbox";
  check.checked = override;
  check.onchange = () =>
    update(() => {
      p.overrides = override ? p.overrides.filter((j) => j !== joint) : [...p.overrides, joint];
    });
  const label = element("label", "Override limits");
  label.append(check);
  panel.append(label);
}

function handFields(panel, p, ui, mode, update) {
  panel.append(mode("Hand", sides, "side"), mode("Finger", digits, "digit"));
  const key = ui.side + ui.digit;
  function hand(label) {
    return button(label, () =>
      update(() => {
        for (const digit of digits) {
          const curl =
            label === "Open" || (label === "Point" && digit === "Index")
              ? 0
              : digit === "Thumb"
                ? 38
                : 70;
          for (let i = 1; i <= 3; i++) p.joints[ui.side + digit + i] = rx(curl);
        }
      }),
    );
  }
  panel.append(
    line(hand("Open"), hand("Fist"), hand("Point")),
    field(
      "Curl (°)",
      euler(p.joints[key + 2] ?? identity)[0],
      (v) =>
        update(() => {
          for (let i = 1; i <= 3; i++) p.joints[key + i] = rx(v);
        }),
      0,
      105,
      1,
    ),
    field(
      "Spread (°)",
      euler(p.joints[key + 1] ?? identity)[2],
      (v) =>
        update(() => {
          const curl = euler(p.joints[key + 1] ?? identity)[0];
          p.joints[key + 1] = product(rx(curl), axisAngle(axes[2], radians(v)));
        }),
      -35,
      35,
      1,
    ),
    mode("Segment", ["1", "2", "3"], "segment"),
  );
  rotationFields(panel, p, key + ui.segment, update);
  return key + "Tip";
}

function cameraControls(panel, c, ui) {
  const sync = [];
  const { target, follow } = ui.shot;
  const kind = target?.kind ?? "figure";
  const choose = (kind, id = ui.subject.id, joint = target?.joint ?? ui.joint) =>
    kind === "all" ? { kind } : { kind, id, ...(kind === "joint" ? { joint } : {}) };
  const grid = () => {
    const group = element("div");
    group.className = "lfgg-shot-grid";
    return group;
  };
  const regions = grid();
  for (const k of ["figure", "waist", "face", "left", "right"]) {
    const action = button(targets[k], () => ui.target(choose(k), true));
    action.setAttribute("aria-pressed", String(k === target?.kind));
    regions.append(action);
  }
  const jointOptions = ui.joints.map((k) => [k, jointLabel(k)]);
  const joint = select(
    "Frame joint",
    [["", "Choose a joint"], ...jointOptions],
    target?.joint ?? "",
    (k) => {
      if (k) ui.target(choose("joint", ui.subject.id, k), true);
    },
  );
  joint.lastElementChild.options[0].disabled = true;
  joint.hidden = kind !== "joint";
  const joints = button("Joint…", () => {
    joint.hidden = !joint.hidden;
    joints.setAttribute("aria-expanded", String(!joint.hidden));
    if (!joint.hidden) joint.lastElementChild.focus();
  });
  joints.setAttribute("aria-expanded", String(!joint.hidden));
  joints.setAttribute("aria-pressed", String(kind === "joint"));
  regions.append(joints);
  panel.append(
    element(
      "strong",
      target
        ? "Frame · " +
            (target.id ? ui.subject.name + " · " : "") +
            ui.region +
            (follow === "off" ? "" : " · Follow " + modes[follow])
        : "Subject removed. Choose a new frame.",
    ),
    select("Subject", ui.subjects, ui.subject.id, (id) =>
      ui.target(choose(kind === "all" ? "figure" : kind, id), true),
    ),
    regions,
    joint,
  );

  const fit = element("input");
  fit.type = "checkbox";
  fit.disabled = !target;
  fit.onchange = () => ui.setFit(fit.checked);
  sync.push(() => (fit.checked = ui.fitting()));
  const fitLabel = element("label");
  fitLabel.append(fit, "Fit");
  fitLabel.title = "Refit the subject when choosing an angle";
  fit.setAttribute("aria-description", fitLabel.title);
  const angleLabel = element("strong", "Angle");
  const heading = line(angleLabel, fitLabel);
  heading.classList.add("lfgg-angle-heading");
  const common = grid(),
    extra = grid();
  extra.hidden = !ui.moreAngles;
  const more = button(extra.hidden ? "More…" : "Less", () => {
    ui.moreAngles = extra.hidden;
    extra.hidden = !ui.moreAngles;
    more.textContent = extra.hidden ? "More…" : "Less";
    more.setAttribute("aria-expanded", String(!extra.hidden));
  });
  more.setAttribute("aria-expanded", String(!extra.hidden));
  const angleButtons = new Map();
  const primary = ["Front", "Three-quarter left", "Three-quarter right"];
  for (const name of [
    ...primary,
    ...Object.keys(anglesByName).filter((n) => !primary.includes(n)),
  ]) {
    const action = button(name.replace("Three-quarter", "¾"), () => ui.angle(name));
    action.setAttribute("aria-label", name);
    angleButtons.set(name, action);
    (primary.includes(name) ? common : extra).append(action);
  }
  sync.push(() => {
    let label = "Angle";
    for (const [name, action] of angleButtons) {
      const active = matchesAngle(c, ui.frame, name);
      action.setAttribute("aria-pressed", String(active));
      if (active && !primary.includes(name)) label += " · " + name;
    }
    if (angleLabel.textContent !== label) angleLabel.textContent = label;
  });
  common.append(more);
  common.classList.add("lfgg-angle-grid");
  panel.append(heading, common, extra);
  const precision = disclosure("Precision and follow");
  if (target)
    precision.append(
      select(
        "Follow",
        Object.entries(modes).filter(([v]) => kind !== "all" || v !== "rotation"),
        follow,
        ui.follow,
      ),
    );
  precision.append(
    element("strong", "Change pivot only"),
    select("Pivot subject", ui.subjects, ui.subject.id, (id) =>
      ui.target(choose(kind === "all" ? "figure" : kind, id)),
    ),
    select("Pivot", Object.entries(targets), target?.kind ?? "", (k) => ui.target(choose(k))),
  );
  if (kind === "joint")
    precision.append(
      select("Pivot joint", jointOptions, target.joint, (k) =>
        ui.target(choose("joint", ui.subject.id, k)),
      ),
    );
  function control(label, read, write, min, max, step, range) {
    const row = field(
      label,
      read(),
      (value) => ui.motion(null, (v) => write(v, value)),
      min,
      max,
      step,
    );
    const input = row.lastElementChild;
    const commit = input.onchange;
    input.onchange = () => {
      commit();
      input.value = +read().toFixed(5);
    };
    sync.push(() => {
      if (document.activeElement !== input) input.value = +read().toFixed(5);
    });
    if (!range) {
      precision.append(row);
      return;
    }
    const isDistance = range === "Camera distance";
    const group = element("div");
    group.className = "lfgg-adjust";
    const ends = line(
      element("span", isDistance ? "Closer" : "Wide"),
      element("span", isDistance ? "Farther" : "Tight"),
    );
    const slider = element("input");
    Object.assign(slider, { type: "range", min, max, step });
    slider.setAttribute("aria-label", range);
    if (range === "Lens zoom") slider.dir = "rtl";
    slider.oninput = () => ui.motion(slider, (v) => write(v, slider.valueAsNumber));
    slider.onchange = slider.onlostpointercapture = slider.onblur = () => ui.finish(slider);
    sync.push(() => (slider.value = read()));
    group.append(row, slider, ends);
    panel.append(group);
    return slider;
  }
  const meters = () => distance(c.position, ui.pivot());
  const range = control(
    "Distance (m)",
    meters,
    (v, n) => dolly(v, ui.pivot(), n),
    0.02,
    350,
    0.001,
    "Camera distance",
  );
  // Keep the slider useful for close work without rescaling mid-drag.
  sync.push(() => {
    if (document.activeElement !== range) {
      range.max = Math.max(1, meters() * 2);
      range.value = meters();
    }
  });
  control(
    "Lens (°)",
    () => c.fov,
    (v, n) => (v.fov = n),
    5,
    120,
    0.1,
    "Lens zoom",
  );
  panel.append(precision);
  precision.append(element("strong", "Rotation"));
  ["Pitch", "Orbit", "Roll"].forEach((label, i) => {
    const limit = i === 0 ? 90 : 180;
    control(
      label + " (°)",
      () => angles(c.rotation)[i],
      (v, n) => {
        const a = angles(v.rotation);
        a[i] = n;
        orient(v, ui.pivot(), orientation(...a));
      },
      -limit,
      limit,
      1,
    );
  });
  precision.append(element("strong", "Camera position"));
  for (const [i, k] of ["X", "Y", "Z"].entries())
    control(
      k + " (m)",
      () => c.position[i],
      (v, n) => (v.position[i] = n),
      -100,
      100,
      0.01,
    );

  ui.syncView = () => sync.forEach((fn) => fn());
}
