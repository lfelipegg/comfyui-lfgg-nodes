import assert from "node:assert/strict";
import test from "node:test";

import {
  alignedSize,
  fitRatio,
  installRatioPreview,
  previewState,
} from "../../web/ratio_preview.mjs";

function fakeNode() {
  let callbackCalls = 0;
  const callbackValues = [];
  let connectionCalls = 0;
  const widgets = [
    {
      name: "aspect_ratio",
      value: "16:9",
      callback(value) {
        callbackCalls += 1;
        callbackValues.push(value);
      },
    },
    { name: "long_side", value: 1024 },
    { name: "divisible_by", value: 8 },
    { name: "custom_ratio_width", value: 3 },
    { name: "custom_ratio_height", value: 4 },
  ];
  return {
    comfyClass: "LFGG_DimensionsByAspectRatio",
    widgets,
    inputs: [],
    size: [320, 100],
    addCustomWidget(widget) {
      const concrete = {
        ...widget,
        options: { ...widget.options },
        normalized: true,
      };
      this.widgets.push(concrete);
      return concrete;
    },
    computeSize() {
      return [
        this.size[0],
        30 +
          this.widgets.reduce(
            (height, widget) =>
              height +
              (widget.hidden ? 0 : (widget.computeSize?.(this.size[0])[1] ?? 20)),
            0,
          ),
      ];
    },
    setSize(size) {
      this.size = size;
    },
    setDirtyCanvas() {},
    onConnectionsChange() {
      connectionCalls += 1;
    },
    callbackCalls: () => callbackCalls,
    callbackValues,
    connectionCalls: () => connectionCalls,
  };
}

test("composition preview preserves generation controls through sizing restore", () => {
  const node = fakeNode();
  node.comfyClass = "LFGG_CompositionImageByAspectRatio";
  const generation = [
    { name: "family", value: "Random" },
    { name: "palette", value: "Monochrome" },
    { name: "complexity", value: 0.8 },
    { name: "seed", value: 123 },
    { name: "batch_size", value: 4 },
  ];
  node.widgets.push(...generation);
  const preview = installRatioPreview(node);
  assert.equal(node.widgets.find((w) => w.name === "custom_ratio_width").hidden, true);
  node.widgets.find((w) => w.name === "aspect_ratio").value = "Custom";
  installRatioPreview(node);
  assert.equal(node.widgets.find((w) => w.name === "custom_ratio_width").hidden, false);
  assert.equal(preview.getState().label, "3:4");
  assert.deepEqual(generation.map((w) => w.value), ["Random", "Monochrome", 0.8, 123, 4]);
  assert.equal(installRatioPreview(node), preview);
  const serialized = {
    widgets_values: node.widgets.map((widget) => widget.serialize === false ? null : widget.value),
  };
  node.onSerialize(serialized);
  assert.deepEqual(serialized.widgets_values,
    ["Custom", 1024, 8, 3, 4, "Random", "Monochrome", 0.8, 123, 4]);
  const restored = fakeNode();
  restored.comfyClass = node.comfyClass;
  restored.widgets.push(...generation.map((widget) => ({ ...widget, value: undefined })));
  restored.widgets.forEach((widget, index) => {
    widget.value = serialized.widgets_values[index];
  });
  const restoredPreview = installRatioPreview(restored);
  assert.equal(restoredPreview.getState().label, "3:4");
  assert.equal(restored.widgets.find((widget) => widget.name === "custom_ratio_width").hidden, false);
  assert.deepEqual(restored.widgets.filter((widget) => widget.serialize !== false)
    .map((widget) => widget.value), serialized.widgets_values);
});

test("megapixel ratio node reveals custom controls without changing its budget", () => {
  const node = fakeNode();
  node.comfyClass = "LFGG_DimensionsByRatioAndMegapixels";
  node.widgets[1] = { name: "megapixels", value: 1.5 };
  const preview = installRatioPreview(node);
  const byName = (name) => node.widgets.find((widget) => widget.name === name);
  assert.equal(byName("custom_ratio_width").hidden, true);
  node.widgets[0].value = "Custom";
  node.widgets[0].callback("Custom");
  assert.equal(byName("custom_ratio_width").hidden, false);
  assert.equal(byName("custom_ratio_height").hidden, false);
  assert.equal(byName("megapixels").value, 1.5);
  const ctx = recordingContext();
  preview.draw(ctx, node, 320, 0, 96);
  assert.ok(ctx.calls.some((call) => call[0] === "fillText" && call[1] === "3:4"));
});

