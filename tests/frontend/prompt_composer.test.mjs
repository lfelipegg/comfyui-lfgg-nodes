import assert from "node:assert/strict";
import test from "node:test";

import { installPromptComposer } from "../../web/prompt_composer.mjs";

class Element {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.dataset = {};
    this.listeners = {};
    this.style = {};
    this.value = "";
    this.disabled = false;
    this.selectionStart = 0;
    this.selectionEnd = 0;
  }

  append(...children) {
    this.children.push(...children);
  }

  replaceChildren(...children) {
    this.children = children;
  }

  addEventListener(name, callback) {
    (this.listeners[name] ??= []).push(callback);
  }

  dispatch(name) {
    for (const callback of this.listeners[name] ?? []) callback({ target: this });
  }

  setAttribute(name, value) {
    this[name] = String(value);
  }

  setSelectionRange(start, end) {
    this.selectionStart = start;
    this.selectionEnd = end;
  }

  focus() {
    this.focused = true;
  }
}

const documentStub = {
  createElement: (tagName) => new Element(tagName),
};

function descendants(element) {
  return [element, ...element.children.flatMap(descendants)];
}

function graphNode(value = "front END") {
  const inputEl = new Element("textarea");
  inputEl.value = value;
  inputEl.selectionStart = 6;
  inputEl.selectionEnd = 9;
  const prompt = {
    name: "prompt_template",
    value,
    inputEl,
    callback(next) {
      this.callbackValue = next;
    },
  };
  const seed = { name: "seed", value: 0 };
  const widgets = [prompt, seed];
  return {
    comfyClass: "LFGG_PromptComposer",
    widgets,
    size: [300, 200],
    addDOMWidget(name, type, element, options) {
      const added = { name, type, element, options, serialize: options.serialize };
      widgets.push(added);
      return added;
    },
    setSize(size) {
      this.size = size;
    },
    setDirtyCanvas() {
      this.dirty = true;
    },
  };
}

