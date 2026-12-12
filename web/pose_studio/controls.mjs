import {
  axisAngle,
  conjugate,
  product,
  rotate,
  sides,
  digits,
  skeleton,
  solve,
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
      e.close();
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

export function orbit(camera, center, yaw, pitch = 0) {
  const q = product(
    ry(yaw),
    product(camera.rotation, product(rx(pitch), conjugate(camera.rotation))),
  );
  camera.position = add(center, rotate(q, sub(camera.position, center)));
  camera.rotation = product(q, camera.rotation);
}

export function inspect({
  panel,
  list,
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
  const bodyChange = (fn) =>
    change(() => {
      fn();
      solve(p, model, p.pins, ui.poles);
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
      values.map((k) => [k, k]),
      ui[key],
      (v) => {
        ui[key] = v;
        rebuild();
      },
    );
  const center = add(p.position, [0, p.height * 0.5, 0]);
  const cameraChange = (fn) => (ui.inspection ? (fn(), rebuild()) : change(fn));
  list.append(
    field("View name", c.name, (v) => change(() => (c.name = v))),
    line(
      button("Side view", () => cameraChange(() => orbit(view, center, 90))),
      button("Front view", () =>
        cameraChange(() => {
          view.rotation = [...identity];
          view.position = add(center, [0, 0, Math.hypot(...sub(center, view.position))]);
        }),
      ),
    ),
    button(ui.inspection ? "Return to camera" : "Inspect freely", () => {
      ui.inspection = ui.inspection ? null : structuredClone(c);
      rebuild();
    }),
  );
  if (ui.inspection)
    list.append(
      button("Copy view to camera", () =>
        change(() => {
          const { position, rotation, fov } = structuredClone(ui.inspection);
          Object.assign(c, { position, rotation, fov });
          ui.inspection = null;
        }),
      ),
    );
  list.append(
    element("strong", "Framing"),
    number("Vertical FOV", view, "fov", 5, 120, cameraChange, 1),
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
  panel.replaceChildren(
    field("Name", p.name, (v) => change(() => (p.name = v))),
    mode("Edit", ["Body", "Joint", "Hand", "Face", "Camera", "Background"], "tab"),
  );
  if (ui.tab === "Body") {
    panel.append(element("strong", "Pose"));
    const pose = (name) => button(name, () => bodyChange(() => preset(p, name)));
    panel.append(
      line(pose("Stand"), pose("Sit")),
      line(pose("Crouch"), pose("Reach")),
      element("strong", "Proportions"),
    );
    const shape = (name, values) =>
      button(name, () =>
        bodyChange(() => {
          [p.height, p.build, p.shoulders, p.hips] = values;
        }),
      );
    panel.append(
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
    vector(panel, "Placement", p.position);
    panel.append(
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
          Object.keys(bones).filter((k) => k !== "root" && !/(Tip|[123])$/.test(k)),
          "joint",
        ),
      );
      rotationFields(panel, p, ui.joint, bodyChange);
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
    } else target = handFields(panel, p, ui, mode, bodyChange);
    if (/(Wrist|Ankle|Tip)$/.test(target)) {
      const pin = p.pins[target];
      panel.append(
        button(pin ? "Release pin" : "Pin in world", () =>
          bodyChange(() => {
            if (pin) delete p.pins[target];
            else p.pins[target] = [...bones[target].point];
          }),
        ),
      );
      const point = pin ?? bones[target].point;
      vector(panel, target + (pin ? " • pinned" : " • target"), point, (fn) =>
        change(() => {
          fn();
          solve(p, model, { ...p.pins, [target]: point }, ui.poles);
        }),
      );
      if (!target.endsWith("Tip"))
        panel.append(
          select(
            "Bend",
            [
              ["default", "Natural"],
              ["out", "Outward"],
              ["in", "Inward"],
              ["back", "Reverse"],
            ],
            ui.bend[target] ?? "default",
            (v) =>
              change(() => {
                const sign = target.startsWith("left") ? 1 : -1;
                ui.bend[target] = v;
                ui.poles[target] = {
                  out: [sign, 0, 0],
                  in: [-sign, 0, 0],
                  back: [0, 0, target.endsWith("Ankle") ? -1 : 1],
                }[v];
                solve(p, model, { ...p.pins, [target]: point }, ui.poles);
              }),
          ),
        );
    }
  } else if (ui.tab === "Camera") {
    vector(
      panel,
      ui.inspection ? "Inspection view" : "Camera position",
      view.position,
      cameraChange,
    );
    for (const [i, name] of ["Pitch", "Orbit", "Roll"].entries()) {
      panel.append(
        line(
          element("span", name),
          ...[-5, 5].map((d) =>
            button(d + "°", () =>
              cameraChange(() => {
                if (i < 2) orbit(view, center, i ? d : 0, i ? 0 : d);
                else view.rotation = product(view.rotation, axisAngle(axes[2], radians(d)));
              }),
            ),
          ),
        ),
      );
    }
  } else if (ui.tab === "Background") {
    const crop = c.background;
    panel.append(
      element(
        "p",
        background
          ? "Run to see the composite in Preview Image"
          : "Connect an IMAGE to use a background.",
      ),
      number("Zoom", crop, "zoom", 1, 16, change, 0.1),
      number("Pan X", crop, "x", 0, 1, change, 0.05),
      number("Pan Y", crop, "y", 0, 1, change, 0.05),
      button("Reset crop", () => change(() => (c.background = { x: 0.5, y: 0.5, zoom: 1 }))),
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
}

function euler([x, y, z, w]) {
  return [
    Math.atan2(2 * (x * w - y * z), 1 - 2 * (x * x + y * y)),
    Math.asin(Math.max(-1, Math.min(1, 2 * (x * z + y * w)))),
    Math.atan2(2 * (z * w - x * y), 1 - 2 * (y * y + z * z)),
  ].map((r) => (r * 180) / Math.PI);
}

function rotationFields(panel, p, joint, update) {
  const angles = euler(p.joints[joint] ?? identity);
  const override = p.overrides.includes(joint);
  const bounds = joint.endsWith("Knee")
    ? [
        [0, 155],
        [-15, 15],
        [-8, 8],
      ]
    : joint.endsWith("Elbow")
      ? [
          [-155, 5],
          [-80, 80],
          [-15, 15],
        ]
      : /[123]$/.test(joint)
        ? [
            [-10, 105],
            [-15, 15],
            [-30, 30],
          ]
        : joint.endsWith("Shoulder")
          ? [
              [-180, 90],
              [-120, 120],
              [-170, 170],
            ]
          : [
              [-120, 120],
              [-90, 90],
              [-90, 90],
            ];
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
