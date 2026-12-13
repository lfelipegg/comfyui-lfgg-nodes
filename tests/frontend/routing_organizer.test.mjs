import assert from "node:assert/strict";
import test from "node:test";

import {
  MAX_CHANNELS,
  ROUTING_ORGANIZER_ID,
  extendRoutingOrganizer,
  installRoutingOrganizer,
  mergeWidgetConfigs,
  normalizeChannelLabel,
} from "../../web/routing_organizer.mjs";

class FakeGraph {
  constructor() {
    this.links = {};
    this.nodes = new Map();
    this.nextNodeId = 1;
    this.nextLinkId = 1;
  }

  add(node) {
    node.id = this.nextNodeId++;
    node.graph = this;
    this.nodes.set(node.id, node);
    return node;
  }

  getNodeById(id) {
    return this.nodes.get(id);
  }

  beforeChange() {
    this.changes = (this.changes ?? 0) + 1;
  }

  afterChange() {
    this.changes = (this.changes ?? 0) + 1;
  }
}

class FakeNode {
  constructor(title = "Fake") {
    this.title = title;
    this.type = "Fake";
    this.id = -1;
    this.pos = [0, 0];
    this.size = [140, 60];
    this.inputs = [];
    this.outputs = [];
    this.properties = {};
    this.flags = {};
  }

  addInput(name, type, extra = {}) {
    const input = { name, type, link: null, ...extra };
    this.inputs.push(input);
    return input;
  }

  addOutput(name, type, extra = {}) {
    const output = { name, type, links: [], ...extra };
    this.outputs.push(output);
    return output;
  }

  setSize(size) {
    this.size = size;
  }

  setDirtyCanvas() {
    this.dirty = (this.dirty ?? 0) + 1;
  }

  connect(outputIndex, target, inputIndex, parentId) {
    const output = this.outputs[outputIndex];
    const input = target?.inputs?.[inputIndex];
    if (!this.graph || this.graph !== target?.graph || !output || !input) return null;
    if (!liteGraph.isValidConnection(output.type, input.type)) return null;
    if (target.onConnectInput?.(inputIndex, output.type, output, this, outputIndex) === false) {
      return null;
    }
    if (this.onConnectOutput?.(outputIndex, input.type, input, target, inputIndex) === false) {
      return null;
    }
    if (input.link != null) target.disconnectInput(inputIndex);
    const link = {
      id: this.graph.nextLinkId++,
      origin_id: this.id,
      origin_slot: outputIndex,
      target_id: target.id,
      target_slot: inputIndex,
      type: output.type === "*" ? input.type : output.type,
      parentId,
    };
    this.graph.links[link.id] = link;
    output.links.push(link.id);
    input.link = link.id;
    this.onConnectionsChange?.(liteGraph.OUTPUT, outputIndex, true, link, output);
    target.onConnectionsChange?.(liteGraph.INPUT, inputIndex, true, link, input);
    return link;
  }

  disconnectInput(index) {
    const input = this.inputs[index];
    const link = this.graph?.links?.[input?.link];
    if (!input || !link) return false;
    const origin = this.graph.getNodeById(link.origin_id);
    origin.outputs[link.origin_slot].links = origin.outputs[link.origin_slot].links.filter(
      (id) => id !== link.id,
    );
    input.link = null;
    delete this.graph.links[link.id];
    origin.onConnectionsChange?.(
      liteGraph.OUTPUT,
      link.origin_slot,
      false,
      link,
      origin.outputs[link.origin_slot],
    );
    this.onConnectionsChange?.(liteGraph.INPUT, index, false, link, input);
    return true;
  }

  disconnectOutput(index) {
    const output = this.outputs[index];
    for (const id of [...(output?.links ?? [])]) {
      const link = this.graph.links[id];
      if (!link) continue;
      this.graph.getNodeById(link.target_id).disconnectInput(link.target_slot);
    }
  }

  removeInput(index) {
    if (this.inputs[index]?.link != null) this.disconnectInput(index);
    this.inputs.splice(index, 1);
    for (const link of Object.values(this.graph?.links ?? {})) {
      if (link.target_id === this.id && link.target_slot > index) link.target_slot -= 1;
    }
  }

  removeOutput(index) {
    if (this.outputs[index]?.links?.length) this.disconnectOutput(index);
    this.outputs.splice(index, 1);
    for (const link of Object.values(this.graph?.links ?? {})) {
      if (link.origin_id === this.id && link.origin_slot > index) link.origin_slot -= 1;
    }
  }
}

