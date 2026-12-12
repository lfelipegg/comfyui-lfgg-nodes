import { button, element as el, line, select } from "./controls.mjs";
import { neutral } from "./fit.mjs";
import { draw, dispose } from "./preview.mjs";
import { jointLabel, opposite } from "./rig.mjs";
import { catalog } from "./catalog.mjs";
import { candidate, inspection, elevation } from "./templates.mjs";
import {
  collection,
  duplicate,
  encode,
  merge,
  readBackup,
  regions,
  saveTemplate,
  supports,
} from "./collection.mjs";

const options = (values) => values.map((v) => [v, v]);
function input(label, value = "", type = "text") {
  const field = el("input");
  Object.assign(field, { type, value, placeholder: label, maxLength: 64 });
  field.setAttribute("aria-label", label);
  return field;
}
function check(label, checked, fn) {
  const row = el("label"),
    field = input(label, "", "checkbox");
  field.checked = checked;
  field.onchange = () => fn(field.checked);
  row.append(field, document.createTextNode(label));
  return row;
}
const previewParts = (t, mirror = false) =>
  t.partial ? Object.keys(t.roles[0].joints).map((k) => (mirror ? opposite(k) : k)) : [];
const describe = (t) =>
  [
    t.name,
    t.roles.length + " figure" + (t.roles.length > 1 ? "s" : ""),
    ...new Set(t.roles.map((r) => r.support)),
  ].join(" · ");
const notice =
  "My poses is shared by users of this browser profile and ComfyUI origin. Export a backup before clearing site data.";
let builtins;

function tiles(grid, scene, model) {
  const canvas = el("canvas"),
    cache = new Map(),
    waiting = new Set();
  canvas.width = canvas.height = 192;
  let frame;
  function paint() {
    const tile = waiting.values().next().value;
    if (!tile) return;
    waiting.delete(tile);
    const t = tile.pose;
    try {
      if (!cache.has(t)) {
        const sample = { ...scene, figures: [neutral(0)], autoPlant: false, floor: 0 };
        const preview = candidate(sample, t, model, { fit: true, thumbnail: true });
        draw(
          canvas,
          preview.scene,
          inspection(preview.cast, model, t.angle, elevation(t), previewParts(t), true),
          model,
          false,
          true,
        );
        if (cache.size >= 48) cache.delete(cache.keys().next().value);
        cache.set(t, canvas.toDataURL());
      }
      const img = el("img");
      img.alt = "";
      img.src = cache.get(t);
      tile.prepend(img);
    } catch (error) {
      tile.append(el("small", error.message));
    }
    frame = requestAnimationFrame(paint);
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting && grid.contains(target) && !target.querySelector("img")) waiting.add(target);
        else {
          waiting.delete(target);
          target.querySelector("img")?.remove();
        }
      }
      cancelAnimationFrame(frame);
      if (waiting.size) frame = requestAnimationFrame(paint);
    },
    { root: grid },
  );
  function stop() {
    observer.disconnect();
    waiting.clear();
    cancelAnimationFrame(frame);
  }
  return {
    stop,
    observe: (tile) => observer.observe(tile),
    close() {
      stop();
      dispose(canvas);
      cache.clear();
    },
  };
}

