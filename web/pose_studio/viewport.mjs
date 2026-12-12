import { pickSurface, project } from "./preview.mjs";
import { orbit, pan } from "./camera.mjs";
import {
  add,
  axes,
  clamp,
  conjugate,
  distance,
  dot,
  jointLabel as label,
  mul,
  rotate,
  skeleton,
  sub,
  turnJoint,
  unit,
} from "./rig.mjs";
import {
  attach,
  contactPoint,
  followContacts,
  overlap,
  plantNearby,
  pose,
  sideOf,
  sole,
} from "./posing.mjs";

const endpoint = (k) => /(Wrist|Ankle|Hand|Foot|Tip)$/.test(k);
const digit = /(Thumb|Index|Middle|Ring|Little)/;
function chain(k) {
  const side = sideOf(k);
  if (digit.test(k)) return k.replace(/(Tip|[123])$/, "");
  if (/(Clavicle|Shoulder|Elbow|Wrist|Hand)$/.test(k)) return side + "Arm";
  if (/(Hip|Knee|Ankle|Foot|Toes)$/.test(k)) return side + "Leg";
  return "body";
}
function candidates(b, ui, all = false) {
  return Object.keys(b).filter((k) => {
    if (["root"].includes(k) || /(Heel|ToeTip)$/.test(k)) return false;
    if (all) return !digit.test(k);
    if (ui.tab === "Face") return ["head", "neck"].includes(k);
    if (ui.tab === "Hand")
      return k.startsWith(ui.side) && (digit.test(k) || /(Hand|Wrist)$/.test(k));
    return !digit.test(k);
  });
}
function closest(b, keys, point) {
  return keys.reduce((best, k) =>
    distance(point, b[k].point) < distance(point, b[best].point) ? k : best,
  );
}
const colors = ["#ff8777", "#9dea97", "#70bbff"];

