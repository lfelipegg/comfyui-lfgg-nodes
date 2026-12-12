import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch();
try {
  for (const port of process.argv.slice(2)) {
    const origin = new URL("http://127.0.0.1");
    origin.port = Number(port);
    const page = await browser.newPage({ viewport: { width: 1350, height: 850 } });
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === origin.origin ? route.continue() : route.abort(),
    );
    page.on("response", (r) => {
      if (r.url().includes("trial")) console.log(r.url(), r.status());
    });
    page.on("pageerror", (e) => console.warn(e.message.slice(0, 120)));
    await page.goto(origin.href);
    await page.waitForFunction(
      () => window.app?.graph && window.LiteGraph?.registered_node_types?.LFGG_CameraTrial,
    );
    for (const vue of [false, true]) {
      console.log(port, { vue });
      const names = await page.evaluate(async (vue) => {
        await app.ui.settings.setSettingValue("Comfy.VueNodes.Enabled", vue);
        app.graph.clear();
        const trial = LiteGraph.createNode("LFGG_CameraTrial");
        trial.pos = [180, 180];
        app.graph.add(trial);
        await new Promise((resolve) => setTimeout(resolve, 150));
        return trial.outputs.map((o) => o.name);
      }, vue);
      assert.deepEqual(names, ["width", "height", "camera_1"]);
      const setup = await page.evaluate(async () => {
        const node = app.graph.findNodesByType("LFGG_CameraTrial")[0];
        node.applyViews("ABCDEFGH");
        const full = node.outputs.length;
        node.applyViews("A");
        const min = node.outputs.length;
        node.applyViews("ABC");
        const previews = [2, 4, 4].map((slot, i) => {
          const preview = LiteGraph.createNode("PreviewImage");
          preview.pos = [615, 55 + i * 225];
          app.graph.add(preview);
          node.connect(slot, preview, 0);
          return preview.id;
        });
        node.applyViews("ABC", { C: "Side" });
        node.preview = "C";
        return { id: node.id, full, min, previews };
      });
      assert.equal(setup.full, 10);
      assert.equal(setup.min, 3);
      async function check(order) {
        const state = await page.evaluate(async ({ id, previews }) => {
          const node = app.graph.getNodeById(id);
          const { output, workflow } = await app.graphToPrompt();
          if (output[id].inputs.camera_layout !== output[id].inputs.views)
            throw Error("Layout mismatch");
          const origins = previews.map((key) => output[key].inputs.images);
          const links = previews.map((key) => {
            const link = app.graph.links[app.graph.getNodeById(key).inputs[0].link];
            if (
              !node.outputs[link.origin_slot].links.includes(link.id) ||
              link.target_id !== key ||
              link.target_slot !== 0 ||
              link.origin_id !== id
            )
              throw Error("Broken endpoint");
            return link.origin_slot;
          });
          const saved = workflow.nodes.find((n) => String(n.id) === String(id));
          if (!saved) throw Error(JSON.stringify([id, workflow.nodes.map((n) => n.id)]));
          return {
            origins,
            links,
            order: output[id].inputs.views,
            names: saved.outputs.map((o) => o.name),
            label: node.outputs.at(-1).label,
          };
        }, setup);
        const last = order.length + 1;
        assert.equal(state.order, order);
        assert.deepEqual(state.links, [2, last, last]);
        assert.deepEqual(
          state.origins,
          [2, last, last].map((i) => [String(setup.id), i]),
        );
        assert.deepEqual(state.names, [
          "width",
          "height",
          ...Array.from(order, (_, i) => "camera_" + (i + 1)),
        ]);
        assert.equal(state.label, "Side");
      }
      await check("ABC");
      const apply = (order) =>
        page.evaluate(
          ([id, order]) => app.graph.getNodeById(id).applyViews(order, { C: "Side" }),
          [setup.id, order],
        );
      await page.waitForTimeout(500);
      assert.equal(await apply("AC"), true);
      await page.waitForTimeout(500);
      await check("AC");
      await page.evaluate(() => app.extensionManager.command.execute("Comfy.Undo"));
      await page.waitForTimeout(400);
      await check("ABC");
      await page.evaluate(() => app.extensionManager.command.execute("Comfy.Redo"));
      await page.waitForTimeout(400);
      await check("AC");
      assert.match(await apply("A"), /Disconnect camera C before removing it/);
      await check("AC");
      const sent = page.waitForRequest(
        (req) => req.method() === "POST" && new URL(req.url()).pathname.endsWith("/prompt"),
      );
      await page.evaluate(() => app.queuePrompt(0, 1));
      const prompt = (await sent).postDataJSON().prompt;
      assert.deepEqual(
        setup.previews.map((id) => prompt[id].inputs.images[1]),
        [2, 3, 3],
      );
      const { prompt_id } = await (await (await sent).response()).json();
      await page.waitForFunction(
        async (id) => (await (await fetch("/history/" + id)).json())[id],
        prompt_id,
        { timeout: 8000 },
      );
      const pixels = await page.evaluate(
        async ({ prompt_id, previews }) => {
          const history = await (await fetch("/history/" + prompt_id)).json();
          return Promise.all(
            previews.map(async (id) => {
              const { filename, subfolder, type } = history[prompt_id].outputs[id].images[0];
              const response = await fetch(
                "/view?" + new URLSearchParams({ filename, subfolder, type }),
              );
              const image = await createImageBitmap(await response.blob());
              const ctx = new OffscreenCanvas(64, 48).getContext("2d");
              ctx.drawImage(image, 0, 0);
              return [...ctx.getImageData(32, 24, 1, 1).data];
            }),
          );
        },
        { prompt_id, previews: setup.previews },
      );
      assert.deepEqual(pixels, [
        [255, 0, 0, 255],
        [0, 0, 255, 255],
        [0, 0, 255, 255],
      ]);
      await page.waitForTimeout(1700);
      await page.screenshot({ path: `queued-${port}-${vue}.png` });
      await page.evaluate(async () =>
        app.loadGraphData(JSON.parse(JSON.stringify(app.graph.serialize()))),
      );
      await check("AC");
      await page.screenshot({ path: `trial-${port}-${vue}.png` });
      const copies = await page.evaluate(async (id) => {
        const node = app.graph.getNodeById(id);
        const clone = node.clone();
        app.canvas.selectNode(node);
        app.canvas.copyToClipboard();
        await app.canvas.pasteFromClipboard();
        const pasted = app.graph.findNodesByType(node.type).find((n) => n !== node);
        return [clone, pasted].map((n) => [
          n.widgets[0].value,
          n.outputs.length,
          n.outputs.some((o) => o.links?.length),
        ]);
      }, setup.id);
      assert.deepEqual(copies, [
        ["AC", 4, false],
        ["AC", 4, false],
      ]);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
