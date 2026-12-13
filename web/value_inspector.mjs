import { UI, initializeRoot } from "./node_ui.mjs";

export const VALUE_INSPECTOR_ID = "LFGG_ValueInspector";
export const VALUE_INSPECTOR_NAME = "LFGG Value Inspector";

const INITIAL_REPORT = "Run to inspect a value";
const installed = Symbol("lfggValueInspector");

export function installValueInspector(
  node,
  { document = globalThis.document, events, copyText = text => navigator.clipboard.writeText(text) } = {},
) {
  if (node.comfyClass !== VALUE_INSPECTOR_ID || node[installed] || !document) {
    return node[installed];
  }

  const root = document.createElement("div");
  const heading = document.createElement("div");
  const report = document.createElement("pre");
  const status = document.createElement("span");
  heading.dataset.role = "heading";
  heading.textContent = "Value report";
  Object.assign(heading.style, {
    display: "flex",
    alignItems: "center",
    minWidth: "0",
    fontSize: "14px",
    fontWeight: "600",
    lineHeight: "1.2",
  });
  Object.assign(root.style, {
    display: "grid",
    gridTemplateRows: "auto minmax(0, 1fr) auto",
    gap: `${UI.gap}px`,
    width: "100%",
    height: "100%",
    minWidth: "0",
    minHeight: "0",
    padding: `${UI.inset}px`,
    boxSizing: "border-box",
    overflow: "hidden",
  });
  report.dataset.role = "report";
  report.dataset.stale = "false";
  report.tabIndex = 0;
  report.setAttribute("role", "region");
  report.setAttribute("aria-label", "Value inspector report");
  report.textContent = INITIAL_REPORT;
  Object.assign(report.style, {
    width: "100%",
    minWidth: "0",
    minHeight: "0",
    margin: "0",
    overflow: "auto",
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    fontSize: `${UI.secondarySize}px`,
    lineHeight: "1.4",
    userSelect: "text",
    boxSizing: "border-box",
  });
  status.dataset.role = "status";
  status.dataset.state = "waiting";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.textContent = "Waiting for execution.";
  Object.assign(status.style, {
    minWidth: "0",
    overflowWrap: "anywhere",
  });
  const copy = document.createElement("button");
  copy.type = "button";
  copy.textContent = "Copy report";
  copy.dataset.role = "copy-report";
  copy.style.marginLeft = "auto";
  copy.disabled = true;
  heading.style.flexWrap = "wrap";
  heading.style.gap = UI.tightGap + "px";
  heading.append(copy);
  root.append(heading, report, status);
  initializeRoot(node, root, document, heading);

  let lastReport, observed, messageText;
  // Only compare graph inputs and scalar widget values. Layout, previews
  // and other session state do not indicate that the report changed.
  const snapshot = () => {
    const values = [];
    const visited = new Set();
    const pending = [node];
    while (pending.length && visited.size < 128) {
      const current = pending.pop();
      if (visited.has(current)) continue;
      visited.add(current);
      if (current !== node) {
        for (const w of current.widgets ?? []) {
          if (w.serialize === false || w.options?.serialize === false) continue;
          const value = w.value;
          if (["string", "number", "boolean"].includes(typeof value)) values.push(w.name, value);
        }
      }
      for (const input of current.inputs ?? []) {
        const id = input.link;
        if (id == null) continue;
        const link = node.graph?.links?.[id] ?? node.graph?.links?.get?.(id);
        values.push(input.name, id, link?.origin_id, link?.origin_slot);
        const source = node.graph?.getNodeById?.(link?.origin_id);
        if (source) pending.push(source);
      }
    }
    return values;
  };
  const unchanged = () => {
    const current = snapshot();
    return observed?.length === current.length && current.every((v, i) => Object.is(v, observed[i]));
  };
  copy.onclick = async () => {
    if (!lastReport) return;
    const text = report.textContent;
    let feedback;
    try {
      await copyText(text);
      feedback = "Copied.";
    } catch {
      feedback = "Clipboard unavailable. Select the report to copy manually.";
      report.focus?.();
    }
    if (text === lastReport) status.textContent = messageText + " " + feedback;
  };
  const render = (state, message) => {
    report.dataset.stale = String(state === "stale");
    report.textContent = lastReport ?? INITIAL_REPORT;
    status.dataset.state = state;
    copy.disabled = !lastReport;
    messageText = message;
    status.textContent = message;
  };

  const originalExecutionStart = node.onExecutionStart;
  node.onExecutionStart = function (...args) {
    const result = originalExecutionStart?.apply(this, args);
    render(
      lastReport === undefined ? "waiting" : "stale",
      lastReport === undefined
        ? "Waiting for execution."
        : "Waiting for execution · showing previous report.",
    );
    return result;
  };

  const originalExecuted = node.onExecuted;
  node.onExecuted = function (message) {
    const result = originalExecuted?.apply(this, arguments);
    const next = message?.report?.[0];
    if (typeof next === "string") {
      observed = snapshot();
      lastReport = next;
      render("current", "Current report.");
    } else {
      render(
        lastReport === undefined ? "waiting" : "stale",
        lastReport === undefined
          ? "No report received."
          : "No current report received · showing previous report.",
      );
    }
    return result;
  };

  const originalExecutionError = node.onExecutionError;
  node.onExecutionError = function (...args) {
    const result = originalExecutionError?.apply(this, args);
    render(
      lastReport === undefined ? "waiting" : "stale",
      lastReport === undefined
        ? "Execution failed before a report was available."
        : "Execution failed · showing previous report.",
    );
    return result;
  };

  const changed = () => {
    if (lastReport !== undefined && status.dataset.state === "current" && !unchanged())
      render("stale", "Input changed · showing previous report.");
  };
  const cached = event => {
    if (lastReport !== undefined && event.detail?.nodes?.some(id => String(id) === String(node.id)) && unchanged())
      render("current", "Current report (cached).");
  };
  const connections = node.onConnectionsChange;
  node.onConnectionsChange = function (...args) {
    const result = connections?.apply(this, args);
    changed();
    return result;
  };
  events?.addEventListener("graphChanged", changed);
  events?.addEventListener("execution_cached", cached);
  const removed = node.onRemoved;
  node.onRemoved = function (...args) {
    events?.removeEventListener("graphChanged", changed);
    events?.removeEventListener("execution_cached", cached);
    return removed?.apply(this, args);
  };

  const widget = node.addDOMWidget(
    "lfgg_value_inspector",
    "lfgg_value_inspector",
    root,
    { serialize: false, getMinHeight: () => 164 },
  );
  widget.serialize = false;
  widget.options.serialize = false;
  const originalSerialize = node.onSerialize;
  node.onSerialize = function (serialized) {
    const result = originalSerialize?.apply(this, arguments);
    const index = node.widgets?.indexOf(widget) ?? -1;
    if (
      index >= 0
      && Array.isArray(serialized.widgets_values)
      && serialized.widgets_values.length === node.widgets.length
    ) {
      serialized.widgets_values.splice(index, 1);
    }
    return result;
  };
  node[installed] = widget;
  return widget;
}