const liteGraph = {
  ALWAYS: 0,
  INPUT: 1,
  OUTPUT: 2,
  NODE_SLOT_HEIGHT: 20,
  NODE_SUBTEXT_SIZE: 12,
  WIDGET_TEXT_COLOR: "#eee",
  LGraphNode: FakeNode,
  isValidConnection(left, right) {
    return !left || !right || left === "*" || right === "*" || left === right;
  },
};

function organizer(graph, app = {}) {
  const node = new FakeNode("LFGG Routing Organizer");
  node.type = ROUTING_ORGANIZER_ID;
  graph.add(node);
  return { node, controls: installRoutingOrganizer(node, { LiteGraph: liteGraph, app }) };
}

function recordingContext() {
  const calls = [];
  return {
    calls,
    save() {},
    restore() {},
    beginPath() {},
    moveTo(...args) {
      calls.push(["moveTo", ...args]);
    },
    lineTo(...args) {
      calls.push(["lineTo", ...args]);
    },
    stroke() {
      calls.push(["stroke"]);
    },
    fillRect(...args) {
      calls.push(["fillRect", ...args]);
    },
    fillText(...args) {
      calls.push(["fillText", ...args]);
    },
    measureText(text) {
      return { width: text.length * 7 };
    },
  };
}

test("extends the backend definition instead of registering a frontend-only node", () => {
  class BackendNode extends FakeNode {
    constructor() {
      super("LFGG Routing Organizer");
    }
  }

  assert.equal(
    extendRoutingOrganizer(
      BackendNode,
      { name: ROUTING_ORGANIZER_ID },
      { LiteGraph: liteGraph, app: {} },
    ),
    true,
  );
  const node = new BackendNode();
  node.type = ROUTING_ORGANIZER_ID;
  node.onNodeCreated();
  assert.equal(node.isVirtualNode, true);
  assert.equal(node.inputs[0].name, "channel_1");
  assert.equal(node.outputs[0].name, "channel_1");
  assert.equal(node.inputs[0].label, " ");
  assert.equal(node.outputs[0].label, " ");
});

function endpoint(graph, { input, output, type = "Fake" } = {}) {
  const node = graph.add(new FakeNode());
  node.type = type;
  if (input) node.addInput(input, input);
  if (output) node.addOutput(output, output);
  return node;
}

test("normalizes labels and bounds manually added channels", () => {
  assert.equal(normalizeChannelLabel("  final image  "), "final image");
  assert.equal(normalizeChannelLabel(" "), null);
  assert.equal(normalizeChannelLabel("x".repeat(80)).length, 64);

  const graph = new FakeGraph();
  const { node, controls } = organizer(graph);
  assert.equal(node.isVirtualNode, true);
  assert.equal(node.inputs.length, 1);
  assert.equal(controls.label(0), "channel 1");

  controls.rename(0, " model ");
  assert.equal(controls.label(0), "model");
  assert.equal(node.inputs.length, 2);
  controls.rename(0, "");
  assert.equal(controls.label(0), "channel 1");

  while (controls.add());
  assert.equal(node.inputs.length, MAX_CHANNELS);
  assert.equal(controls.add(), false);

  const serialized = {};
  node.mode = 4;
  node.onConfigure({});
  node.onSerialize(serialized);
  assert.equal(node.mode, liteGraph.ALWAYS);
  assert.equal(serialized.properties.lfgg_routing_channels.length, 1);
});

test("keeps disconnected workflow slots compact and migrates the legacy title", () => {
  const graph = new FakeGraph();
  const node = graph.add(new FakeNode("LFGG Routing Organizer"));
  node.type = ROUTING_ORGANIZER_ID;
  installRoutingOrganizer(node, { LiteGraph: liteGraph, app: {} });
  node.title = ROUTING_ORGANIZER_ID;
  node.onConfigure({});

  for (const [index, input] of node.inputs.entries()) {
    node.onConnectionsChange(liteGraph.INPUT, index, true, null, input);
  }

  assert.equal(node.inputs.length, 1);
  assert.equal(node.outputs.length, 1);
  assert.equal(node.title, "LFGG Routing Organizer");
});

