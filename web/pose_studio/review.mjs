import { orbit } from "./camera.mjs";
import { decodeStill, estimate, validateSet, solveGroup } from "./capture.mjs";
import { parseCapture } from "./reconstruction.mjs";
import { mergeFigures, observed, midpoint, distance } from "./fit.mjs";
import { skeleton, add } from "./rig.mjs";
import { draw, dispose } from "./preview.mjs";
import { button, element, line, select } from "./controls.mjs";

function picker(name, accept, multiple = true) {
  const row = element("label", name),
    input = element("input");
  Object.assign(input, { type: "file", multiple, accept });
  row.append(input);
  return row;
}
function checkbox(name, checked = false) {
  const label = element("label", name),
    control = element("input");
  Object.assign(control, { type: "checkbox", checked });
  label.prepend(control);
  return label;
}

export function review(parent, draft, model, metadata, accept) {
  const dialog = element("dialog"),
    header = element("header"),
    workspace = element("div"),
    footer = element("footer");
  dialog.className = "lfgg-studio lfgg-review lfgg-node-ui";
  dialog.setAttribute("aria-label", "Import review");
  workspace.className = "lfgg-workspace";
  const setup = element("aside"),
    stage = element("div"),
    panel = element("section");
  stage.className = "lfgg-stage";
  const photo = element("canvas"),
    render = element("canvas");
  const status = element("div");
  status.setAttribute("role", "status");
  const toolkit = picker("Local toolkit", ".onnx,.mjs,.wasm"),
    photos = picker("Local photos", "image/jpeg,image/png");
  const calibration = picker("Calibration", ".json", false),
    sync = checkbox("Same instant or unchanged pose");
  const label = element("input");
  label.placeholder = "Optional set label";
  label.setAttribute("aria-label", "Relink label");
  label.maxLength = 40;
  label.value = metadata.label;
  const start = button("Analyze locally", analyze),
    commit = button("Use selected", finish);
  commit.disabled = true;
  setup.append(
    element("strong", "Offline toolkit"),
    element(
      "p",
      "Select three ONNX Runtime Web files and four ONNX models. See node help for versions.",
    ),
    toolkit,
    element("strong", "Capture"),
    photos,
    element("p", "One photo for an estimate. For multiple views, include capture.json."),
    calibration,
    sync,
    label,
    start,
  );
  stage.append(photo, render);
  workspace.append(setup, stage, panel);
  header.append(
    element("strong", "Import review"),
    element(
      "span",
      "Files stay in this browser. The workflow stores poses, measurement status and the optional label.",
    ),
  );
  footer.append(
    status,
    button("Back", () => dialog.close()),
    commit,
  );
  dialog.append(header, workspace, footer);
  parent.append(dialog);
  dialog.showModal();
  let run,
    frame,
    files,
    views,
    results,
    matches,
    group,
    camera,
    choices,
    viewIndex = 0,
    side = false,
    revision = 0;
  const confirm = checkbox(
    "Accept partial or corrected results and replace selected poses, including manual edits",
  );
  function invalidate() {
    generation++;
    drag = null;
    run?.abort();
    frame?.close();
    frame = null;
    group = null;
    commit.disabled = true;
    start.disabled = false;
    panel.replaceChildren();
    photo.width = render.width = 1;
    status.textContent = "";
    revision++;
  }
  for (const field of [toolkit, photos, calibration, sync]) field.onchange = invalidate;
  dialog.onclose = () => {
    invalidate();
    dispose(render);
    dialog.remove();
  };
  async function analyze() {
    invalidate();
    run = new AbortController();
    const { signal } = run;
    start.disabled = true;
    try {
      files = [...photos.lastChild.files];
      const assets = [...toolkit.lastChild.files],
        manifest = calibration.lastChild.files[0];
      if (assets.length !== 7)
        throw Error("Select the seven toolkit files listed in Pose Studio help.");
      validateSet(files);
      views = null;
      if (files.length > 1 || manifest) {
        if (!manifest || manifest.size > 262144 || !sync.firstChild.checked)
          throw Error("Select capture.json up to 256 KiB and confirm synchronization.");
        const text = await manifest.text();
        signal.throwIfAborted();
        views = parseCapture(
          text,
          files.map((f) => f.name),
        );
        files = views.map((v) => files.find((f) => f.name === v.image));
      }
      if (views) {
        for (const [index, file] of files.entries()) {
          const image = await decodeStill(file);
          const valid =
            image.width === views[index].width && image.height === views[index].height;
          image.close();
          signal.throwIfAborted();
          if (!valid) throw Error("Calibration dimensions differ from oriented pixels.");
        }
      }
      status.textContent = "Checking toolkit and detecting people locally…";
      const response = await estimate(files, assets, signal, views);
      if (signal.aborted) return;
      results = response.results;
      if (!results.some((v) => v.people.length))
        throw Error("No people detected. Try a clearer view.");
      matches = null;
      choices = null;
      viewIndex = 0;
      await showSource(0);
      signal.throwIfAborted();
      await fit();
    } catch (error) {
      if (!signal.aborted) status.textContent = error.message;
    } finally {
      if (!signal.aborted) start.disabled = false;
    }
  }
  async function showSource(index) {
    const ticket = ++revision;
    frame?.close();
    frame = null;
    const image = await decodeStill(files[index]);
    if (ticket !== revision) {
      image.close();
      return;
    }
    frame = image;
    viewIndex = index;
    const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
    photo.width = Math.round(image.width * scale);
    photo.height = Math.round(image.height * scale);
    overlay();
  }
  function overlay() {
    if (!frame) return;
    const ctx = photo.getContext("2d"),
      scale = photo.width / frame.width;
    ctx.drawImage(frame, 0, 0, photo.width, photo.height);
    ctx.lineWidth = 3;
    ctx.font = "bold 24px system-ui";
    results[viewIndex].people.forEach((p, i) => {
      const points = Object.values(observed(p)).filter((v) => v.confidence >= 0.5);
      ctx.fillStyle = ["#79ffff", "#ffe37a", "#ef9cff"][i % 3];
      ctx.strokeStyle = "#111";
      for (const v of points) {
        ctx.beginPath();
        ctx.arc(v.x * scale, v.y * scale, 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fill();
      }
      const marker = points[0] ?? p.points[0];
      ctx.strokeText(String(i + 1), marker.x * scale, marker.y * scale - 12);
      ctx.fillText(String(i + 1), marker.x * scale, marker.y * scale - 12);
    });
  }
  let drag = null;
  const pointer = (e) => [
    (e.offsetX * frame.width) / photo.clientWidth,
    (e.offsetY * frame.height) / photo.clientHeight,
  ];
  photo.onpointerdown = (e) => {
    if (!frame || !group || commit.disabled) return;
    const [x, y] = pointer(e);
    const near = (p) => Math.hypot(p.x - x, p.y - y);
    const point = results[viewIndex].people
      .flatMap((p) => Object.values(observed(p)))
      .filter((p) => p.confidence >= 0.5)
      .sort((a, b) => near(a) - near(b))[0];
    if (point && (near(point) * photo.clientWidth) / frame.width < 16) {
      photo.setPointerCapture(e.pointerId);
      drag = point;
      commit.disabled = true;
    }
  };
  photo.onpointermove = (e) => {
    if (!drag || !frame) return;
    [drag.x, drag.y] = pointer(e);
    drag.confidence = 1;
    drag.edited = true;
    overlay();
  };
  photo.onlostpointercapture = () => {
    if (drag) {
      drag = null;
      retry();
    }
  };
  let solver;
  function retry() {
    commit.disabled = true;
    fit().catch((e) => (status.textContent = e.message));
  }
  let generation = 0;
  async function fit() {
    const ticket = ++generation;
    solver?.abort();
    solver = new AbortController();
    const request = solver;
    const abort = () => request.abort();
    const { signal } = run;
    signal.addEventListener("abort", abort, { once: true });
    let result;
    try {
      result = await solveGroup({ views, results, matches, model }, request.signal);
    } catch (error) {
      if (!request.signal.aborted) throw error;
      return;
    } finally {
      signal.removeEventListener("abort", abort);
    }
    if (ticket !== generation || !dialog.open) return;
    ({ matches, group, camera } = result);
    choices ??= group.map(({ figure }) => (figure ? "add" : "skip"));
    confirm.firstChild.checked = false;
    populate();
  }
  function compare() {
    const figures = group.flatMap(({ figure }, i) =>
      figure && choices[i] !== "skip" ? [figure] : [],
    );
    if (!figures.length || !frame) {
      render.width = 1;
      return;
    }
    const center = figures
      .map((f) => add(f.position, [0, f.height / 2, 0]))
      .reduce(add)
      .map((v) => v / figures.length);
    const radius = Math.max(...figures.map((f) => distance(f.position, center) + 0.5));
    const front = {
      position: add(center, [0, 0, radius * 3]),
      rotation: [0, 0, 0, 1],
      fov: 45,
    };
    const view = structuredClone(camera ?? front);
    if (side) orbit(view, center, 90);
    render.width = 900;
    render.height = camera
      ? Math.min(1800, Math.max(1, Math.round((900 * frame.height) / frame.width)))
      : 600;
    draw(render, { figures, backdrop: "gray" }, view, model);
  }
  function populate() {
    const calibrated = Boolean(views);
    panel.replaceChildren(
      element("strong", calibrated ? "Calibrated · accuracy pending" : "Estimated"),
      element(
        "p",
        "Drag visible joints to correct observations. Hands, face and gaze are estimates. Unclear details start neutral.",
      ),
      line(
        button("Front", () => {
          side = false;
          compare();
        }),
        button("Side", () => {
          side = true;
          compare();
        }),
      ),
    );
    if (calibrated)
      panel.append(
        select(
          "Source",
          views.map((v, i) => [String(i), v.id]),
          String(viewIndex),
          (v) => showSource(+v).catch((e) => (status.textContent = e.message)),
        ),
      );
    if (calibrated)
      panel.append(
        button("Estimate this view only", () => {
          if (!frame || !results[viewIndex].people.length) {
            status.textContent = "Select a view with detections.";
            return;
          }
          results = [results[viewIndex]];
          files = [files[viewIndex]];
          views = matches = choices = null;
          viewIndex = 0;
          retry();
        }),
      );
    const centers = [];
    group.forEach(({ figure, status: quality }, i) => {
      const selected = select(
        "Action " + (i + 1),
        [
          ["skip", "Skip"],
          ["add", "Add"],
          ...draft.figures.map((f) => ["replace:" + f.id, "Replace / Refit " + f.name]),
        ],
        choices[i],
        (v) => {
          choices[i] = v;
          confirm.firstChild.checked = false;
          populate();
        },
      );
      panel.append(element("strong", "Person " + (i + 1)), selected);
      if (choices[i].startsWith("replace:") && figure) {
        const target = draft.figures.find((f) => f.id === choices[i].slice(8));
        const changes = Object.keys(figure).filter(
          (key) =>
            !["id", "name"].includes(key) &&
            JSON.stringify(figure[key]) !== JSON.stringify(target[key]),
        );
        panel.append(
          element(
            "p",
            target.name +
              " will lose current values for " +
              changes.join(", ") +
              ". Choose Skip to keep them.",
          ),
        );
      }
      const samples = calibrated
        ? matches[i].flatMap((id, k) => (id == null ? [] : [results[k].people[id]]))
        : [results[0].people[i]];
      const missing = ["left", "right", "face"].filter(
        (key) => !samples.some((p) => p?.features?.[key]),
      );
      if (missing.length)
        panel.append(
          element(
            "p",
            "Neutral · " +
              missing.map((k) => (k === "face" ? "expression" : k + " fingers")).join(", "),
          ),
        );
      if (!figure)
        panel.append(
          element(
            "p",
            "Insufficient hip support. Correct matches or import one photo as Estimated.",
          ),
        );
      if (calibrated) {
        for (const [k, view] of views.entries())
          panel.append(
            select(
              view.id,
              [
                ["", "Unmatched"],
                ...results[k].people.map((_, n) => [String(n), "Detection " + (n + 1)]),
              ],
              String(matches[i][k] ?? ""),
              (value) => {
                const next = value === "" ? null : Number(value);
                if (next !== null)
                  for (const row of matches) if (row[k] === next) row[k] = null;
                matches[i][k] = next;
                if (next !== null)
                  for (const p of Object.values(observed(results[k].people[next])))
                    p.edited = true;
                retry();
              },
            ),
          );
        if (figure) {
          const details = element("details");
          const partial = Object.values(quality).some((q) => q.state !== "Measured");
          details.append(element("summary", partial ? "Partial" : "Measured · experimental"));
          for (const [joint, q] of Object.entries(quality))
            details.append(
              element(
                "p",
                joint +
                  " · " +
                  q.state +
                  " · " +
                  q.views.map((k) => views[k].id).join(", ") +
                  (q.residual == null ? "" : " · " + q.residual.toFixed(1) + " px"),
              ),
            );
          panel.append(details);
          if ([quality.leftHip, quality.rightHip].every((q) => q.state === "Measured")) {
            const bones = skeleton(figure, model),
              center = midpoint(bones.leftHip.point, bones.rightHip.point);
            for (const other of centers)
              panel.append(
                element(
                  "p",
                  "Pelvis to person " +
                    other.n +
                    " · " +
                    distance(center, other.center).toFixed(3) +
                    " m",
                ),
              );
            centers.push({ n: i + 1, center });
          }
        }
      }
    });
    panel.append(confirm);
    status.textContent = results.some((r) => r.saturated)
      ? "Proposal limit reached. Some people may be missing."
      : "Review all people before returning to the draft.";
    compare();
    commit.disabled = false;
  }
  function finish() {
    try {
      const selected = group.flatMap(({ figure, status }, i) =>
        choices[i] === "skip"
          ? []
          : [{ figure, status, target: choices[i] === "add" ? null : choices[i].slice(8) }],
      );
      if ((views || selected.some((p) => p.target)) && !confirm.firstChild.checked)
        throw Error("Confirm the affected poses before continuing.");
      const name = label.value.trim();
      if (name && !/^[\p{L}\p{N} _-]{1,40}$/u.test(name))
        throw Error("Use a short label without a path.");
      const figures = mergeFigures(draft.figures, selected);
      accept(figures, selected, name, camera);
      dialog.close();
    } catch (e) {
      status.textContent = e.message;
    }
  }
}
