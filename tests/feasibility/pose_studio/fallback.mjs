import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch();
try {
  for (const port of process.argv.slice(2)) {
    const origin = "http://127.0.0.1:" + port;
    let saved, digests, applied;
    for (const enhanced of [true, false]) {
      const page = await browser.newPage({ viewport: { width: 1040, height: 780 } });
      page.setDefaultTimeout(15000);
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (!enhanced && url.pathname.endsWith("/pose_studio.js"))
          return route.fulfill({ contentType: "text/javascript", body: "" });
        return route.continue();
      });
      await page.goto(origin);
      await page.waitForFunction(
        () => window.app?.graph && window.LiteGraph?.registered_node_types?.LFGG_PoseStudio,
      );
      await page.waitForTimeout(1800);
      await page.keyboard.press("Escape");
      const button = (name) => page.getByRole("button", { name, exact: true });
      if (enhanced) {
        await page.keyboard.press("Escape");
        await page.evaluate(() => {
          app.graph.clear();
          const node = LiteGraph.createNode("LFGG_PoseStudio");
          app.graph.add(node);
          node.widgets.find((w) => w.name === "long_side").value = 384;
        });
        await button("Edit scene").click();
        await button("Browse poses").click();
        await page.getByLabel("Search poses").fill("pivot");
        await page.getByRole("button", { name: /Runway pivot/ }).click();
        await button("Use pose").click();
        await button("Add camera").click();
        await button("Face").click();
        await page.getByText("Precision and follow", { exact: true }).click();
        await page.getByLabel("Follow", { exact: true }).selectOption("rotation");
        await page.getByText("Actions", { exact: true }).click();
        await button("Save as preset").click();
        await page.getByLabel("Preset name").fill("Reload without library");
        await button("Save to My cameras").click();
        await page.getByText("Actions", { exact: true }).click();
        await button("My cameras").click();
        await button("Use preset").click();
        await button("Apply").click();
        await button("Edit camera").click();
        await page.getByText("Actions", { exact: true }).click();
        await button("My cameras").click();
        page.once("dialog", (d) => d.accept());
        await button("Delete").click();
        await page.getByText(/Use Save as preset to keep your first shot/).waitFor();
        await page.locator(".lfgg-cameras").getByRole("button", { name: "Back" }).click();
        await button("Cancel").click();
        saved = await page.evaluate(() => {
          const node = app.graph.findNodesByType("LFGG_PoseStudio")[0];
          for (const slot of [2, 3]) {
            const sink = LiteGraph.createNode("PreviewImage");
            app.graph.add(sink);
            node.connect(slot, sink, 0);
          }
          return JSON.parse(JSON.stringify(app.graph.serialize()));
        });
        applied = await page.evaluate(async () => (await app.graphToPrompt()).output);
        await button("Edit scene").click();
        await button("Browse poses").click();
        await page.getByLabel("Search poses").fill("Crow balance");
        await page.getByRole("button", { name: /Crow balance/ }).click();
      } else {
        await page.evaluate((data) => app.loadGraphData(data), saved);
        assert.equal(await button("Edit scene").count(), 0);
      }
      const sent = page.waitForRequest(
        (r) => r.method() === "POST" && new URL(r.url()).pathname.endsWith("/prompt"),
      );
      await page.evaluate(() => app.queuePrompt(0, 1));
      const req = await sent;
      const prompt = req.postDataJSON().prompt;
      const source = Object.keys(applied).find(
        (k) => applied[k].class_type === "LFGG_PoseStudio",
      );
      assert.deepEqual(prompt[source].inputs, applied[source].inputs);
      const { prompt_id } = await (await req.response()).json();
      let record;
      for (let i = 0; i < 80 && !record; i++) {
        await page.waitForTimeout(150);
        record = (await (await page.request.get(origin + "/history/" + prompt_id)).json())[
          prompt_id
        ];
      }
      assert.ok(record);
      const pixels = await page.evaluate(async (history) => {
        return Promise.all(
          Object.values(history.outputs).map(async (entry) => {
            const { filename, subfolder, type } = entry.images[0];
            const blob = await (
              await fetch("/view?" + new URLSearchParams({ filename, subfolder, type }))
            ).blob();
            const image = await createImageBitmap(blob);
            const ctx = new OffscreenCanvas(384, 384).getContext("2d");
            ctx.drawImage(image, 0, 0);
            const bytes = ctx.getImageData(0, 0, 384, 384).data;
            return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))];
          }),
        );
      }, record);
      assert.equal(pixels.length, 2);
      assert.notDeepEqual(...pixels);
      if (enhanced) {
        digests = pixels;
        await button("Back").click();
        await button("Cancel").click();
        const independent = await page.evaluate(() => {
          const node = app.graph.findNodesByType("LFGG_PoseStudio")[0];
          const clone = node.clone();
          clone.widgets.find((w) => w.name === "camera_layout").value = "changed";
          return (
            !clone.outputs.some((o) => o.links?.length) &&
            node.widgets.find((w) => w.name === "camera_layout").value !== "changed"
          );
        });
        assert.ok(independent);
        await page
          .locator(".lfgg-pose canvas")
          .first()
          .evaluate((c) =>
            c.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext(),
          );
        await page
          .getByText(/Graphics context lost/)
          .first()
          .waitFor();
        assert.equal(await button("Edit scene").isDisabled(), true);
      } else assert.deepEqual(pixels, digests);
      console.log(port, enhanced, "passed");
      await page.close();
    }
  }
} finally {
  await browser.close();
}