test("keeps linked inputs and strips widget markers during restore", () => {
  const graph = new FakeGraph();
  const { node, controls } = organizer(graph);
  controls.add();
  const saved = node.inputs.map((input, index) => ({
    ...input,
    name: "",
    link: index + 11,
    widget: { name: `channel_${index + 1}` },
  }));

  class BackendNode extends FakeNode {
    configure(data) {
      const byName = new Map(data.inputs.map((input) => [input.name, input]));
      const definedNames = new Set(this.inputs.map((input) => input.name));
      this.inputs = [
        ...this.inputs.map((input) => byName.get(input.name) ?? input),
        ...data.inputs.filter((input) => !definedNames.has(input.name)),
      ];
      this.onConfigure?.(data);
    }
  }

  extendRoutingOrganizer(
    BackendNode,
    { name: ROUTING_ORGANIZER_ID },
    { LiteGraph: liteGraph, app: {} },
  );
  const restored = new BackendNode("LFGG Routing Organizer");
  restored.type = ROUTING_ORGANIZER_ID;
  new FakeGraph().add(restored);
  restored.onNodeCreated();
  restored.configure({ inputs: saved });

  assert.deepEqual(restored.inputs.map((input) => input.link), [11, 12, null]);
  assert.equal(restored.inputs.some((input) => input.widget), false);
});

test("preserves a manual size while enforcing the channel minimum", () => {
  const graph = new FakeGraph();
  const { node, controls } = organizer(graph);
  node.setSize([480, 160]);

  node.onConfigure({});
  controls.rename(0, "long routing label");

  assert.deepEqual(node.size, [480, 160]);
});

test("propagates types, permits fan-out and rejects routing cycles", () => {
  const graph = new FakeGraph();
  const source = endpoint(graph, { output: "IMAGE" });
  const firstTarget = endpoint(graph, { input: "IMAGE" });
  const secondTarget = endpoint(graph, { input: "IMAGE" });
  const wrongTarget = endpoint(graph, { input: "MASK" });
  const first = organizer(graph).node;
  const second = organizer(graph).node;

  assert.ok(first.connect(0, firstTarget, 0));
  assert.equal(first.inputs[0].type, "IMAGE");
  assert.ok(source.connect(0, first, 0));
  assert.ok(first.connect(0, secondTarget, 0));
  assert.equal(first.connect(0, wrongTarget, 0), null);

  assert.ok(first.connect(0, second, 0));
  assert.equal(second.outputs[0].type, "IMAGE");
  assert.equal(second.connect(0, first, 0), null);
  assert.equal(first.inputs[0].link != null, true);
});

test("merges compatible widget constraints and rejects disjoint combos", () => {
  assert.deepEqual(
    mergeWidgetConfigs(
      ["COMBO", { options: ["a", "b", "c"] }],
      ["COMBO", { options: ["b", "c", "d"] }],
    ),
    ["COMBO", { options: ["b", "c"] }],
  );
  assert.equal(
    mergeWidgetConfigs(
      ["COMBO", { options: ["a"] }],
      ["COMBO", { options: ["b"] }],
    ),
    null,
  );
  assert.deepEqual(
    mergeWidgetConfigs(
      ["INT", { min: 0, max: 10, step: 2 }],
      ["INT", { min: 4, max: 20, step: 3 }],
    ),
    ["INT", { min: 4, max: 10, step: 6 }],
  );

  const configKey = Symbol("config");
  const graph = new FakeGraph();
  const { node } = organizer(graph);
  const first = endpoint(graph, { input: "COMBO" });
  const second = endpoint(graph, { input: "COMBO" });
  const third = endpoint(graph, { input: "COMBO" });
  first.inputs[0].widget = { [configKey]: () => ["COMBO", { options: ["a", "b"] }] };
  second.inputs[0].widget = { [configKey]: () => ["COMBO", { options: ["b", "c"] }] };
  third.inputs[0].widget = { [configKey]: () => ["COMBO", { options: ["z"] }] };

  assert.ok(node.connect(0, first, 0));
  assert.ok(node.connect(0, second, 0));
  assert.equal(node.inputs[0].widget, undefined);
  assert.deepEqual(node.outputs[0].widget[configKey](), ["COMBO", { options: ["b"] }]);
  assert.equal(node.connect(0, third, 0), null);
});

