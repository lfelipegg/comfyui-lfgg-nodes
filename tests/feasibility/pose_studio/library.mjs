// Disposable hosts only. Uses a fresh browser profile for each renderer.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch();
let backup;
try {
  for (const port of process.argv.slice(2))
    for (const vue of [false, true]) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 920 } });
      page.setDefaultTimeout(9000);
      const url = new URL("http://127.0.0.1:" + Number(port));
      await page.route("**/*", (r) =>
        new URL(r.request().url()).origin === url.origin ? r.continue() : r.abort(),
      );
      await page.goto(url.href);
      await page.waitForFunction(
        () => window.app?.graph && window.LiteGraph?.registered_node_types?.LFGG_PoseStudio,
      );
      await page.waitForTimeout(1800);
      await page.keyboard.press("Escape");
      let id = await page.evaluate(async (vue) => {
        await app.ui.settings.setSettingValue("Comfy.VueNodes.Enabled", vue);
        await app.ui.settings.setSettingValue("Comfy.ColorPalette", vue ? "light" : "dark");
        app.graph.clear();
        const p = LiteGraph.createNode("LFGG_PoseStudio");
        app.graph.add(p);
        return p.id;
      }, vue);
      await page.waitForTimeout(500);
      await page.keyboard.press("Escape");
      const click = (name) => page.getByRole("button", { name, exact: true }).click();
      const state = () =>
        page.evaluate(async (id) => (await app.graphToPrompt()).output[id].inputs.scene, id);
      const initial = await state();
      await click("Edit scene");
      await click("Sit");
      await click("Fit to floor");
      await click("Use pose");
      await click("Apply");
      assert.ok(JSON.parse(await state()).figures[0].position[1] < -0.39);
      await click("Edit scene");
      const heap = () => page.evaluate(() => performance.memory?.usedJSHeapSize);
      const baseline = await heap();
      const start = Date.now();
      await click("Browse poses");
      const opened = Date.now();
      await page.locator(".lfgg-tiles img").first().waitFor();
      console.log(port, vue, "open ms", opened - start, "first image ms", Date.now() - start);
      const grid = page.locator(".lfgg-tiles");
      assert.equal(await grid.getByRole("button").count(), 448);
      const scroll = Date.now();
      await grid.evaluate((g) => (g.scrollTop = g.scrollHeight));
      await grid.locator("button").last().scrollIntoViewIfNeeded();
      await grid.getByRole("button").last().locator("img").waitFor();
      console.log("scroll ms", Date.now() - scroll);
      const search = page.getByLabel("Search poses");
      const last = grid.getByRole("button").last().locator("img");
      const image = await last.getAttribute("src");
      const revisit = Date.now();
      await search.fill("collection 2 prize");
      assert.equal(await grid.getByRole("button").count(), 1);
      assert.equal(await last.getAttribute("src"), image);
      console.log("cached search ms", Date.now() - revisit);
      await search.fill("collection 2");
      assert.equal(await grid.getByRole("button").count(), 224);
      await search.fill("twist");
      await page.getByLabel("Style", { exact: true }).selectOption("Floor");
      await page.getByRole("button", { name: /Reclining spinal twist/ }).waitFor();
      await click("Clear filters");
      const startFilter = Date.now();
      await search.fill("dip");
      console.log("filter ms", Date.now() - startFilter);
      const startPreview = Date.now();
      await page.getByRole("button", { name: /Dance dip/ }).click();
      await page.getByRole("button", { name: "Use pose" }).waitFor();
      console.log("preview ms", Date.now() - startPreview);
      await click("Mirror");
      await click("Mirror");
      if (vue) await page.setViewportSize({ width: 640, height: 840 });
      const picker = page.locator("dialog.lfgg-library");
      assert.ok(await picker.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
      await page.screenshot({ path: "library-" + port + "-" + vue + ".png" });
      await page.setViewportSize({ width: 1440, height: 920 });
      assert.equal(JSON.parse(await state()).figures.length, 1);
      await click("Use pose");
      await click("Undo");
      await click("Redo");
      await click("Save pose");
      await page.getByRole("checkbox", { name: "Figure 2" }).check();
      await page.getByLabel("Pose name").fill("Duet");
      await click("Save to My poses");
      await page.getByText(/Saved to My poses/).waitFor();
      await click("Back");
      for (const label of ["Solo", "Finger", "Mixed"]) {
        await click("Save pose");
        await page.getByLabel("Pose name").fill(label);
        if (label !== "Solo") {
          await page.getByLabel("Save", { exact: true }).selectOption("Selected parts");
          await page.getByLabel("Left index", { exact: true }).check();
          if (label === "Mixed") await page.getByLabel("Head", { exact: true }).check();
        }
        await click("Save to My poses");
        await page.getByText(/Saved to My poses/).waitFor();
        await page.keyboard.press("Escape");
      }
      await click("Cancel");
      await click("Discard");
      assert.equal(JSON.parse(await state()).figures.length, 1);
      id = await page.evaluate(() => {
        app.graph.clear();
        const node = LiteGraph.createNode("LFGG_PoseStudio");
        app.graph.add(node);
        return node.id;
      });
      await click("Edit scene");
      const browse = page.getByRole("button", { name: "Browse poses", exact: true });
      await browse.press("Enter");
      await search.fill("crow balance");
      await grid.getByRole("button").press("Enter");
      await page.getByRole("button", { name: "Use pose" }).waitFor();
      await page.keyboard.press("Escape");
      await picker.waitFor({ state: "detached" });
      assert.ok(await browse.evaluate((b) => b === document.activeElement));
      assert.ok(await page.getByRole("button", { name: "Undo", exact: true }).isDisabled());
      await click("Browse poses");
      await click("My poses");
      if (backup) {
        await page
          .getByLabel("Import JSON")
          .setInputFiles({ name: "poses.json", mimeType: "application/json", buffer: backup });
        await click("Import poses");
        await page.getByText("8 results").waitFor();
      }
      const pending = page.waitForEvent("download");
      await click("Export all");
      const file = await pending;
      backup ??= await readFile(await file.path());
      await page.getByRole("button", { name: /Duet/ }).first().click();
      await click("Use pose");
      await click("Apply");
      const result = JSON.parse(await state());
      assert.equal(result.figures.length, 2);
      assert.deepEqual(result.cameras, JSON.parse(initial).cameras);
      await click("Edit scene");
      await click("Browse poses");
      await click("My poses");
      await page.getByRole("button", { name: /Duet/ }).first().click();
      page.once("dialog", (dialog) => dialog.accept());
      await click("Delete pose");
      await click("Back");
      await click("Cancel");
      assert.deepEqual(JSON.parse(await state()), result);
      if (!vue) {
        const entries = JSON.parse(backup).entries;
        const copies = Array.from({ length: 448 }, (_, i) => ({
          ...entries[i % entries.length],
          id: "test-" + i,
          name: "Study " + i,
        }));
        await click("Edit scene");
        await click("Browse poses");
        await click("My poses");
        await page.getByLabel("Import JSON").setInputFiles({
          name: "studies.json",
          mimeType: "application/json",
          buffer: Buffer.from(JSON.stringify({ version: 1, entries: copies })),
        });
        await click("Import poses");
        await page.getByText("Imported into My poses.").waitFor();
        await search.fill("Study 447");
        await grid.locator("img").first().waitFor();
        await click("Back");
        for (let i = 0; i < 3; i++) {
          const reopen = Date.now();
          await click("Browse poses");
          await grid.locator("img").first().waitFor();
          console.log("reopen ms", Date.now() - reopen);
          await search.fill("stag handstand");
          await grid.getByRole("button").click();
          await page.getByRole("button", { name: "Use pose" }).waitFor();
          await click("Back");
        }
        console.log("448 personal copies, JS heap before/after", baseline, await heap());
        await click("Cancel");
      }
      await page.close();
    }
} finally {
  await browser.close();
}
