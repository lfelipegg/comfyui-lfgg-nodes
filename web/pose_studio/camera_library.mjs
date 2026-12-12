import { element as el, button, select, line } from "./controls.mjs";
import { draw, drawGuide, dispose } from "./preview.mjs";
import { collection, encode, merge, readBackup, recall, save } from "./camera_presets.mjs";
import { duplicate } from "./collection.mjs";
import { targets } from "./framing.mjs";
import { jointLabel } from "./rig.mjs";
import { modes } from "./follow.mjs";

const types = { relative: "Subject-relative", exact: "Exact" };
function nameField(value) {
  const input = el("input");
  input.value = value;
  input.maxLength = 64;
  input.setAttribute("aria-label", "Preset name");
  return input;
}
function download(entries) {
  if (!entries.length) throw Error("Select cameras to export.");
  const link = el("a");
  link.href = URL.createObjectURL(new Blob([encode(entries)], { type: "application/json" }));
  link.download = "lfgg-cameras.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function cameraLibrary(
  parent,
  { scene, camera, shot, subject, ratio, model, guide, saving, accept },
) {
  const dialog = el("dialog"),
    header = el("header"),
    main = el("div"),
    footer = el("footer"),
    status = el("div");
  const browser = el("section"),
    panel = el("section"),
    frame = el("div"),
    crop = el("canvas"),
    view = el("canvas");
  const title = saving ? "Save as preset" : "My cameras";
  dialog.className = "lfgg-studio lfgg-library lfgg-cameras";
  dialog.setAttribute("aria-label", title);
  status.setAttribute("role", "status");
  header.append(
    el("strong", title + " · " + camera.name),
    button("Back", () => dialog.close()),
  );
  main.className = "lfgg-library-main";
  main.append(browser, panel);
  footer.append(status);
  dialog.append(header, main, footer);
  parent.append(dialog);
  dialog.showModal();
  frame.className = "lfgg-frame";
  frame.append(crop, view);
  for (const canvas of [crop, view]) {
    canvas.width = Math.max(1, Math.round(840 * Math.min(1, ratio)));
    canvas.height = Math.max(1, Math.round(840 * Math.min(1, 1 / ratio)));
  }
  view.setAttribute("aria-label", "Preset preview");
  frame.style.aspectRatio = String(ratio);
  frame.style.maxWidth = 54 * ratio + "vh";
  dialog.onclose = () => {
    dispose(view);
    dialog.remove();
  };
  let saved = [],
    available = false,
    id = subject.id,
    busy = false;
  const marked = new Set();
  const message = (text) => (status.textContent = text);
  const guard = (fn) => async () => {
    if (busy) return;
    busy = true;
    try {
      await fn();
    } catch (e) {
      message(e.message);
    } finally {
      busy = false;
    }
  };
  async function write(entries) {
    if (!available) throw Error("Storage unavailable. Export JSON instead.");
    saved = await collection(saved, entries);
    marked.clear();
  }
  function preview(v) {
    drawGuide(crop, guide, v.background);
    draw(view, scene, v, model, Boolean(guide));
    const { zoom, x, y } = v.background;
    panel.replaceChildren(
      frame,
      el(
        "p",
        v.fov.toFixed(1) +
          "° lens · Background " +
          zoom.toFixed(2) +
          "× · X " +
          x.toFixed(2) +
          " · Y " +
          y.toFixed(2),
      ),
      el(
        "p",
        guide
          ? "Local guide · preview only"
          : "Run to see a connected background. The crop is saved even without an image.",
      ),
    );
  }
  function inspect(p) {
    const name = nameField(p.name);
    const relative = p.type === "relative" && p.target.kind !== "all";
    const destination = select(
      "Destination",
      scene.figures.map((f) => [f.id, f.name]),
      id,
      (value) => {
        id = value;
        inspect(p);
      },
    );
    const label = el(
      "strong",
      types[p.type] +
        " · " +
        (p.target
          ? (p.target.joint ? jointLabel(p.target.joint) : targets[p.target.kind]) +
            " · Follow " +
            modes[p.follow]
          : "Follow off"),
    );
    try {
      const candidate = recall(p, scene, id, ratio, model);
      preview(candidate.view);
      panel.append(
        button("Use preset", () => {
          accept(candidate);
          dialog.close();
        }),
      );
    } catch (e) {
      panel.replaceChildren(
        el("p", e.message),
        button("Back to camera", () => dialog.close()),
      );
    }
    if (relative) panel.prepend(destination);
    panel.prepend(label);
    panel.append(
      name,
      line(
        button(
          "Rename",
          guard(async () => {
            const renamed = { ...p, name: name.value };
            await write(saved.map((x) => (x === p ? renamed : x)));
            browse(renamed);
          }),
        ),
        button(
          "Duplicate",
          guard(async () => {
            await write(merge(saved, [{ ...p, name: name.value }]));
            browse(saved.at(-1));
          }),
        ),
        button(
          "Export",
          guard(() => download([p])),
        ),
        button(
          "Delete",
          guard(async () => {
            if (!confirm("Delete " + p.name + " from My cameras?")) return;
            await write(saved.filter((x) => x !== p));
            browse();
          }),
        ),
      ),
    );
  }
  function review(entries) {
    const choices = entries.map(() => "copy");
    panel.replaceChildren(el("strong", "Review " + entries.length + " cameras"));
    entries.forEach((p, i) => {
      const match = duplicate(saved, p);
      panel.append(
        select(
          p.name + " · " + types[p.type] + (match ? " · Duplicate of " + match.name : ""),
          [
            ["copy", match ? "Keep both" : "Add"],
            ["skip", "Skip"],
            ...(match ? [["replace", "Replace"]] : []),
          ],
          "copy",
          (v) => (choices[i] = v),
        ),
      );
    });
    panel.append(
      button(
        "Import cameras",
        guard(async () => {
          if (choices.includes("replace") && !confirm("Replace the selected camera presets?"))
            return;
          await write(merge(saved, entries, choices));
          browse();
          message("Imported into My cameras.");
        }),
      ),
    );
    panel.scrollTop = 0;
    panel.scrollIntoView({ block: "nearest" });
  }
  function browse(current = saved[0]) {
    message("Library changes survive Cancel. Use preset changes only the draft.");
    const file = el("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.setAttribute("aria-label", "Import cameras JSON");
    file.onchange = guard(async () => {
      const source = file.files[0];
      file.value = "";
      if (source) review(await readBackup(source));
    });
    const rows = el("div");
    browser.replaceChildren(
      line(
        button(
          "Export selected",
          guard(() => download([...marked])),
        ),
        button(
          "Export all",
          guard(() => download(saved)),
        ),
      ),
      el("strong", "Import cameras JSON"),
      file,
      rows,
    );
    if (!current) {
      panel.replaceChildren(
        el("p", "Use Save as preset to keep your first shot, or import a camera backup."),
      );
      return;
    }
    saved.forEach((p) => {
      const check = el("input");
      check.type = "checkbox";
      check.setAttribute("aria-label", "Select " + p.name);
      check.checked = marked.has(p);
      check.onchange = () => (check.checked ? marked.add(p) : marked.delete(p));
      const open = button(p.name + " · " + types[p.type], () => {
        for (const b of rows.querySelectorAll("button"))
          b.setAttribute("aria-pressed", String(b === open));
        inspect(p);
      });
      open.setAttribute("aria-pressed", String(current === p));
      rows.append(line(check, open));
    });
    inspect(current);
  }
  function form() {
    const name = nameField(camera.name);
    let type = shot.target ? "relative" : "exact";
    const help = el("p");
    const describe = () =>
      (help.textContent =
        type === "relative"
          ? "Adapt the angle, zoom and placement to a new subject and frame. Keep follow and background crop."
          : "Restore world position, rotation, lens and background crop. Follow starts off. A different aspect ratio changes the crop.");
    describe();
    const make = () => save(name.value, type, camera, shot, scene, ratio, model);
    browser.replaceChildren(
      el("strong", "Preset name"),
      name,
      select("Preset type", Object.entries(types), type, (v) => {
        type = v;
        describe();
      }),
      help,
      el(
        "p",
        "Saving here is immediate and survives scene Cancel. Back up My cameras before clearing browser data.",
      ),
      button(
        "Save to My cameras",
        guard(async () => {
          const p = make(),
            existing = duplicate(saved, p);
          const replace =
            existing && confirm("Replace " + existing.name + "? Cancel keeps both.");
          await write(merge(saved, [p], [replace ? "replace" : "copy"]));
          dialog.close();
        }),
      ),
      button(
        "Export JSON",
        guard(() => download([make()])),
      ),
    );
    preview(camera);
    name.focus();
    name.select();
  }
  if (saving) form();
  message("Loading My cameras…");
  collection()
    .then((entries) => {
      if (!dialog.open) return;
      available = true;
      saved = entries;
      message("");
      if (!saving) browse();
    })
    .catch((e) => message("Storage unavailable. Use Save as preset → Export JSON. " + e.message));
}