test("keeps STRING links compatible when only their placeholders differ", () => {
  const configKey = Symbol("config");
  const graph = new FakeGraph();
  const { node } = organizer(graph);
  const source = endpoint(graph, { output: "STRING" });
  const target = endpoint(graph, { input: "STRING" });
  source.outputs[0].widget = {
    [configKey]: () => ["STRING", { placeholder: "positive prompt" }],
  };
  target.inputs[0].widget = {
    [configKey]: () => ["STRING", { placeholder: "negative prompt" }],
  };

  assert.ok(source.connect(0, node, 0));
  assert.ok(node.connect(0, target, 0));
});

test("removes unconnected extra channels during normalization and disconnect", async () => {
  const graph = new FakeGraph();
  const source = endpoint(graph, { output: "IMAGE" });
  const secondSource = endpoint(graph, { output: "IMAGE" });
  const { node, controls } = organizer(graph);

  assert.ok(source.connect(0, node, 0));
  assert.equal(node.inputs.length, 2);
  assert.equal(node.outputs.length, 2);
  assert.equal(node.inputs[0].link != null, true);

  controls.rename(1, "reserved");
  controls.normalize();
  assert.equal(node.inputs.length, 3);
  controls.rename(1, "");
  controls.normalize();
  assert.equal(node.inputs.length, 2);

  controls.add();
  assert.ok(secondSource.connect(0, node, 1));
  node.disconnectInput(1);
  await Promise.resolve();

  assert.equal(node.inputs.length, 2);
});

test("keeps a manually added channel through autosave", () => {
  const graph = new FakeGraph();
  const { node, controls } = organizer(graph);
  const serialized = {};

  controls.add();
  node.onSerialize(serialized);
  controls.add();
  node.onSerialize(serialized);

  assert.equal(node.inputs.length, 3);
  assert.equal(serialized.properties.lfgg_routing_channels.length, 3);
});

test("removes restored channels whose saved link ids no longer exist", () => {
  const graph = new FakeGraph();
  const { node, controls } = organizer(graph);

  controls.add();
  node.inputs[1].link = 999;
  node.outputs[1].links = [1000];
  node.onConfigure({});
  assert.equal(node.inputs.length, 2);

  node.onAfterGraphConfigured();

  assert.equal(node.inputs.length, 1);
});

test("removing a channel splices fan-out and refuses destructive removal", () => {
  const warnings = [];
  const app = {
    extensionManager: {
      toast: { add(value) { warnings.push(value.detail); } },
    },
  };
  const graph = new FakeGraph();
  const source = endpoint(graph, { output: "IMAGE" });
  const firstTarget = endpoint(graph, { input: "IMAGE" });
  const secondTarget = endpoint(graph, { input: "IMAGE" });
  const { node, controls } = organizer(graph, app);
  controls.add();
  source.connect(0, node, 0);
  node.connect(0, firstTarget, 0);
  node.connect(0, secondTarget, 0);

  assert.equal(controls.remove(0), true);
  assert.equal(graph.links[firstTarget.inputs[0].link].origin_id, source.id);
  assert.equal(graph.links[secondTarget.inputs[0].link].origin_id, source.id);
  assert.equal(node.inputs.length, 1);

  const unsafeNode = graph.add(new FakeNode("Unsafe organizer"));
  unsafeNode.type = ROUTING_ORGANIZER_ID;
  const unsafeControls = installRoutingOrganizer(unsafeNode, { LiteGraph: liteGraph, app });
  unsafeControls.add();
  unsafeNode.connect(0, firstTarget, 0);
  assert.equal(unsafeControls.remove(0), false);
  assert.match(warnings.at(-1), /Connect an input/);
});

test("exposes compact channel actions while removing execution-only menus", () => {
  const graph = new FakeGraph();
  const { node, controls } = organizer(graph);
  const prompts = [];
  const canvas = {
    graph_mouse: [10, 10],
    prompt(title, value, apply) {
      prompts.push({ title, value });
      apply("positive");
    },
  };
  const options = [
    { content: "Convert to Subgraph" },
    { content: "Mode" },
    { content: "Clone" },
  ];

  node.getExtraMenuOptions(canvas, options);
  assert.deepEqual(
    options.filter(Boolean).map(({ content }) => content),
    ["Add channel", "Rename channel", "Remove channel", "Clone"],
  );
  node.onDblClick({ clientX: 0, clientY: 0 }, [10, 10], canvas);
  assert.deepEqual(prompts, [{ title: "Channel label", value: "channel 1" }]);
  assert.equal(controls.label(0), "positive");
  assert.equal(node.changeMode(4), false);
});