function recordingContext() {
  const calls = [];
  return {
    calls,
    save() {},
    restore() {},
    beginPath() {},
    roundRect(...args) {
      calls.push(["roundRect", ...args]);
    },
    fill() {
      calls.push(["fill"]);
    },
    stroke() {
      calls.push(["stroke"]);
    },
    clip() {
      calls.push(["clip"]);
    },
    moveTo(...args) {
      calls.push(["moveTo", ...args]);
    },
    lineTo(...args) {
      calls.push(["lineTo", ...args]);
    },
    fillText(...args) {
      calls.push(["fillText", ...args]);
    },
    fillRect(...args) {
      calls.push(["fillRect", ...args]);
    },
    measureText(text) {
      return { width: text.length * 7 };
    },
  };
}

test("simplifies a custom ratio and identifies its orientation", () => {
  assert.deepEqual(previewState("Custom", 1920, 1080), {
    kind: "ratio",
    width: 16,
    height: 9,
    label: "16:9",
    orientation: "Landscape",
  });
});

test("uses the selected preset ratio", () => {
  assert.deepEqual(previewState("9:16", 1, 1), {
    kind: "ratio",
    width: 9,
    height: 16,
    label: "9:16",
    orientation: "Portrait",
  });
});

test("identifies a square ratio", () => {
  assert.equal(previewState("1:1", 3, 4).orientation, "Square");
});

test("reports an invalid custom ratio without throwing", () => {
  assert.deepEqual(previewState("Custom", 0, 4), {
    kind: "invalid",
    label: "Invalid ratio",
  });
});

test("reports a dynamic ratio instead of stale geometry", () => {
  assert.deepEqual(previewState("16:9", 1, 1, true), {
    kind: "dynamic",
    label: "Dynamic ratio",
  });
});

test("contains ratios within the available preview bounds", () => {
  assert.deepEqual(fitRatio(16, 9, { x: 10, y: 20, width: 160, height: 120 }), {
    x: 10,
    y: 35,
    width: 160,
    height: 90,
  });
  assert.deepEqual(fitRatio(9, 16, { x: 10, y: 20, width: 160, height: 120 }), {
    x: 56.25,
    y: 20,
    width: 67.5,
    height: 120,
  });
});

test("installs a derived preview and conditionally hides custom controls", () => {
  const node = fakeNode();
  const preview = installRatioPreview(node);
  let redraws = 0;
  preview.triggerDraw = () => { redraws += 1; };
  const ratio = node.widgets.find((widget) => widget.name === "aspect_ratio");
  const customWidth = node.widgets.find(
    (widget) => widget.name === "custom_ratio_width",
  );
  const customHeight = node.widgets.find(
    (widget) => widget.name === "custom_ratio_height",
  );

  assert.equal(node.widgets[1], preview);
  assert.equal(preview.serialize, false);
  assert.equal(preview.options.serialize, false);
  assert.ok(preview.computeSize()[1] >= 80);
  assert.ok(preview.computeSize()[1] <= 128);
  assert.equal(preview.normalized, true);
  assert.equal(customHeight.hidden, true);
  assert.equal(customWidth.options.hidden, true);
  assert.equal(customHeight.options.hidden, true);
  assert.equal(customWidth.value, 3);
  assert.equal(customHeight.value, 4);
  assert.equal(node.size[0], 320);

  ratio.value = "Custom";
  ratio.callback("Custom");
  assert.equal(node.callbackCalls(), 1);
  assert.equal(customWidth.hidden, false);
  assert.equal(customHeight.hidden, false);
  assert.equal(customWidth.options.hidden, false);
  assert.equal(customHeight.options.hidden, false);
  assert.equal(redraws, 1);
  assert.equal(node.size[0], 320);

  ratio.value = "16:9";
  ratio.callback("16:9");
  assert.equal(customWidth.hidden, true);
  assert.equal(customHeight.hidden, true);
  assert.equal(customWidth.options.hidden, true);
  assert.equal(customHeight.options.hidden, true);

  node.inputs = [{ name: "aspect_ratio", link: 7 }];
  node.onConnectionsChange();
  assert.equal(node.connectionCalls(), 1);
  assert.equal(customWidth.hidden, false);
  assert.equal(customHeight.hidden, false);
  assert.equal(customWidth.options.hidden, false);
  assert.equal(customHeight.options.hidden, false);
  assert.ok(redraws > 1);
  assert.deepEqual(preview.getState(), {
    kind: "dynamic",
    label: "Dynamic ratio",
  });

  ratio.value = "Custom";
  node.inputs = [{ name: "custom_ratio_width", link: 8 }];
  node.onConnectionsChange();
  assert.deepEqual(preview.getState(), {
    kind: "dynamic",
    label: "Dynamic ratio",
  });
});