export function library(parent, draft, person, model, camera, ratio, mode, shortcut, accept) {
  const dialog = el("dialog"),
    header = el("header"),
    main = el("div"),
    footer = el("footer"),
    status = el("div"),
    title = el("strong");
  dialog.className = "lfgg-studio lfgg-library";
  dialog.setAttribute("aria-label", mode);
  status.setAttribute("role", "status");
  header.append(
    title,
    button("Back", () => dialog.close()),
  );
  footer.append(status);
  dialog.append(header, main, footer);
  parent.append(dialog);
  dialog.showModal();
  const grid = el("div"),
    panel = el("section"),
    canvas = el("canvas");
  main.className = "lfgg-library-main";
  grid.className = "lfgg-tiles";
  canvas.width = canvas.height = 568;
  const thumbs = tiles(grid, draft, model);
  dialog.onclose = () => {
    thumbs.close();
    dispose(canvas);
    dialog.remove();
  };
  let saved = [],
    personal = false,
    current,
    available = false;
  const marked = new Set();
  const message = (text) => (status.textContent = text);
  const guard = (fn) => async () => {
    try {
      await fn();
    } catch (e) {
      message(e.message);
    }
  };
  async function write(next) {
    if (!available) throw Error("Storage unavailable. Export a file instead.");
    saved = await collection(saved, next);
  }
  function download(entries) {
    if (!entries.length) throw Error("Select poses to export.");
    const link = el("a");
    link.href = URL.createObjectURL(new Blob([encode(entries)], { type: "application/json" }));
    link.download = "lfgg-poses.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function review(t, fit = false) {
    current = t;
    const ids = [person.id, ...draft.figures.filter((f) => f !== person).map((f) => f.id)];
    ids.length = t.roles.length;
    for (let i = 0; i < ids.length; i++) ids[i] ??= "";
    let mirror = false,
      release = [],
      angle = t.angle,
      pitch = elevation(t),
      result;
    const info = el("div"),
      roles = el("div"),
      use = button("Use pose", () => {
        if (!result || result.blocked) return;
        dialog.close();
        accept(result.scene);
      });
    const mirrorButton = button("Mirror", () => {
      mirror = !mirror;
      update();
    });
    function paint() {
      if (!result) return;
      draw(
        canvas,
        result.scene,
        inspection(result.cast, model, angle, pitch, previewParts(t, mirror)),
        model,
      );
    }
    function update() {
      use.disabled = true;
      result = null;
      info.replaceChildren();
      mirrorButton.setAttribute("aria-pressed", mirror);
      partsLabel.textContent = previewParts(t, mirror).map(jointLabel).join(", ");
      try {
        const trial = candidate(draft, t, model, { ids, fit, mirror, release, camera, ratio });
        result = trial;
        paint();
        info.append(el("strong", trial.scene.figures.length + " figures in scene"));
        for (const text of trial.moves) info.append(el("p", text));
        for (const c of trial.conflicts) {
          info.append(
            select(c.label, options(["Keep", "Release"]), c.released ? "Release" : "Keep", (value) => {
              release = release.filter((x) => x !== c.id);
              if (value === "Release") release.push(c.id);
              update();
              [...info.querySelectorAll("select")]
                .find((f) =>
                  f.getAttribute("aria-label").startsWith(c.label.split(" · ").slice(0, 2).join(" · ")),
                )
                ?.focus();
            }),
          );
        }
        if (trial.blocked) info.append(el("p", "Resolve incompatible holds or change roles before use."));
        for (const warning of trial.warnings) info.append(el("p", warning));
        use.disabled = trial.blocked;
      } catch (e) {
        result = null;
        info.append(el("p", e.message));
      }
      canvas.hidden = !result;
    }
    function assignments() {
      roles.replaceChildren();
      if (t.roles.length < 2) return;
      t.roles.forEach((r, i) => {
        const choices = draft.figures.map((p) => [p.id, p.name]);
        if (i) choices.push(["", "Add new"]);
        roles.append(
          select(r.label + (i ? "" : " · Anchor"), choices, ids[i], (value) => {
            const other = value ? ids.indexOf(value) : -1;
            if (other >= 0) ids[other] = ids[i];
            ids[i] = value;
            if (!ids[0]) [ids[0], ids[i]] = [ids[i], ids[0]];
            release = [];
            assignments();
            update();
            roles.querySelectorAll("select")[i].focus();
          }),
        );
      });
    }
    const orbit = (dx, dy) => {
      angle += dx;
      pitch = Math.max(-88, Math.min(88, pitch + dy));
      paint();
    };
    canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
    canvas.onpointermove = (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) orbit(e.movementX * 0.6, e.movementY * 0.6);
    };
    const preview = el("div");
    preview.className = "lfgg-inspect";
    preview.append(
      canvas,
      line(
        ...[
          ["Left", -30, 0],
          ["Right", 30, 0],
          ["Up", 0, -15],
          ["Down", 0, 15],
        ].map(([name, x, y]) => button(name, () => orbit(x, y))),
      ),
    );
    panel.replaceChildren(el("strong", describe(t)), preview, mirrorButton);
    if (t.roles.some((r) => r.support === "Airborne"))
      panel.append(el("p", "Fit lifts airborne figures only if they intersect the floor."));
    const partsLabel = el("p");
    if (!t.partial)
      panel.append(
        select(
          "Placement",
          options(["Keep placement", "Fit to floor"]),
          fit ? "Fit to floor" : "Keep placement",
          (v) => {
            fit = v === "Fit to floor";
            update();
          },
        ),
      );
    if (t.partial) panel.append(partsLabel);
    panel.append(roles, use, info);
    assignments();
    update();
    if (personal) {
      const rename = input("New name", t.name);
      panel.append(
        el("p", [...t.tags, ...t.roles.map((r) => r.label)].join(" · ")),
        rename,
        line(
          button(
            "Rename",
            guard(async () => {
              await write(saved.map((x) => (x === t ? { ...x, name: rename.value } : x)));
              browse();
            }),
          ),
          button(
            "Save a copy",
            guard(async () => {
              await write(merge(saved, [{ ...t, name: rename.value }]));
              browse();
            }),
          ),
        ),
        line(
          button(
            "Export pose",
            guard(() => download([t])),
          ),
          button(
            "Delete pose",
            guard(async () => {
              if (confirm("Delete " + t.name + " from My poses?")) {
                await write(saved.filter((x) => x !== t));
                browse();
              }
            }),
          ),
        ),
      );
    }
    panel.scrollTop = 0;
  }
  function importReview(entries) {
    if (!entries.length) throw Error("No poses in this backup.");
    const choices = [];
    panel.replaceChildren(el("strong", "Review " + entries.length + " poses"));
    entries.forEach((t, i) => {
      const match = duplicate(saved, t);
      panel.append(
        el("p", [...t.roles.map((r) => r.label), ...t.tags].join(" · ")),
        select(
          describe(t) + (match ? " · Duplicate of " + match.name : ""),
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
        "Import poses",
        guard(async () => {
          if (choices.includes("replace") && !confirm("Replace the selected personal poses?")) return;
          await write(merge(saved, entries, choices));
          browse();
          message("Imported into My poses.");
        }),
      ),
    );
    panel.scrollTop = 0;
    panel.scrollIntoView({ block: "nearest" });
  }
  function browse() {
    current = null;
    marked.clear();
    thumbs.stop();
    canvas.onpointerdown = canvas.onpointermove = null;
    main.replaceChildren();
    panel.replaceChildren(el("p", "Select a pose to inspect it on your figures."));
    const left = el("div"),
      filters = el("div"),
      total = el("strong"),
      search = input("Search poses", "", "search");
    total.setAttribute("role", "status");
    for (const tab of header.querySelectorAll("button[data-source]"))
      tab.setAttribute("aria-pressed", String(tab.dataset.source === (personal ? "mine" : "built")));
    left.className = "lfgg-browser";
    filters.className = "lfgg-filters";
    const list = personal ? saved : (builtins ??= catalog(model));
    const index = list.map((t) => ({
      t,
      text: [t.name, t.style, ...t.tags, ...t.roles.map((r) => r.support)].join(" ").toLowerCase(),
      regions: Object.keys(regions).filter((key) =>
        t.roles.some((r) => regions[key].some((j) => Object.hasOwn(r.joints, j))),
      ),
    }));
    const values = {};
    function filter() {
      thumbs.stop();
      grid.replaceChildren();
      const query = search.value.trim().toLowerCase().split(/\s+/);
      const matches = index.filter(
        ({ t, text, regions }) =>
          query.every((word) => text.includes(word)) &&
          (!values.Style || values.Style === t.style) &&
          (!values.Figures || +values.Figures === t.roles.length) &&
          (!values.Kind || values.Kind === (t.partial ? "Partial" : "Full")) &&
          (!values.Region || regions.includes(values.Region)) &&
          (!values.Support || t.roles.some((r) => r.support === values.Support)),
      );
      total.textContent = matches.length + (matches.length === 1 ? " result" : " results");
      if (!matches.length)
        grid.append(
          el(
            "p",
            !list.length ? "Save a pose or import a JSON backup." : "No matches. Try clearing filters.",
          ),
        );
      for (const { t } of matches) {
        const tile = button(describe(t), () => {
          for (const b of grid.querySelectorAll("button"))
            b.setAttribute("aria-pressed", String(b === tile));
          review(t);
          panel.scrollIntoView({ block: "nearest" });
        });
        tile.pose = t;
        tile.setAttribute("aria-pressed", String(t === current));
        const cell = el("div");
        cell.append(tile);
        if (personal)
          cell.append(check("Export", marked.has(t), (on) => (on ? marked.add(t) : marked.delete(t))));
        grid.append(cell);
        thumbs.observe(tile);
      }
      grid.scrollTop = 0;
    }
    search.oninput = filter;
    filters.append(search);
    for (const [key, choices] of Object.entries({
      Style: new Set(list.map((t) => t.style)),
      Figures: ["1", "2", "3", "4", "5", "6"],
      Kind: ["Full", "Partial"],
      Support: supports,
      Region: Object.keys(regions),
    })) {
      filters.append(
        select(key, [["", "All"], ...options([...choices])], "", (v) => {
          values[key] = v;
          filter();
        }),
      );
    }
    filters.append(
      button("Clear filters", () => {
        search.value = "";
        for (const f of filters.querySelectorAll("select")) f.value = "";
        for (const k in values) delete values[k];
        filter();
      }),
      total,
    );
    left.append(filters);
    if (personal) {
      const file = input("Import JSON", "", "file");
      file.accept = ".json,application/json";
      file.onchange = guard(async () => {
        const f = file.files[0];
        file.value = "";
        if (f) importReview(await readBackup(f));
      });
      const label = el("label", "Import JSON");
      label.append(file);
      left.append(
        line(
          label,
          button(
            "Export selected",
            guard(() => download([...marked])),
          ),
          button(
            "Export all",
            guard(() => download(saved)),
          ),
        ),
      );
    }
    left.append(grid);
    main.append(left, panel);
    filter();
    search.focus();
  }
  function saveForm() {
    const name = input("Pose name"),
      tags = input("Tags, comma separated"),
      selected = new Set([person]),
      parts = new Set();
    const form = el("section"),
      fields = el("div"),
      summary = el("p");
    const labels = new Map(),
      support = new Map();
    let partial = false,
      anchor = person;
    const cast = () => [anchor, ...draft.figures.filter((p) => selected.has(p) && p !== anchor)];
    tags.maxLength = 542;
    const make = () =>
      saveTemplate(partial ? [anchor] : cast(), {
        name: name.value.trim(),
        tags: tags.value
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
        labels: cast().map((p) => labels.get(p)),
        supports: cast().map((p) => support.get(p)),
        parts: partial ? [...parts] : undefined,
      });
    function rebuild() {
      fields.replaceChildren();
      if (partial) {
        const details = el("div"),
          individual = el("div");
        details.className = individual.className = "lfgg-selections";
        function refresh() {
          for (const row of fields.querySelectorAll("label")) {
            const keys = row.keys;
            if (!keys) continue;
            row.firstChild.checked = keys.every((k) => parts.has(k));
            row.firstChild.indeterminate = !row.firstChild.checked && keys.some((k) => parts.has(k));
          }
          summary.textContent = [...parts].map(jointLabel).join(", ") || "Choose joints or regions.";
        }
        function option(label, keys) {
          const row = check(label, false, (on) => {
            for (const k of keys) on ? parts.add(k) : parts.delete(k);
            refresh();
          });
          row.keys = keys;
          return row;
        }
        for (const [label, keys] of Object.entries(regions)) details.append(option(label, keys));
        for (const key of new Set(Object.values(regions).flat()))
          individual.append(option(jointLabel(key), [key]));
        fields.append(details, el("strong", "Individual joints"), individual);
        refresh();
      } else {
        for (const p of draft.figures) {
          const row = check(p.name, selected.has(p), (on) => {
            if (on) selected.add(p);
            else selected.delete(p);
            rebuild();
            fields.querySelectorAll("input[type=checkbox]")[draft.figures.indexOf(p)].focus();
          });
          row.firstChild.disabled = p === anchor;
          fields.append(row);
        }
        fields.append(
          select(
            "Anchor",
            [...selected].map((p) => [p.id, p.name]),
            anchor.id,
            (id) => {
              anchor = draft.figures.find((f) => f.id === id);
              rebuild();
              fields.querySelector("select").focus();
            },
          ),
        );
        cast().forEach((p, i) => {
          const label = input("Role " + (i + 1), labels.get(p) ?? "Role " + (i + 1));
          label.oninput = () => labels.set(p, label.value);
          fields.append(
            line(
              el("span", p.name),
              label,
              select("Support", options(supports.slice(0, -1)), support.get(p) ?? "Feet", (v) =>
                support.set(p, v),
              ),
            ),
          );
        });
        summary.textContent =
          cast()
            .flatMap((p) =>
              [
                ...Object.keys(p.pins),
                ...Object.keys(p.plants),
                ...Object.entries(p.contacts)
                  .filter(([, c]) => !cast().some((f) => f.id === c.id))
                  .map(([k]) => k),
              ].map((k) => p.name + " · " + k),
            )
            .join(", ") || "No external holds.";
      }
    }
    form.append(
      line(name, tags),
      select("Save", options(["Figures", "Selected parts"]), "Figures", (v) => {
        partial = v === "Selected parts";
        anchor = person;
        selected.add(anchor);
        rebuild();
      }),
      el(
        "p",
        "World pins, plants and external contacts are excluded. Partial poses save only the selected joints.",
      ),
      fields,
    );
    panel.replaceChildren(
      el("strong", "Selection or excluded holds"),
      summary,
      button(
        "Save to My poses",
        guard(async () => {
          const t = make(),
            match = duplicate(saved, t);
          const replace = match && confirm("Replace " + match.name + "? Cancel keeps both.");
          await write(merge(saved, [t], [replace ? "replace" : "copy"]));
          message("Saved to My poses. Cancelling the scene keeps this pose.");
        }),
      ),
      button(
        "Export JSON",
        guard(() => download([make()])),
      ),
      el("p", notice),
    );
    main.append(form, panel);
    rebuild();
    name.focus();
  }
  title.textContent = mode;
  if (shortcut) {
    main.append(panel);
    main.classList.add("lfgg-single");
    // The draft already owns these contacts. Copying them into the proposed
    // pose would recreate a self-contact after the artist releases it.
    review(saveTemplate([{ ...shortcut, contacts: {} }], { name: mode }), mode === "Fit to floor");
    return;
  }
  if (mode === "Save pose") saveForm();
  else {
    const mine = button("My poses", () => {
      personal = true;
      browse();
      message(notice);
    });
    mine.disabled = true;
    const built = button("Built-in", () => {
      personal = false;
      browse();
      message("");
    });
    built.dataset.source = "built";
    mine.dataset.source = "mine";
    header.append(built, mine);
    browse();
    collection()
      .then((list) => {
        saved = list;
        available = true;
        mine.disabled = false;
      })
      .catch((e) => message("My poses unavailable · " + e.message));
    return;
  }
  collection()
    .then((list) => {
      saved = list;
      available = true;
    })
    .catch((e) => message("Storage unavailable. Export JSON to keep this pose. " + e.message));
}