test("ellipsizes drawn labels without changing them and excludes the footer from channel actions", () => {
  const graph = new FakeGraph();
  const { node, controls } = organizer(graph);
  const fullLabel = "a routing label long enough to overlap both native sockets";
  controls.rename(0, fullLabel);
  const context = recordingContext();

  node.onDrawForeground(context);
  const renderedLabel = context.calls.find(([name]) => name === "fillText")[1];
  assert.ok(renderedLabel.endsWith("…"));
  assert.equal(controls.label(0), fullLabel);
  assert.equal(
    context.calls.filter(
      ([name, _x, _y, width, height]) =>
        name === "fillRect" && width === 3 && height === 12,
    ).length,
    1,
  );

  const prompts = [];
  const footerY = node.size[1] - 16;
  const canvas = {
    graph_mouse: [10, footerY],
    prompt() {
      prompts.push(true);
    },
  };
  const options = [];
  node.getExtraMenuOptions(canvas, options);
  assert.deepEqual(
    options.filter(Boolean).map(({ content }) => content),
    ["Add channel"],
  );
  node.onDblClick({}, [10, footerY], canvas);
  assert.deepEqual(prompts, []);
});

test("modern routing retains labels and rename actions without persisting its footer", () => {
  const graph = new FakeGraph();
  const node = graph.add(new FakeNode());
  node.type = ROUTING_ORGANIZER_ID;
  node.widgets = [];
  node.addCustomWidget = widget => {
    const concrete = { ...widget };
    node.widgets.push(concrete);
    return concrete;
  };
  let modern = true;
  const controls = installRoutingOrganizer(node, {
    LiteGraph: liteGraph,
    app: { ui: { settings: { getSettingValue: () => modern } } },
  });
  const label = "A complete channel label — 素材の詳細";
  controls.rename(0, label);
  assert.equal(node.inputs[0].label, label);
  const prompts = [];
  const canvas = { graph_mouse: [0, -1], prompt: (_title, value) => prompts.push(value) };
  const options = [];
  node.getExtraMenuOptions(canvas, options);
  options.find(item => item?.content === "Rename channel 1").callback();
  assert.deepEqual(prompts, [label]);
  controls.add();
  const serialized = { widgets_values: [undefined] };
  node.onSerialize(serialized);
  assert.deepEqual(serialized.widgets_values, []);
  assert.deepEqual(serialized.properties.lfgg_routing_channels, [
    { label, used: true },
    { label: null, used: true },
    { label: null, used: false },
  ]);
  modern = false;
  controls.normalize();
  assert.equal(controls.label(0), label);
  assert.equal(node.inputs[0].label, " ");
  modern = true;
  controls.resize();
  const restored = {};
  node.onSerialize(restored);
  assert.deepEqual(restored.properties.lfgg_routing_channels, serialized.properties.lfgg_routing_channels);
});

test("keyboard channel menu operates on paired sockets and returns focus", () => {
  const graph = new FakeGraph();
  const node = graph.add(new FakeNode());
  node.widgets = [];
  let focused;
  const document = { createElement: tag => ({
    tag, style: {}, dataset: {}, children: [], setAttribute() {},
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = items; },
    focus() { focused = this; },
    showModal() { this.open = true; },
    close() { this.open = false; this.onclose?.(); },
  }) };
  node.addDOMWidget = (name, type, element, options) => {
    const widget = { name, type, element, options };
    node.widgets.push(widget);
    return widget;
  };
  const controls = installRoutingOrganizer(node, { LiteGraph: liteGraph, document });
  const [button, dialog] = node.widgets[0].element.children;
  assert.equal(button.textContent, "Channel actions");
  button.onclick();
  const action = name => dialog.children.find(c => c.textContent === name);
  action("Add channel").onclick();
  assert.equal(node.inputs.length, 2);
  assert.equal(focused, button);
  controls.rename(0, "First");
  button.onclick();
  assert.ok(action("Rename channel"));
  action("Remove channel").onclick();
  assert.equal(node.inputs.length, 1);
  assert.equal(focused, button);
  const saved = { widgets_values: [null] };
  node.onSerialize(saved);
  assert.deepEqual(saved.widgets_values, []);
});