test("draws a compact reference grid, ratio state and one identity marker", () => {
  const node = fakeNode();
  const preview = installRatioPreview(node);
  const detailed = recordingContext();
  const lowQuality = recordingContext();

  preview.draw(detailed, node, 320, 10, 20, false);
  preview.draw(lowQuality, node, 320, 10, 20, true);

  assert.ok(
    detailed.calls.some(
      ([name, text]) => name === "fillText" && text === "16:9",
    ),
  );
  assert.ok(detailed.calls.some(([name]) => name === "lineTo"));
  assert.equal(
    detailed.calls.filter(
      ([name, _x, _y, width, height]) =>
        name === "fillRect" && width === 3 && height === 12,
    ).length,
    1,
  );
  assert.equal(
    lowQuality.calls.some(([name]) => name === "fillText"),
    false,
  );
});

test("shows invalid ratio state without inventing geometry", () => {
  const node = fakeNode();
  node.widgets.find((widget) => widget.name === "aspect_ratio").value = "Custom";
  node.widgets.find(
    (widget) => widget.name === "custom_ratio_width",
  ).value = 0;
  const preview = installRatioPreview(node);
  const context = recordingContext();

  preview.draw(context, node, 320, 10, 20, false);

  assert.ok(
    context.calls.some(
      ([name, text]) => name === "fillText" && text === "Invalid ratio",
    ),
  );
});

test("shows dynamic ratio state without stale geometry", () => {
  const node = fakeNode();
  node.inputs = [{ name: "aspect_ratio", link: 7 }];
  const preview = installRatioPreview(node);
  const context = recordingContext();

  preview.draw(context, node, 320, 10, 20, false);

  assert.ok(
    context.calls.some(
      ([name, text]) => name === "fillText" && text === "Dynamic ratio",
    ),
  );
});

test("shows descriptive selector labels while retaining raw values", () => {
  const node = fakeNode();
  installRatioPreview(node);
  const ratio = node.widgets.find((widget) => widget.name === "aspect_ratio");
  const expected = {
    "1:1": "1:1 — Square",
    "4:5": "4:5 — Social portrait",
    "5:4": "5:4 — Landscape print",
    "3:4": "3:4 — Portrait",
    "4:3": "4:3 — Standard landscape",
    "2:3": "2:3 — Poster",
    "3:2": "3:2 — Photography",
    "5:7": "5:7 — Portrait print",
    "7:5": "7:5 — Landscape print",
    "9:16": "9:16 — Vertical video",
    "16:9": "16:9 — Widescreen",
    "9:21": "9:21 — Phone wallpaper",
    "21:9": "21:9 — Ultrawide",
    Custom: "Custom — Custom ratio",
  };

  assert.deepEqual(
    Object.fromEntries(
      Object.keys(expected).map((value) => [
        value,
        ratio.options.getOptionLabel(value),
      ]),
    ),
    expected,
  );
  assert.equal(ratio.options.getOptionLabel("3:1"), "3:1");
  assert.equal(ratio.value, "16:9");

  ratio.value = "9:16";
  ratio.callback(ratio.value);
  assert.deepEqual(node.callbackValues, ["9:16"]);
  assert.equal(ratio.value, "9:16");
});

test("gives extreme ratios extra room and places their labels outside the shape", () => {
  const node = fakeNode();
  const ratio = node.widgets.find((widget) => widget.name === "aspect_ratio");
  const customWidth = node.widgets.find(
    (widget) => widget.name === "custom_ratio_width",
  );
  const customHeight = node.widgets.find(
    (widget) => widget.name === "custom_ratio_height",
  );
  ratio.value = "Custom";
  customWidth.value = 100;
  customHeight.value = 1;
  const preview = installRatioPreview(node);
  const context = recordingContext();

  assert.equal(preview.computeSize()[1], 128);
  preview.draw(context, node, 320, 10, 20, false);

  const shape = context.calls.filter(([name]) => name === "roundRect")[1];
  const ratioLabel = context.calls.find(
    ([name, text]) => name === "fillText" && text === "100:1",
  );
  assert.ok(ratioLabel[2] - context.measureText("100:1").width / 2 > shape[1] + shape[3]);
});

test("keeps the existing five workflow widget values in their original order", () => {
  const node = fakeNode();
  node.onSerialize = (serialized) => {
    serialized.widgets_values[serialized.widgets_values.length - 1] = 99;
  };
  node.onConfigure = () => {
    node.widgets.find((widget) => widget.name === "aspect_ratio").value =
      "21:9";
  };
  installRatioPreview(node);
  const serialized = {
    widgets_values: ["16:9", null, 1024, 8, 3, 4],
  };

  node.onSerialize(serialized);
  assert.deepEqual(serialized.widgets_values, ["16:9", 1024, 8, 3, 99]);

  const alreadyCompact = {
    widgets_values: ["16:9", 1024, 8, 3, 4],
  };
  node.onSerialize(alreadyCompact);
  assert.deepEqual(alreadyCompact.widgets_values, ["16:9", 1024, 8, 3, 99]);

  node.onConfigure({ widgets_values: ["9:16", 768, 64, 5, 7] });
  assert.equal(
    node.widgets.find((widget) => widget.name === "aspect_ratio").value,
    "21:9",
  );
});

