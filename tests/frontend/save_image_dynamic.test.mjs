import test from "node:test";
import assert from "node:assert/strict";
import { destinationPreview, installDestination } from "../../web/save_image_dynamic.mjs";

test("relative PNG preview mirrors tokens, escaping, sanitization and counter rules", () => {
  assert.equal(destinationPreview("runs/{model}/{date}", "x.PNG.png", false),
    "runs/unknown_model/{date}/x_{counter}_.png");
  assert.equal(destinationPreview("AUX/{counter}", "{model}_{width}x{height}_{batch}_{datetime}", true),
    "_AUX/{counter}/{model}_{width}x{height}_{batch}_{datetime}.png");
  assert.equal(destinationPreview("./a//b", "{{counter}}:x"), "a/b/{counter}_x_{counter}_.png");
  for (const path of ["../out", "/root", "C:dir", "{typo}", "{date:9}", "{", "z".repeat(201)])
    assert.throws(() => destinationPreview(path, "x"));
  assert.throws(() => destinationPreview("", ".png"));
  assert.throws(() => destinationPreview("", "z".repeat(194)));
});

test("preview is optional, follows links and metadata, and adds no workflow values", () => {
  const node = { comfyClass: "LFGG_SaveImageDynamic", widgets: [
    { name: "path_template", value: "x" }, { name: "filename_template", value: "{model}" },
    { name: "save_metadata", value: true },
  ], inputs: [{ name: "model_name", link: null }] };
  assert.equal(installDestination(node), undefined);
  node.addDOMWidget = (name, type, element, options) => {
    const widget = { name, type, element, options };
    node.widgets.push(widget);
    return widget;
  };
  const document = { createElement: () => ({ children: [], style: {}, dataset: {},
    append(...els) { this.children.push(...els); }, setAttribute() {} }) };
  const widget = installDestination(node, { document });
  assert.equal(widget.serialize, false);
  const labels = () => widget.element.children.map(c => c.textContent).join(" ");
  assert.match(labels(), /unknown_model.*requested.*server/i);
  node.inputs[0].link = 0;
  node.onConnectionsChange();
  assert.match(labels(), /\{model\}/);
  node.widgets[2].value = false;
  node.widgets[2].callback();
  assert.match(labels(), /metadata off/i);
  const data = { widgets_values: ["x", "{model}", false, null] };
  node.onSerialize(data);
  assert.deepEqual(data.widgets_values, ["x", "{model}", false]);
});
