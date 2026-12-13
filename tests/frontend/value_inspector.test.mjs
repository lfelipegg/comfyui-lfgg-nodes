import assert from "node:assert/strict";
import test from "node:test";

import {
  VALUE_INSPECTOR_ID,
  installValueInspector,
} from "../../web/value_inspector.mjs";

class Element {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.dataset = {};
    this.style = {};
    this.textContent = "";
  }

  append(...children) {
    this.children.push(...children);
  }

  setAttribute(name, value) {
    this[name] = String(value);
  }
}

function descendants(element) {
  return [element, ...element.children.flatMap(descendants)];
}

function byRole(widget, role) {
  return descendants(widget.element).find(({ dataset }) => dataset.role === role);
}

const documentStub = {
  createElement: (tagName) => new Element(tagName),
};

function graphNode() {
  const widgets = [{ name: "existing", value: 1 }];
  return {
    comfyClass: VALUE_INSPECTOR_ID,
    widgets,
    size: [200, 100],
    onExecutionStart() {
      this.started = (this.started ?? 0) + 1;
    },
    onExecuted() {
      this.executed = (this.executed ?? 0) + 1;
    },
    onExecutionError() {
      this.failed = (this.failed ?? 0) + 1;
    },
    onSerialize() {
      this.serialized = (this.serialized ?? 0) + 1;
    },
    addDOMWidget(name, type, element, options) {
      const widget = { name, type, element, options };
      widgets.push(widget);
      return widget;
    },
    setSize(size) {
      this.size = size;
    },
  };
}

test("installs one compact, selectable, nonserialized report surface", () => {
  const node = graphNode();
  const widget = installValueInspector(node, { document: documentStub });
  const report = byRole(widget, "report");
  const status = byRole(widget, "status");

  assert.equal(
    installValueInspector(node, { document: documentStub }),
    widget,
  );
  assert.equal(node.widgets.length, 2);
  assert.equal(widget.serialize, false);
  assert.equal(widget.options.serialize, false);
  assert.ok(widget.options.getMinHeight() < 180);
  assert.equal(report.style.overflow, "auto");
  assert.match(report.style.fontFamily, /monospace/);
  assert.equal(report.style.userSelect, "text");
  assert.equal(report.tabIndex, 0);
  assert.equal(report.role, "region");
  assert.equal(report["aria-label"], "Value inspector report");
  assert.equal(report["aria-live"], undefined);
  assert.equal(report.textContent, "Run to inspect a value");
  assert.equal(status.role, "status");
  assert.equal(status["aria-live"], "polite");
  assert.equal(status.dataset.state, "waiting");
  assert.deepEqual(node.size, [200, 100]);
  assert.equal(
    descendants(widget.element).filter(({ className }) =>
      className === "lfgg-identity").length,
    1,
  );

  const serialized = { widgets_values: [1, "must not persist"] };
  node.onSerialize(serialized);
  assert.deepEqual(serialized.widgets_values, [1]);
  assert.equal(node.serialized, 1);
});

test("retains report text while separate status tracks waiting, current and stale", () => {
  const node = graphNode();
  const widget = installValueInspector(node, { document: documentStub });
  const report = byRole(widget, "report");
  const status = byRole(widget, "status");

  node.onExecutionStart();
  assert.equal(report.textContent, "Run to inspect a value");
  assert.equal(status.dataset.state, "waiting");
  assert.equal(node.started, 1);

  node.onExecuted({ report: ["value: <script>alert(1)</script>"] });
  assert.equal(report.textContent, "value: <script>alert(1)</script>");
  assert.equal(report.dataset.stale, "false");
  assert.equal(status.dataset.state, "current");
  assert.equal(node.executed, 1);

  node.onExecutionStart();
  assert.equal(report.textContent, "value: <script>alert(1)</script>");
  assert.equal(report.dataset.stale, "true");
  assert.equal(status.dataset.state, "stale");

  node.onExecuted({});
  assert.equal(report.textContent, "value: <script>alert(1)</script>");
  assert.equal(status.dataset.state, "stale");

  node.onExecutionError(new Error("failed"));
  assert.equal(report.textContent, "value: <script>alert(1)</script>");
  assert.equal(status.dataset.state, "stale");
  assert.equal(node.failed, 1);

  node.onExecuted({ report: ["value: 7"] });
  assert.equal(report.textContent, "value: 7");
  assert.equal(report.dataset.stale, "false");
  assert.equal(status.dataset.state, "current");
});

test("ignores other backend node classes", () => {
  const node = graphNode();
  node.comfyClass = "Other_Node";

  assert.equal(
    installValueInspector(node, { document: documentStub }),
    undefined,
  );
  assert.equal(node.widgets.length, 1);
});

test("copy uses the displayed report and stale state follows changed inputs, not position", async () => {
  const node = graphNode();
  const source = { widgets: [{ name: "value", value: 7 }], pos: [1, 2] };
  node.id = 8;
  node.inputs = [{ name: "value", link: 1 }];
  node.graph = { links: { 1: { origin_id: 3, origin_slot: 0 } }, getNodeById: () => source };
  const events = new EventTarget();
  const copied = [];
  const widget = installValueInspector(node, {
    document: documentStub, events, copyText: async text => copied.push(text),
  });
  const copy = byRole(widget, "copy-report");
  assert.ok(copy.disabled);
  node.onExecuted({ report: ["api_key: <redacted>"] });
  await copy.onclick();
  assert.deepEqual(copied, ["api_key: <redacted>"]);
  const status = byRole(widget, "status");
  source.pos[0] = 10;
  events.dispatchEvent(new Event("graphChanged"));
  assert.equal(status.dataset.state, "current");
  source.widgets[0].value = 8;
  events.dispatchEvent(new Event("graphChanged"));
  assert.equal(status.dataset.state, "stale");
  node.onExecuted({ report: ["new"] });
  node.onExecutionStart();
  events.dispatchEvent(new CustomEvent("execution_cached", { detail: { nodes: ["8"] } }));
  assert.equal(status.dataset.state, "current");
  node.inputs[0].link = null;
  node.onConnectionsChange(1, 0, false);
  assert.equal(status.dataset.state, "stale");
  node.onExecuted({ report: [""] });
  assert.ok(copy.disabled);
  node.onRemoved();
});

test("clipboard denial leaves manual selection and report status available", async () => {
  const node = graphNode();
  const widget = installValueInspector(node, {
    document: documentStub, copyText: async () => { throw Error(); },
  });
  node.onExecuted({ report: ["hello"] });
  await byRole(widget, "copy-report").onclick();
  assert.match(byRole(widget, "status").textContent, /select/i);
  assert.equal(byRole(widget, "report").textContent, "hello");
});
