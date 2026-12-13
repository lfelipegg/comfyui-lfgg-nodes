// Disposable host only. See the audit plan for fixtures and browser setup.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = "http://127.0.0.1:" + Number(process.argv[2]);
const browser = await chromium.launch();
try {
  for (const vue of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1500, height: 980 } });
    page.setDefaultTimeout(15000);
    await page.route("**/*", r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
    await page.goto(origin);
    await page.waitForFunction(() => window.app?.graph && window.LiteGraph?.registered_node_types?.AuditSource);
    await page.waitForTimeout(1500);
    await page.keyboard.press("Escape");
    const ids = await page.evaluate(async vue => {
      await app.ui.settings.setSettingValue("Comfy.VueNodes.Enabled", vue);
      await app.ui.settings.setSettingValue("Comfy.ColorPalette", vue ? "light" : "dark");
      app.graph.clear();
      const add = (type, x, y) => {
        const n = LiteGraph.createNode(type);
        n.pos = [x, y];
        app.graph.add(n);
        return n;
      };
      const set = (n, name, value) => {
        const w = n.widgets.find(w => w.name === name);
        w.value = value;
        w.callback?.(value);
      };
      const wire = (n, slot, target, name) => n.connect(slot, target, target.findInputSlot(name));
      const src = add("AuditSource", 10, 10);
      const crop = add("LFGG_LoadAndCropImage", 300, 150);
      set(crop, "image", "audit.png");
      set(crop, "ratio_height", 12);
      wire(src, 2, crop, "ratio_width");
      crop.connect(0, add("PreviewImage", 1100, 300), 0);
      const lora = add("LFGG_PowerLoraLoaderFolder", 300, 700);
      const sink = add("AuditSink", 1100, 700);
      for (const i of [0, 1]) {
        src.connect(i, lora, i);
        lora.connect(i, sink, i);
      }
      set(lora, "folder", "gone");
      const video = add("LoadVideo", 10, 400);
      set(video, "file", "audit.mp4");
      const cut = add("LFGG_VideoCutter", 690, 130);
      video.connect(0, cut, 0);
      set(cut, "start_time", 1);
      wire(src, 3, cut, "start_time");
      cut.connect(0, add("LFGG_ValueInspector", 1100, 30), 0);
      return { crop: crop.id, cut: cut.id, sink: sink.id, lora: lora.id };
    }, vue);
    await page.waitForTimeout(550);
    for (let run = 0; run < 2; run++) {
      const sent = page.waitForRequest(r => r.method() === "POST" && r.url().endsWith("/prompt"));
      await page.evaluate(() => app.queuePrompt(0, 1));
      const request = await sent;
      const body = request.postDataJSON().prompt;
      const { prompt_id, error, node_errors } = await (await request.response()).json();
      assert.ok(prompt_id, JSON.stringify({ error, node_errors }));
      let history;
      for (let i = 0; i < 80 && !history; i++) {
        await page.waitForTimeout(150);
        history = (await (await page.request.get(origin + "/history/" + prompt_id)).json())[prompt_id];
      }
      assert.equal(history?.status.status_str, "success");
      const frame = history.outputs[ids.crop].crop[0];
      console.log({ vue, run }, body[ids.crop].inputs, body[ids.cut].inputs, body[ids.lora].inputs, frame);
      assert.deepEqual([frame.x, frame.y, frame.width, frame.height], [68, 1, 264, 198]);
      assert.equal(body[ids.crop].inputs.ratio_height, 12);
      assert.equal(body[ids.lora].inputs.lora_to_add, "<no LoRAs found>");
      assert.deepEqual(history.outputs[ids.sink].identity, [true]);
      await page.waitForTimeout(200);
    }
    const saved = await page.evaluate(async ids => {
      const cut = app.graph.getNodeById(ids.cut);
      const root = cut.widgets.find(w => w.name === "lfgg_video_cutter").element;
      const end = root.querySelector('[data-boundary="end"]');
      end.value = "45";
      end.dispatchEvent(new Event("input"));
      const crop = app.graph.getNodeById(ids.crop);
      crop.disconnectInput(crop.findInputSlot("ratio_width"));
      for (const [name, value] of [["ratio_height",1],["crop_width",100],["crop_x",24],["crop_y",12]]) {
        const w = crop.widgets.find(w => w.name === name);
        w.value = value;
        w.callback(value);
      }
      const extra = LiteGraph.createNode("PreviewImage");
      app.graph.add(extra);
      crop.connect(0, extra, 0);
      crop.disconnectOutput(0);
      app.graph.remove(extra);
      return (await app.graphToPrompt()).workflow;
    }, ids);
    console.log(ids, saved.nodes.map(n => [n.id, n.type, n.widgets_values?.slice(0,7)]));
    assert.equal(saved.nodes.find(n => String(n.id) === String(ids.lora)).widgets_values[0], "gone");
    await page.evaluate(data => app.loadGraphData(data), saved);
    await page.waitForTimeout(600);
    const result = await page.evaluate(async ids => {
      const cut = app.graph.getNodeById(ids.cut);
      cut.disconnectInput(cut.findInputSlot("start_time"));
      return (await app.graphToPrompt()).output;
    }, ids);
    assert.equal(result[ids.cut].inputs.start_time, 1);
    assert.equal(result[ids.cut].inputs.end_time, 1.5);
    const crop = result[ids.crop].inputs;
    assert.deepEqual([crop.crop_x, crop.crop_y, crop.crop_width, crop.crop_height], [24, 12, 100, 100]);
    await page.close();
  }
} finally {
  await browser.close();
}