test("does not shrink saved node height while a workflow is configuring", () => {
  const node = fakeNode();
  let configuring = true;
  node.size = [320, 400];
  installRatioPreview(node, { isConfiguring: () => configuring });

  node.inputs = [{ name: "aspect_ratio", link: 7 }];
  node.onConnectionsChange();
  assert.deepEqual(node.size, [320, 400]);

  configuring = false;
  node.inputs = [];
  node.onConnectionsChange();
  assert.equal(node.size[1], 400);
  assert.equal(node.size[0], 320);
});

test("preserves manual height while automatically fitting untouched nodes", () => {
  const node = fakeNode();
  installRatioPreview(node);
  const ratio = node.widgets.find(({ name }) => name === "aspect_ratio");
  const compactHeight = node.size[1];
  ratio.value = "Custom";
  ratio.callback();
  assert.ok(node.size[1] > compactHeight);
  ratio.value = "16:9";
  ratio.callback();
  assert.equal(node.size[1], compactHeight);
  node.size[1] = 800;
  ratio.value = "Custom";
  ratio.callback();
  node.inputs = [{ name: "aspect_ratio", link: 7 }];
  node.onConnectionsChange();
  assert.deepEqual(node.size, [320, 800]);
});

test("reuses one preview and ignores incomplete or unrelated nodes", () => {
  const node = fakeNode();
  const preview = installRatioPreview(node);

  assert.equal(installRatioPreview(node), preview);
  assert.equal(
    node.widgets.filter((widget) => widget.name === "lfgg_ratio_preview")
      .length,
    1,
  );
  assert.equal(
    installRatioPreview({ comfyClass: "OtherNode", widgets: [] }),
    undefined,
  );
  assert.equal(
    installRatioPreview({
      comfyClass: "LFGG_DimensionsByAspectRatio",
      widgets: [],
    }),
    undefined,
  );
});

test("aligned captions match sizing rules, batch guard and last linked result", () => {
  const node = fakeNode();
  node.comfyClass = "LFGG_CompositionImageByAspectRatio";
  node.widgets.push({ name: "batch_size", value: 2 });
  const preview = installRatioPreview(node);
  assert.deepEqual(preview.caption(), ["Aligned 1024 × 576", "1,179,648 / 16,777,216 pixels"]);
  const get = name => node.widgets.find(w => w.name === name);
  get("aspect_ratio").value = "1:1";
  get("long_side").value = 4096;
  assert.match(preview.caption()[1], /Over/);
  get("divisible_by").value = 5000;
  assert.match(preview.caption()[0], /No aligned/);
  node.inputs = [{ name: "long_side", link: 0 }];
  assert.match(preview.caption()[0], /Run/);
  node.onExecuted({ lfgg_size: [[640, 640, 2]] });
  assert.match(preview.caption()[0], /Last.*640 × 640/);
  assert.match(preview.caption()[1], /819,200/);
  const mp = fakeNode();
  mp.comfyClass = "LFGG_DimensionsByRatioAndMegapixels";
  mp.widgets[1] = { name: "megapixels", value: 1 };
  assert.equal(installRatioPreview(mp).caption()[0], "Aligned 1360 × 768");
});

test("image sizing waits for a real result without adding prompt inputs", () => {
  const node = fakeNode();
  node.comfyClass = "LFGG_ImageDimensionsByLongSide";
  node.widgets = node.widgets.slice(1, 3);
  const preview = installRatioPreview(node);
  assert.match(preview.caption()[0], /Run/);
  node.onExecuted({ lfgg_size: [[880, 464]] });
  assert.match(preview.caption()[0], /Last.*880 × 464/);
  assert.equal(preview.serialize, false);
});

test("local size caches the backend's fidelity, area and hard ceiling examples", () => {
  const node = fakeNode();
  for (const [ratio, cap, align, expected] of [
    ["16:9", 1025, 64, [1024, 576]],
    ["4:5", 128, 32, [96, 128]],
    ["Custom", 1024, 8, [936, 504]],
    ["1:1", 32, 64, undefined],
  ]) {
    [ratio, cap, align, 13, 7].forEach((v, i) => { node.widgets[i].value = v; });
    const size = alignedSize(node);
    assert.deepEqual(size, expected);
    assert.equal(alignedSize(node), size);
  }
  node.widgets[1] = { name: "megapixels", value: 0.001 };
  assert.equal(alignedSize(node), undefined);
});