function byRole(widget, role) {
  return descendants(widget.element).find(({ dataset }) => dataset.role === role);
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

test("installs idempotent nonserialized selectors with disabled catalog entries", async () => {
  const node = graphNode();
  const catalog = {
    ok: true,
    wildcards: [
      { name: "animals/pets", disabled: false },
      { name: "empty", disabled: true },
    ],
    styles: [
      { name: "--- Styles ---", disabled: true },
      { name: "Cinematic", disabled: false },
    ],
  };
  const widget = installPromptComposer(node, {
    document: documentStub,
    fetchLibraries: async () => catalog,
  });
  await widget.lfggReady;

  assert.equal(installPromptComposer(node, {
    document: documentStub,
    fetchLibraries: async () => catalog,
  }), widget);
  assert.equal(widget.serialize, false);
  assert.equal(widget.options.serialize, false);
  assert.equal(node.widgets.length, 3);
  assert.deepEqual(node.widgets.map(({ name }) => name), [
    "prompt_template",
    "lfgg_prompt_composer",
    "seed",
  ]);
  const wildcardOptions = byRole(widget, "wildcards").children;
  assert.deepEqual(
    wildcardOptions.map(({ value, disabled }) => ({ value, disabled })),
    [
      { value: "", disabled: true },
      { value: "animals/pets", disabled: false },
      { value: "empty", disabled: true },
    ],
  );
  assert.equal(byRole(widget, "styles").children[1].disabled, true);

  const serialized = { widgets_values: ["front END", null, 0] };
  node.onSerialize(serialized);
  assert.deepEqual(serialized.widgets_values, ["front END", 0]);
});

test("restoring before DOM layout does not inflate the saved node height", async () => {
  const node = graphNode();
  const widget = installPromptComposer(node, {
    document: documentStub,
    fetchLibraries: async () => ({
      ok: true,
      wildcards: [{ name: "a/very/long/nested/wildcard/name", disabled: false }],
      styles: [{ name: "A very long style name", disabled: false }],
    }),
  });
  await widget.lfggReady;

  const saved = { size: [420, 400], widgets_values: ["front END", 0] };
  for (let reload = 0; reload < 3; reload += 1) {
    node.setSize([...saved.size]);
    // ComfyUI mounts the DOM before assigning its container width. The
    // padding-only panel wraps every label into a tall temporary column.
    widget.element.parentElement = { clientWidth: 0 };
    widget.element.scrollHeight = 582;
    const [, height] = widget.computeSize(420);
    node.setSize([420, Math.max(node.size[1], height + 160)]);
    assert.deepEqual(node.size, saved.size);

    widget.element.parentElement.clientWidth = 400;
    widget.element.scrollHeight = 116;
    assert.equal(widget.options.getMinHeight(), 136);
    assert.deepEqual(node.size, saved.size);
    const serialized = { widgets_values: ["front END", null, 0] };
    node.onSerialize(serialized);
    assert.deepEqual(serialized.widgets_values, saved.widgets_values);
  }

  // Once a real narrow width exists, wrapped content must still fit.
  widget.element.parentElement.clientWidth = 200;
  widget.element.scrollHeight = 224;
  assert.deepEqual(widget.computeSize(220), [0, 244]);
  assert.deepEqual(node.size, saved.size);
});

test("settled and resized panels fit their controls without shrinking manual sizing", async (t) => {
  const originalObserver = globalThis.ResizeObserver;
  t.after(() => {
    if (originalObserver === undefined) delete globalThis.ResizeObserver;
    else globalThis.ResizeObserver = originalObserver;
  });
  let resized;
  let observing = false;
  globalThis.ResizeObserver = class {
    constructor(callback) { resized = callback; }
    observe() { observing = true; }
    disconnect() { observing = false; }
  };
  const node = graphNode();
  const widget = installPromptComposer(node, {
    document: documentStub,
    fetchLibraries: async () => ({ ok: true, wildcards: [], styles: [] }),
  });
  await widget.lfggReady;
  node.computeSize = () => [node.size[0], widget.computeSize()[1] + 160];
  node.setSize([260, 400]);
  widget.element.parentElement = { clientWidth: 0 };
  widget.element.scrollHeight = 582;
  resized();
  assert.deepEqual(node.size, [260, 400]);

  widget.element.parentElement.clientWidth = 240;
  widget.element.scrollHeight = 224;
  resized();
  assert.deepEqual(node.size, [260, 404]);
  assert.equal(node.dirty, true);
  node.setSize([600, 650]);
  widget.element.parentElement.clientWidth = 580;
  widget.element.scrollHeight = 116;
  resized();
  assert.deepEqual(node.size, [600, 650]);

  node.dirty = false;
  resized();
  assert.equal(node.dirty, false);
  node.onRemoved();
  assert.equal(observing, false);
});

test("selects a wildcard and keeps the native style menu", async () => {
  const node = graphNode();
  const widget = installPromptComposer(node, {
    document: documentStub,
    fetchLibraries: async () => ({
      ok: true,
      wildcards: [
        { name: "animals/pets", disabled: false },
        { name: "places/mountains", disabled: false },
      ],
      styles: [
        { name: "--- Camera ---", disabled: true },
        { name: "Cinematic", disabled: false },
        { name: "Photographic", disabled: false },
      ],
    }),
  });
  await widget.lfggReady;

  const menus = [];
  const previousLiteGraph = globalThis.LiteGraph;
  globalThis.LiteGraph = {
    ContextMenu: class {
      constructor(items, options) {
        menus.push({ items, options });
      }
    },
  };

  try {
    byRole(widget, "wildcards").dispatch("pointerdown");
    const checkbox = descendants(byRole(widget, "wildcard-picker"))
      .find((element) => element.type === "checkbox");
    checkbox.checked = true;
    checkbox.dispatch("change");
    byRole(widget, "insert-wildcards").dispatch("click");
    assert.equal(node.widgets[0].value, "front __animals/pets__, ");

    byRole(widget, "styles").dispatch("pointerdown");
    assert.equal(menus[0].items[0].disabled, true);
    menus[0].options.callback(menus[0].items[0]);
    assert.equal(node.widgets[0].value, "front __animals/pets__, ");
    menus[0].options.callback(menus[0].items[1]);
    assert.equal(
      node.widgets[0].value,
      "front __animals/pets__, [[style:Cinematic]], ",
    );
  } finally {
    globalThis.LiteGraph = previousLiteGraph;
  }
});

test("groups checked wildcards across searches and discards cancelled selections", async () => {
  const node = graphNode();
  const widget = installPromptComposer(node, {
    document: documentStub,
    fetchLibraries: async () => ({
      ok: true,
      wildcards: [
        { name: "outfits/dancer", disabled: false },
        { name: "outfits/royal", disabled: false },
        { name: "empty", disabled: true },
      ],
      styles: [],
    }),
  });
  await widget.lfggReady;
  const select = byRole(widget, "wildcards");
  select.dispatch("pointerdown");
  const panel = byRole(widget, "wildcard-picker");
  const controls = descendants(panel);
  const boxes = controls.filter((element) => element.type === "checkbox");
  const commit = byRole(widget, "insert-wildcards");
  assert.equal(commit.disabled, true);
  boxes[0].checked = true;
  boxes[0].dispatch("change");
  const search = controls.find((element) => element.type === "search");
  search.value = "royal";
  search.dispatch("input");
  boxes[1].checked = true;
  boxes[1].dispatch("change");
  boxes[2].checked = true;
  boxes[2].dispatch("change");
  assert.equal(node.widgets[0].value, "front END");
  commit.dispatch("click");
  assert.equal(node.widgets[0].value, "front {__outfits/dancer__|__outfits/royal__}, ");
  assert.equal(node.widgets[0].callbackValue, node.widgets[0].value);
  assert.equal(node.widgets[0].inputEl.selectionStart, node.widgets[0].value.length);
  select.dispatch("pointerdown");
  const fresh = descendants(panel).filter((element) => element.type === "checkbox");
  fresh[0].checked = true;
  fresh[0].dispatch("change");
  fresh[0].checked = false;
  fresh[0].dispatch("change");
  assert.equal(commit.disabled, true);
  fresh[1].checked = true;
  fresh[1].dispatch("change");
  descendants(panel).find((element) => element.textContent === "Cancel").dispatch("click");
  select.dispatch("pointerdown");
  assert.equal(commit.disabled, true);
  assert.equal(node.widgets[0].value, "front {__outfits/dancer__|__outfits/royal__}, ");
});

test("inserts wildcard and style tokens at the caret and replaces selected text", async () => {
  const node = graphNode();
  const widget = installPromptComposer(node, {
    document: documentStub,
    fetchLibraries: async () => ({
      ok: true,
      wildcards: [{ name: "animals/pets", disabled: false }],
      styles: [{ name: "Cinematic", disabled: false }],
    }),
  });
  await widget.lfggReady;

  const wildcard = byRole(widget, "wildcards");
  wildcard.value = "animals/pets";
  wildcard.dispatch("change");
  assert.equal(node.widgets[0].value, "front __animals/pets__, ");
  assert.equal(wildcard.value, "");

  const style = byRole(widget, "styles");
  style.value = "Cinematic";
  style.dispatch("change");
  assert.equal(
    node.widgets[0].value,
    "front __animals/pets__, [[style:Cinematic]], ",
  );
  assert.equal(node.widgets[0].callbackValue, node.widgets[0].value);
  assert.equal(node.widgets[0].inputEl.focused, true);
  assert.equal(node.dirty, true);
});

test("refresh disables duplicate requests and retains the last valid catalog on error", async () => {
  const node = graphNode();
  const next = deferred();
  let calls = 0;
  const widget = installPromptComposer(node, {
    document: documentStub,
    fetchLibraries: async () => {
      calls += 1;
      if (calls === 1) {
        return {
          ok: true,
          wildcards: [{ name: "first", disabled: false }],
          styles: [{ name: "Style", disabled: false }],
        };
      }
      return next.promise;
    },
  });
  await widget.lfggReady;
  const refresh = byRole(widget, "refresh");
  const wildcard = byRole(widget, "wildcards");

  refresh.dispatch("click");
  refresh.dispatch("click");
  assert.equal(refresh.disabled, true);
  assert.equal(calls, 2);
  next.reject(new Error("Invalid configuration"));
  await widget.lfggReady;

  assert.equal(refresh.disabled, false);
  assert.equal(wildcard.children[1].textContent, "first");
  assert.equal(byRole(widget, "status").textContent, "Invalid configuration");
});

test("invalid partial refresh preserves both last-valid selector lists", async () => {
  const node = graphNode();
  let calls = 0;
  const widget = installPromptComposer(node, {
    document: documentStub,
    fetchLibraries: async () => {
      calls += 1;
      return calls === 1
        ? {
          ok: true,
          wildcards: [{ name: "first-wildcard", disabled: false }],
          styles: [{ name: "first-style", disabled: false }],
        }
        : {
          ok: true,
          wildcards: [{ name: "new-wildcard", disabled: false }],
          styles: [{ name: "", disabled: false }],
        };
    },
  });
  await widget.lfggReady;
  byRole(widget, "refresh").dispatch("click");
  await widget.lfggReady;

  assert.equal(byRole(widget, "wildcards").children[1].textContent, "first-wildcard");
  assert.equal(byRole(widget, "styles").children[1].textContent, "first-style");
  assert.equal(
    byRole(widget, "status").textContent,
    "The prompt library response is invalid",
  );
});

test("initial refresh failure shows disabled explanatory entries", async () => {
  const node = graphNode();
  const widget = installPromptComposer(node, {
    document: documentStub,
    fetchLibraries: async () => {
      throw new Error("Missing configuration");
    },
  });
  await widget.lfggReady;

  const wildcard = byRole(widget, "wildcards");
  assert.equal(wildcard.children[0].textContent, "Wildcards unavailable");
  assert.equal(wildcard.children[0].disabled, true);
  assert.equal(byRole(widget, "status").textContent, "Missing configuration");
});

test("empty and disabled-only libraries cannot insert and recover after refresh", async () => {
  const node = graphNode();
  const pending = deferred();
  let calls = 0;
  const widget = installPromptComposer(node, {
    document: documentStub,
    fetchLibraries: async () => ++calls === 1 ? pending.promise : ({
      ok: true,
      wildcards: [{ name: "animals/pets", disabled: false }],
      styles: [{ name: "Cinematic", disabled: false }],
    }),
  });
  const wildcard = byRole(widget, "wildcards");
  const style = byRole(widget, "styles");
  assert.equal(wildcard.disabled, true);
  assert.equal(style.disabled, true);
  pending.resolve({
    ok: true,
    wildcards: [],
    styles: [{ name: "Section heading", disabled: true }],
  });
  await widget.lfggReady;
  assert.equal(wildcard.disabled, true);
  assert.equal(style.disabled, true);
  assert.equal(node.widgets[0].value, "front END");
  byRole(widget, "refresh").dispatch("click");
  await widget.lfggReady;
  assert.equal(wildcard.disabled, false);
  assert.equal(style.disabled, false);
  wildcard.value = "animals/pets";
  wildcard.dispatch("change");
  assert.equal(node.widgets[0].value, "front __animals/pets__, ");
});

test("shares catalog loads across nodes and refreshes the shared snapshot", async () => {
  let calls = 0;
  const next = deferred();
  const catalog = (name) => ({
    ok: true,
    wildcards: [{ name, disabled: false }],
    styles: [],
  });
  const fetchLibraries = async () => {
    calls += 1;
    return calls === 1 ? catalog("original") : next.promise;
  };
  const install = () => installPromptComposer(graphNode(), {
    document: documentStub, fetchLibraries,
  });
  const first = install();
  await first.lfggReady;
  const second = install();
  assert.equal(calls, 1);
  await second.lfggReady;
  assert.equal(byRole(second, "wildcards").children[1].value, "original");
  byRole(first, "refresh").dispatch("click");
  byRole(second, "refresh").dispatch("click");
  assert.equal(calls, 2);
  const duringRefresh = install();
  next.resolve(catalog("updated"));
  await Promise.all([first.lfggReady, second.lfggReady, duringRefresh.lfggReady]);
  const afterRefresh = install();
  await afterRefresh.lfggReady;
  assert.equal(calls, 2);
  for (const widget of [first, second, duringRefresh, afterRefresh]) {
    assert.equal(byRole(widget, "wildcards").children[1].value, "updated");
  }
});

test("a failed shared refresh retains the valid catalog for later nodes", async () => {
  let calls = 0;
  const fetchLibraries = async () => {
    calls += 1;
    return calls === 1
      ? { ok: true, wildcards: [{ name: "saved", disabled: false }], styles: [] }
      : { ok: true, wildcards: [], styles: [{ name: "", disabled: false }] };
  };
  const install = () => installPromptComposer(graphNode(), {
    document: documentStub, fetchLibraries,
  });
  const first = install();
  await first.lfggReady;
  byRole(first, "refresh").dispatch("click");
  await first.lfggReady;
  const second = install();
  await second.lfggReady;
  assert.equal(calls, 2);
  assert.equal(byRole(first, "wildcards").children[1].value, "saved");
  assert.equal(byRole(second, "wildcards").children[1].value, "saved");
});

test("a template link cancels open pickers and rejects stale style callbacks", async () => {
  const node = graphNode();
  node.inputs = [{ name: "prompt_template", link: null }];
  const widget = installPromptComposer(node, {
    document: documentStub,
    fetchLibraries: async () => ({
      ok: true, wildcards: [{ name: "a", disabled: false }], styles: [{ name: "b", disabled: false }],
    }),
  });
  await widget.lfggReady;
  const old = globalThis.LiteGraph;
  let late, closed = false;
  globalThis.LiteGraph = { ContextMenu: class {
    constructor(items, options) { late = () => options.callback(items[0]); }
    close() { closed = true; }
  } };
  try {
    const wild = byRole(widget, "wildcards");
    const style = byRole(widget, "styles");
    wild.dispatch("pointerdown");
    style.dispatch("pointerdown");
    node.inputs[0].link = 0;
    node.onConnectionsChange?.();
    assert.ok(wild.disabled && style.disabled && closed);
    assert.equal(byRole(widget, "wildcard-picker").style.display, "none");
    wild.value = "a";
    wild.dispatch("change");
    node.inputs[0].link = null;
    node.onConnectionsChange();
    late();
    assert.equal(node.widgets[0].value, "front END");
    style.value = "b";
    style.dispatch("change");
    assert.equal(node.widgets[0].value, "front [[style:b]], ");
  } finally { globalThis.LiteGraph = old; }
});
