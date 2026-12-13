// Give a disposable host port and its scratch output directory. Only writes
// synthetic PNGs below a newly allocated folder and reads the test graph.
import { chromium } from "playwright";
import { mkdtemp, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import assert from "node:assert/strict";

const origin = "http://127.0.0.1:" + Number(process.argv[2]);
const browser = await chromium.launch();
try {
  for (const vue of [false, true]) {
    const dir = await mkdtemp(join(process.argv[3], "gallery-"));
    const page = await browser.newPage({viewport: {width: 1480, height: 980}});
    page.setDefaultTimeout(10000);
    await page.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const png = async (width, height) => {
      const data = await page.evaluate(([w,h]) => {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").fillRect(0,0,w,h);
        return canvas.toDataURL().split(",")[1];
      }, [width,height]);
      await writeFile(join(dir, "sample.png"), Buffer.from(data, "base64"));
    };
    await png(600, 1600);
    await page.goto(origin);
    await page.waitForFunction(() => window.app?.graph && window.LiteGraph?.registered_node_types?.LFGG_OutputGallery);
    await page.waitForTimeout(1600);
    await page.keyboard.press("Escape");
    await page.evaluate(async ([vue, path]) => {
      await app.ui.settings.setSettingValue("Comfy.VueNodes.Enabled", vue);
      await app.ui.settings.setSettingValue("Comfy.ColorPalette", vue ? "dark" : "light");
      app.graph.clear();
      const add = (type, x, y) => {
        const node = LiteGraph.createNode(type);
        node.pos = [x, y];
        app.graph.add(node);
        return node;
      };
      const gallery = add("LFGG_OutputGallery", 50, 100);
      const folder = gallery.widgets.find(w => w.name === "path");
      folder.value = path;
      folder.callback(path);
      add("LFGG_SaveImageDynamic", 690, 100);
      add("LFGG_BooleanSwitch", 690, 520);
      add("LFGG_StringJoin", 1060, 100);
    }, [vue, basename(dir)]);
    const preview = async (width, height) => {
      await page.waitForFunction(([w,h]) => {
        const image = document.querySelector('[data-role="preview-media"]');
        return image?.naturalWidth === w && image.naturalHeight === h;
      }, [width, height]);
      return page.locator('[data-role="caption"]').textContent();
    };
    const before = await preview(600, 1600);
    await png(400, 200);
    await page.locator('[data-role="refresh"]').press("Enter");
    const after = await preview(400, 200);
    assert.notEqual(before, after);
    const summary = await page.evaluate(async () => {
      const get = type => app.graph.findNodesByType("LFGG_" + type)[0];
      const {workflow} = await app.graphToPrompt();
      const values = type => workflow.nodes.find(n => String(n.id) === String(get(type).id)).widgets_values;
      return {
        destination: get("SaveImageDynamic").widgets.find(w => w.name === "lfgg_destination").element.textContent,
        save: values("SaveImageDynamic").length,
        selection: get("BooleanSwitch").widgets.find(w => w.name === "lfgg_switch_selection")?.label,
        boolean: values("BooleanSwitch").length,
        trailing: get("StringJoin").inputs.find(i => i.name === "text_2").label,
      };
    });
    console.log({vue, before, after, summary});
    assert.match(summary.destination, /unknown_model/);
    assert.match(summary.selection, /missing branch/);
    assert.match(summary.trailing, /available/);
    assert.deepEqual([summary.save, summary.boolean], [3, 1]);
    await page.close();
  }
} finally {
  await browser.close();
}