export function viewport(canvas, model, ui, context, remember, paint, rebuild, status) {
  const ctx = canvas.getContext("2d");
  let handles = [],
    gizmos = [],
    drag = null,
    hover = "",
    hoverFrame = 0;
  canvas.setAttribute(
    "aria-label",
    "3D pose viewport. Drag joints to pose, Alt for depth. Q direct, W move, R rotate, F focus, H hide overlays.",
  );
  const cursor = (shift = false) => {
    const navigating = ui.composing || ui.free;
    canvas.style.cursor =
      navigating && (ui.pan || shift)
        ? "move"
        : drag
          ? "grabbing"
          : !navigating && hover
            ? "pointer"
            : "grab";
  };
  ui.cursor = cursor;
  canvas.onkeyup = (e) => cursor(e.shiftKey);
  cursor();
  const screen = (p) => project(p, context().camera, canvas.clientWidth, canvas.clientHeight);
  const units = (d) =>
    (2 * d * Math.tan((context().camera.fov * Math.PI) / 360)) / canvas.clientHeight;
  function line(a, b, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function text(s, x, y, color = "#fff") {
    ctx.font = "600 12px system-ui";
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 3;
    ctx.strokeText(s, x, y);
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }
  function gizmo(b, key) {
    if (ui.tool === "Direct") return;
    const { point, rotation } = b[key],
      [x, y, d] = screen(point);
    if (d < 0.02) return;
    const basis = axes.map((axis) => (ui.space === "Local" ? rotate(rotation, axis) : axis));
    const radius = 54 * ui.size;
    for (const [i, axis] of basis.entries()) {
      const color = colors[i];
      let last;
      const ring = ui.tool === "Rotate";
      for (let j = 0; j <= (ring ? 64 : 1); j++) {
        const a = (j * Math.PI) / 32;
        const v = ring
          ? add(mul(basis[(i + 1) % 3], Math.cos(a)), mul(basis[(i + 2) % 3], Math.sin(a)))
          : mul(axis, j * 1.45);
        let p = screen(add(point, mul(v, radius * units(d)))).slice(0, 2);
        // Keep an end-on translation axis grabbable, including at frame center.
        if (!ring && j && Math.hypot(p[0] - x, p[1] - y) < radius * 0.5)
          p = [x - radius * 0.8, y + radius * 0.8];
        if (last) {
          line(last, p, "#111b", 4);
          line(last, p, color, 2);
          gizmos.push({ key, axis, a: last, b: p, ring, point, depth: d });
        }
        if (j === (ring ? 8 : 1)) {
          if (!ring) {
            ctx.fillStyle = color;
            ctx.fillRect(p[0] - 4, p[1] - 4, 8, 8);
          }
          text("XYZ"[i], p[0] + 5, p[1] - 4, color);
        }
        last = p;
      }
    }
  }
  function refresh() {
    const scale = canvas.width / (canvas.clientWidth || 1);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, canvas.width / scale, canvas.height / scale);
    handles = [];
    gizmos = [];
    if (ui.composing) {
      if (ui.marked) {
        const [x, y, d] = screen(ui.pivot());
        if (d >= 0.02) {
          ctx.beginPath();
          ctx.arc(x, y, 8, 0, 2 * Math.PI);
          for (const color of ["#111", "#fff"]) {
            ctx.lineWidth = color === "#111" ? 4 : 2;
            ctx.strokeStyle = color;
            ctx.stroke();
          }
          line([x - 3, y], [x + 3, y], "#111", 3);
          line([x, y - 3], [x, y + 3], "#111", 3);
          line([x - 3, y], [x + 3, y], "#fff");
          line([x, y - 3], [x, y + 3], "#fff");
        }
      }
      return;
    }
    const { scene, person: p } = context(),
      b = skeleton(p, model),
      sel = ui.joint;
    const info = [];
    function gap(name, target) {
      const error = distance(b[name].point, target);
      return error > 0.001 ? " · " + (error * 100).toFixed(1) + " cm gap" : "";
    }
    for (const [k, v] of Object.entries(p.pins)) info.push(label(k) + " pinned" + gap(k, v));
    for (const [k, v] of Object.entries(p.contacts))
      info.push(
        label(k) + " follows " + label(v.joint) + gap(k, contactPoint(scene, v, model)),
      );
    for (const [side, v] of Object.entries(p.plants)) {
      const error = distance(sole(p, b, side), v.point);
      info.push(
        label(side + "Foot") +
          " · " +
          v.mode +
          (error > 0.002 ? " · " + (100 * error).toFixed(1) + " cm gap" : ""),
      );
    }
    if (ui.contact) info.unshift("Click a surface for " + label(ui.contact));
    if (ui.goal && (ui.goal.id !== p.id || ui.goal.selection !== sel)) ui.goal = null;
    if (ui.goal?.residual > 0.001)
      info.unshift(
        label(ui.goal.key) + " · " + (ui.goal.residual * 100).toFixed(1) + " cm out of reach",
      );
    if (!drag && !hover) ui.warning = overlap(scene, p, model);
    if (ui.warning) info.push(ui.warning);
    if (ui.background) info.push("Run to see the composite in Preview Image");
    status.textContent = info.join("   ·   ");
    if (ui.clean || ui.free) return;
    const keys = candidates(b, ui);
    const selected = chain(sel),
      active = chain(hover || sel);
    if (ui.skeleton) {
      for (const k of keys) {
        const parent = b[k].parent;
        if (parent === "root") continue;
        const a = screen(b[parent].point),
          end = screen(b[k].point);
        if (Math.min(a[2], end[2]) < 0.02) continue;
        line(a, end, "#111b", 4);
        line(a, end, chain(k) === selected ? "#ffe39d" : "#eee", 1.5);
      }
    }
    function mark(key, point, kind = "", show = true) {
      const [x, y, d] = screen(point);
      if (d < 0.02) return;
      const chosen = key === sel,
        hot = hover === key,
        pin = !!p.pins[key];
      const constrained =
        p.contacts[key] || (/(Ankle|Foot|Toes)$/.test(key) && p.plants[sideOf(key)]);
      const r = (digit.test(key) ? 4 : chosen ? 8 : 6) * ui.size;
      handles.push({ key, x, y, depth: d, point: [...point], kind, show, r });
      if (!show && !hot) return;
      const color = pin
        ? "#ffd47a"
        : constrained
          ? "#b9f39e"
          : kind === "pole"
            ? "#efb1ff"
            : hot || chosen
              ? "#88e7ff"
              : "#fff";
      ctx.beginPath();
      if (pin || key === "placement") ctx.rect(x - r, y - r, r * 2, r * 2);
      else if (kind === "pole") {
        ctx.moveTo(x, y - r - 2);
        ctx.lineTo(x + r + 2, y);
        ctx.lineTo(x, y + r + 2);
        ctx.lineTo(x - r - 2, y);
        ctx.closePath();
      } else ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fillStyle = "#15191ce0";
      ctx.fill();
      ctx.lineWidth = hot || chosen ? 2.6 : 1.5;
      ctx.strokeStyle = color;
      ctx.stroke();
      if (chosen || constrained || hot) {
        ctx.fillStyle = color;
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
      if (hot || (chosen && ui.tool === "Direct") || kind === "pole") {
        const title =
          kind === "pole"
            ? "Bend"
            : label(key) + (pin ? " · pin" : constrained ? " · held" : "");
        text(
          title,
          clamp(x + r + 5, 4, canvas.clientWidth - ctx.measureText(title).width - 6),
          clamp(y - 5, 14, canvas.clientHeight - 5),
          color,
        );
      }
    }
    for (const k of new Set([...keys, ...Object.keys(p.pins)])) {
      const visible =
        ui.xray ||
        ui.skeleton ||
        k === sel ||
        chain(k) === selected ||
        chain(k) === active ||
        /Wrist$|Ankle$|Tip$/.test(k) ||
        p.pins[k];
      mark(k, p.pins[k] ?? b[k].point, "", !!visible);
      if (p.pins[k] && distance(p.pins[k], b[k].point) > 0.001)
        line(screen(p.pins[k]), screen(b[k].point), "#ffcf85", 2);
    }
    if (ui.tab === "Face") {
      const eye = add(
        b.head.point,
        rotate(b.head.rotation, mul([0, 0.094, 0.088], p.height / 1.76)),
      );
      const gaze = add(eye, mul(unit(sub(p.gaze, eye)), p.height * 0.105));
      mark("gaze", gaze);
    }
    if (ui.tab !== "Hand" && ui.tab !== "Face")
      mark("placement", add(b.pelvis.point, rotate(p.rotation, [-p.height * 0.235, 0, 0])));
    const arm = selected.endsWith("Arm");
    if (arm || selected.endsWith("Leg")) {
      const side = sideOf(sel),
        middle = side + (arm ? "Elbow" : "Knee"),
        end = side + (arm ? "Wrist" : "Ankle");
      const a = b[side + (arm ? "Shoulder" : "Hip")].point,
        m = b[middle].point,
        c = b[end].point;
      const ray = unit(sub(c, a)),
        bend = sub(sub(m, a), mul(ray, dot(sub(m, a), ray)));
      const direction = p.poles[end] ? rotate(p.rotation, p.poles[end]) : unit(bend);
      let point = add(m, mul(direction, p.height * 0.105));
      const [x, y, d] = screen(m),
        q = screen(point);
      if (Math.hypot(q[0] - x, q[1] - y) < 36)
        point = add(
          m,
          rotate(context().camera.rotation, [(side === "left" ? 1 : -1) * 48 * units(d), 0, 0]),
        );
      line(screen(m), screen(point), "#efb1ff", 1.5);
      mark(end + "Bend", point, "pole");
    }
    gizmo(b, sel);
  }
  function hit(x, y) {
    if (ui.clean || ui.free || ui.composing) return null;
    const { person, scene, camera } = context();
    const surface = pickSurface(
      scene.figures,
      model,
      camera,
      x,
      y,
      canvas.clientWidth,
      canvas.clientHeight,
    );
    if (ui.contact) {
      if (!surface) return null;
      const b = skeleton(surface.person, model);
      return {
        ...surface,
        key: closest(b, candidates(b, ui, true), surface.point),
        kind: "contact",
      };
    }
    let best = null,
      min = 8;
    for (const g of gizmos) {
      const ray = sub(g.b, g.a),
        d = sub([x, y], g.a),
        k = clamp(dot(d, ray) / (dot(ray, ray) || 1), 0, 1);
      const dist = distance(d, mul(ray, k));
      if (dist < min) {
        best = g;
        min = dist;
      }
    }
    const near = handles
      .map((h) => [h, Math.hypot(h.x - x, h.y - y)])
      .filter(
        ([h, d]) =>
          d <= Math.max(9, h.r + 5) &&
          (ui.xray ||
            !surface ||
            h.kind ||
            person.pins[h.key] ||
            h.key === "placement" ||
            h.key === "gaze" ||
            (surface.person === person &&
              h.depth - surface.depth < (0.145 * person.height) / 1.76)),
      )
      .sort(([a, i], [b, j]) => i - j || a.depth - b.depth)[0];
    if (best && (!near || near[1] > 6)) return best;
    if (near) return near[0];
    if (!surface) return null;
    const b = skeleton(surface.person, model);
    const key = closest(b, candidates(b, ui), surface.point);
    return { key, point: b[key].point, depth: surface.depth, person: surface.person };
  }
  canvas.onpointerdown = (e) => {
    if (drag || e.button !== 0) return;
    canvas.focus({ preventScroll: true });
    const h = hit(e.offsetX, e.offsetY);
    const { person, scene, camera } = context();
    if (!ui.composing && ui.contact) {
      if (h) {
        remember();
        const bone = skeleton(h.person, model)[h.key];
        const normal = unit(sub(h.point, bone.point));
        attach(
          person,
          ui.contact,
          h.person,
          h.key,
          add(h.point, mul(normal, (0.021 * person.height) / 1.76)),
          model,
        );
        ui.contact = null;
        followContacts(scene, model);
        rebuild();
      }
      return;
    }
    if (h) ui.goal = null;
    if (h && h.kind !== "pole") ui.pick(h.person ?? person, h.key);
    const p = context().person;
    const center = ui.composing
      ? ui.pivot()
      : ui.inspection && ui.focus
        ? ui.focus
        : add(p.position, [0, p.height / 2, 0]);
    drag = {
      h,
      center,
      units: units(h?.depth ?? distance(center, camera.position)),
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
      changed: false,
    };
    if (h) drag.point = [...h.point];
    canvas.setPointerCapture(e.pointerId);
    cursor(e.shiftKey);
    e.preventDefault();
    refresh();
  };
  canvas.onpointermove = (e) => {
    if (!drag) {
      if (hoverFrame) return;
      hoverFrame = requestAnimationFrame(() => {
        hoverFrame = 0;
        if (drag || !canvas.isConnected) return;
        const next = hit(e.offsetX, e.offsetY)?.key ?? "";
        if (hover !== next) {
          hover = next;
          refresh();
        }
        cursor(e.shiftKey);
      });
      return;
    }
    if (drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!dx && !dy) return;
    const { scene, person: p, camera } = context(),
      h = drag.h;
    if (!drag.changed && h) {
      remember();
      if (h.key !== "gaze") plantNearby(scene, p, model);
    }
    drag.changed = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    cursor(e.shiftKey);
    if (ui.composing) {
      ui.motion("drag", (v) =>
        e.shiftKey || ui.pan
          ? pan(v, drag.center, dx, dy, canvas.clientHeight)
          : orbit(v, drag.center, -dx * 0.32, -dy * 0.32),
      );
      return;
    }
    let delta = rotate(camera.rotation, mul(e.altKey ? [0, 0, -dy] : [dx, -dy, 0], drag.units));
    if (!h) {
      const view = ui.inspect();
      if (e.shiftKey || (ui.free && ui.pan))
        pan(view, drag.center, dx, dy, canvas.clientHeight);
      else orbit(view, drag.center, -dx * 0.32, -dy * 0.32);
    } else {
      const key = h.key,
        b = skeleton(p, model);
      if (h.axis && !h.ring) {
        const along = unit(sub(h.b, h.a));
        delta = mul(h.axis, dot(along, [dx, dy]) * drag.units);
      }
      drag.point = add(drag.point, delta);
      if (h.kind === "pole") {
        const end = key.slice(0, -4),
          m = b[end].parent;
        const d = sub(drag.point, b[m].point);
        if (Math.hypot(...d) > 1e-5) p.poles[end] = rotate(conjugate(p.rotation), unit(d));
        pose(scene, p, model);
        if (!p.pins[end] && (!end.endsWith("Ankle") || !p.plants[sideOf(end)]))
          pose(scene, p, model, end, b[end].point);
        followContacts(scene, model);
      } else if (key === "placement" || (key === "pelvis" && !h.ring && ui.tool !== "Rotate")) {
        p.position = add(p.position, delta);
        ui.settle("");
      } else if (key === "gaze") {
        const eye = add(
          b.head.point,
          rotate(b.head.rotation, mul([0, 0.094, 0.088], p.height / 1.76)),
        );
        p.gaze = add(eye, mul(unit(sub(drag.point, eye)), distance(p.gaze, eye)));
      } else if (!h.ring && ui.tool !== "Rotate" && endpoint(key)) ui.move(key, drag.point);
      else {
        const joint = key.replace(/Tip$/, "3");
        if (h.ring) {
          const travel = dot(unit(sub(h.b, h.a)), [dx, dy]);
          turnJoint(p, model, joint, h.axis, travel / (54 * ui.size), true);
        } else if (h.axis || ui.tool === "Move") {
          const pivot = b[joint].parent;
          if (pivot !== "root") {
            const from = sub(b[joint].point, b[pivot].point),
              axis = unit([
                from[1] * delta[2] - from[2] * delta[1],
                from[2] * delta[0] - from[0] * delta[2],
                from[0] * delta[1] - from[1] * delta[0],
              ]);
            if (Math.hypot(...axis) > 0.5)
              turnJoint(
                p,
                model,
                pivot,
                axis,
                Math.hypot(...delta) / Math.max(0.025, Math.hypot(...from)),
                true,
              );
          }
        } else if (/(Knee|Elbow|Toes|[123])$/.test(joint)) {
          turnJoint(
            p,
            model,
            joint,
            axes[0],
            (dx - dy) * 0.012 * (joint.endsWith("Elbow") ? -1 : 1),
          );
        } else {
          turnJoint(
            p,
            model,
            joint,
            rotate(camera.rotation, axes[e.altKey ? 2 : 1]),
            dx * 0.012,
            true,
          );
          turnJoint(p, model, joint, rotate(camera.rotation, axes[0]), dy * 0.012, true);
        }
        ui.settle(!h.ring && (h.axis || ui.tool === "Move") ? b[joint].parent : joint);
      }
    }
    paint();
  };
  canvas.onpointerleave = () => {
    if (!drag) {
      hover = "";
      refresh();
    }
  };
  ui.endDrag = () => {
    if (!drag) return;
    if (canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    if (drag?.changed && drag.h && ui.tool !== "Rotate" && /(Foot|Ankle)$/.test(drag.h.key)) {
      const { scene, person } = context();
      plantNearby(scene, person, model);
      ui.settle("");
    }
    drag = null;
    hover = "";
    cursor();
    return true;
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (drag?.id !== e.pointerId || !ui.endDrag()) return;
    if (ui.composing) ui.finish("drag");
    else rebuild();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    if (drag) return;
    if (ui.composing) {
      ui.motion(
        "wheel",
        (v) =>
          (v.fov = clamp(
            v.fov * Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.03 : 0.001)),
            5,
            120,
          )),
      );
      return;
    }
    const view = ui.inspect();
    view.fov = clamp(view.fov * Math.exp(e.deltaY * 0.001), 5, 120);
    rebuild();
  };
  return refresh;
}
