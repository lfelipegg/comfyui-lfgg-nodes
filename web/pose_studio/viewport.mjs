import { project } from "./preview.mjs";
import { orbit } from "./controls.mjs";
import { add, clamp, digits, mul, rotate, sides, skeleton, solve, sub } from "./rig.mjs";

export function viewport(canvas, model, ui, context, remember, paint, rebuild, status) {
  let handles = [],
    drag = null;
  const ctx = canvas.getContext("2d");
  canvas.setAttribute(
    "aria-label",
    "3D pose viewport. Drag a handle to pose, drag empty space to orbit, Shift to pan, Alt to change depth.",
  );
  canvas.style.cursor = "grab";
  function refresh() {
    const { person, camera } = context();
    const bones = skeleton(person, model);
    const scale = canvas.width / (canvas.clientWidth || canvas.width);
    const projectPoint = (p) => project(p, camera, canvas.width, canvas.height);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    handles = [];
    const pins = Object.keys(person.pins);
    if (pins.length) {
      status.textContent = pins
        .map((name) => {
          const gap = Math.hypot(...sub(bones[name].point, person.pins[name]));
          return name + " pinned" + (gap > 0.001 ? " • gap " + (100 * gap).toFixed(1) + " cm" : "");
        })
        .join(" · ");
    }
    if (ui.clean) return;
    const keys =
      ui.tab === "Hand"
        ? digits.map((d) => ui.side + d + "Tip")
        : sides.flatMap((s) => [s + "Wrist", s + "Ankle"]);
    keys.push("placement");
    if (ui.tab === "Face") keys.push("gaze");
    for (const key of new Set([...keys, ...pins])) {
      const pinned = person.pins[key];
      const point =
        pinned ??
        (key === "placement" ? bones.spine.point : key === "gaze" ? person.gaze : bones[key].point);
      const [x, y, d] = projectPoint(point);
      if (d < 0.02) continue;
      const r = (key.endsWith("Tip") ? 4 : 7) * scale;
      ctx.beginPath();
      if (pinned) ctx.rect(x - r, y - r, r * 2, r * 2);
      else ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fillStyle = "#111a";
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.5 * scale;
      ctx.stroke();
      if (key === ui.joint || pinned) {
        ctx.font = 12 * scale + "px system-ui";
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 3 * scale;
        const label = key.replace(/([A-Z])/g, " $1") + (pinned ? " • pin" : "");
        ctx.strokeText(label, x + 10 * scale, y);
        ctx.fillStyle = "#fff";
        ctx.fillText(label, x + 10 * scale, y);
      }
      handles.push({ key, x: x / scale, y: y / scale, depth: d, point: [...point] });
    }
  }

  canvas.onpointerdown = (e) => {
    if (drag || e.button !== 0) return;
    const distance = (h) => Math.hypot(h.x - e.offsetX, h.y - e.offsetY);
    const handle = handles
      .filter((h) => distance(h) < 16)
      .sort((a, b) => distance(a) - distance(b))[0];
    const { person, camera } = context();
    const center = add(person.position, [0, person.height / 2, 0]);
    const depth = handle?.depth ?? Math.hypot(...sub(center, camera.position));
    const units = (2 * depth * Math.tan((camera.fov * Math.PI) / 360)) / canvas.clientHeight;
    drag = { handle, center, units, x: e.clientX, y: e.clientY, id: e.pointerId, changed: false };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
    e.preventDefault();
  };
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!dx && !dy) return;
    const { person, camera } = context();
    if (!drag.changed && (drag.handle || !ui.inspection)) remember();
    drag.changed = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    const delta = rotate(camera.rotation, mul(e.altKey ? [0, 0, -dy] : [dx, -dy, 0], drag.units));
    const handle = drag.handle;
    if (!handle) {
      if (e.shiftKey) camera.position = sub(camera.position, delta);
      else orbit(camera, drag.center, -dx * 0.32, -dy * 0.32);
    } else {
      const { key } = handle;
      handle.point = add(handle.point, delta);
      const targets = { ...person.pins };
      if (key === "placement") person.position = add(person.position, delta);
      else if (key === "gaze") person.gaze = handle.point;
      else {
        ui.joint = key.endsWith("Tip") ? ui.joint : key;
        if (person.pins[key]) person.pins[key] = handle.point;
        targets[key] = handle.point;
      }
      solve(person, model, targets, ui.poles);
    }
    paint();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
    canvas.style.cursor = "grab";
    rebuild();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    const { camera } = context();
    if (!ui.inspection) remember();
    camera.fov = clamp(camera.fov * Math.exp(e.deltaY * 0.001), 5, 120);
    rebuild();
  };
  return refresh;
}
