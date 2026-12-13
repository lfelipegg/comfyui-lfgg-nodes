import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch();
try {
  for (const port of process.argv.slice(2)) {
    const url = new URL("http://127.0.0.1");
    url.port = Number(port);
    for (const vue of [false, true]) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 920 } });
      page.setDefaultTimeout(6500);
      page.on("pageerror", (e) => console.warn(e.message.slice(0, 140)));
      await page.route("**/*", (route) =>
        new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort(),
      );
      await page.goto(url.href);
      await page.waitForFunction(
        () => window.app?.graph && window.LiteGraph?.registered_node_types?.LFGG_PoseStudio,
      );
      await page.waitForTimeout(1800);
      await page.keyboard.press("Escape");
      console.log(port, vue);
      const id = await page.evaluate(async (vue) => {
        await app.ui.settings.setSettingValue("Comfy.VueNodes.Enabled", vue);
        app.graph.clear();
        const node = LiteGraph.createNode("LFGG_PoseStudio");
        node.pos = [140, 120];
        app.graph.add(node);
        return node.id;
      }, vue);
      await page.waitForTimeout(500);
      await page.keyboard.press("Escape");
      const state = () =>
        page.evaluate(async (id) => {
          const node = app.graph.getNodeById(id);
          const { output } = await app.graphToPrompt();
          return { inputs: output[id].inputs, slots: node.outputs.map((o) => o.name) };
        }, id);
      const initial = await state();
      assert.deepEqual(initial.slots, ["width", "height", "camera_1"]);
      const button = (name) => page.getByRole("button", { name, exact: true });
      await page.screenshot({ path: `studio-${port}-${vue}.png` });
      await button("Edit scene").click();
      await page.getByRole("dialog", { name: "Pose Studio" }).waitFor();
      const overlay = page.locator(".lfgg-frame canvas").last();
      const bounds = await overlay.boundingBox();
      const drag = async (u, v, dx, dy) => {
        const x = bounds.x + u * bounds.width,
          y = bounds.y + v * bounds.height;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx, y + dy, { steps: 4 });
        await page.mouse.up();
      };
      const joint = page.getByLabel("Joint", { exact: true });
      await drag(0.553, 0.69, 47, -16);
      assert.equal(await joint.inputValue(), "leftKnee");
      await button("Undo").click();
      await button("Redo").click();
      await joint.selectOption("rightWrist");
      await button("Touch surface").click();
      await page.mouse.click(bounds.x + bounds.width * 0.485, bounds.y + bounds.height * 0.155);
      await button("Release contact").waitFor();
      await page
        .locator(".lfgg-studio section")
        .getByLabel("Edit", { exact: true })
        .selectOption("Hand");
      assert.equal(await page.getByLabel("Hand", { exact: true }).inputValue(), "right");
      await button("Camera").click();
      await button("Pose").click();
      assert.equal(await page.getByLabel("Edit", { exact: true }).inputValue(), "Hand");
      assert.equal(await page.getByLabel("Hand", { exact: true }).inputValue(), "right");
      await overlay.press("f");
      await drag(0.5, 0.5, 25, -8);
      await button("Undo").click();
      await button("Use view for Front").waitFor();
      await button("Redo").click();
      await button("Apply").click();
      const direct = JSON.parse((await state()).inputs.scene);
      assert.ok(direct.figures[0].joints.leftKnee[0] > 0.2);
      assert.equal(direct.figures[0].contacts.rightHand.joint, "head");
      assert.ok(direct.figures[0].joints.rightIndex1);
      assert.deepEqual(direct.cameras, JSON.parse(initial.inputs.scene).cameras);
      await page.evaluate(() => app.extensionManager.command.execute("Comfy.Undo"));
      await page.waitForTimeout(400);
      await button("Edit scene").click();
      await page.getByText("Display and inspection", { exact: true }).click();
      await button("Skeleton").press("Enter");
      assert.ok(await button("Skeleton").evaluate((b) => document.activeElement === b));
      await button("X-ray").click();
      await page.mouse.click(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.179);
      await page.getByLabel("Joint", { exact: true }).waitFor();
      assert.equal(await page.getByLabel("Joint", { exact: true }).inputValue(), "head");
      await page.getByLabel("Joint", { exact: true }).selectOption("leftWrist");
      await button("Symmetry").click();
      await overlay.press("ArrowUp");
      const targetX = page
        .locator(".lfgg-studio section")
        .getByLabel("X (m)", { exact: true })
        .last();
      await targetX.fill("3");
      await targetX.press("Enter");
      await page
        .locator(".lfgg-studio [role=status]")
        .filter({ hasText: /out of reach/ })
        .waitFor();
      await button("Apply").click();
      const symmetric = JSON.parse((await state()).inputs.scene).figures[0].joints;
      assert.ok(symmetric.leftElbow && symmetric.rightElbow);
      await page.evaluate(() => app.extensionManager.command.execute("Comfy.Undo"));
      await page.waitForTimeout(400);
      await button("Edit scene").click();
      await page.getByText("Display and inspection", { exact: true }).click();
      await button("Skeleton").click();
      await button("X-ray").click();
      await page.mouse.click(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.179);
      await overlay.press("r");
      await page.screenshot({ path: `rotate-${port}-${vue}.png` });
      await overlay.press("f");
      await button("Return to Front").click();
      await overlay.press("q");
      const x = bounds.x + 0.633 * bounds.width,
        y = bounds.y + 0.537 * bounds.height;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 82, y - 88, { steps: 5 });
      await page.mouse.up();
      await button("Apply").click();
      const moved = JSON.parse((await state()).inputs.scene).figures[0].joints;
      assert.ok(moved.leftElbow && moved.leftShoulder);
      await page.evaluate(() => app.extensionManager.command.execute("Comfy.Undo"));
      await page.waitForTimeout(400);
      await button("Edit scene").click();
      await button("Add camera").click();
      await button("Pose").click();
      await page.getByText("Manage figures", { exact: true }).click();
      await button("Duplicate figure").click();
      assert.deepEqual(await state(), initial);
      await button("Cancel").click();
      assert.ok(await button("Keep editing").evaluate(b => document.activeElement === b));
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await button("Discard").click();
      assert.deepEqual(await state(), initial);
      await button("Edit scene").click();
      await button("Add camera").click();
      await button("Pose").click();
      await page.getByText("Manage figures", { exact: true }).click();
      await button("Duplicate figure").click();
      await button("Reach").click();
      await page
        .locator(".lfgg-studio section")
        .getByLabel("Edit", { exact: true })
        .selectOption("Joint");
      await button("Pin in world").click();
      await page
        .locator(".lfgg-studio section")
        .getByLabel("Edit", { exact: true })
        .selectOption("Hand");
      await button("Point").click();
      await page.getByText("Display and inspection", { exact: true }).click();
      await button("Side view").click();
      await button("Use view for Camera 2").click();
      await page.screenshot({ path: `editor-${port}-${vue}.png` });
      await button("Apply").click();
      if (await page.locator("dialog.lfgg-studio[open]").count())
        throw Error(await page.locator(".lfgg-studio [role=status]").innerText());
      const applied = await state();
      assert.equal(applied.slots.length, 4);
      assert.equal(JSON.parse(applied.inputs.scene).figures.length, 2);
      const edited = JSON.parse(applied.inputs.scene);
      assert.ok(edited.figures[1].joints.leftShoulder);
      assert.ok(edited.figures[1].pins.leftWrist);
      assert.ok(edited.figures[1].joints.leftMiddle2);
      assert.notDeepEqual(edited.cameras[0].rotation, edited.cameras[1].rotation);
      await page.evaluate(() =>
        app.loadGraphData(JSON.parse(JSON.stringify(app.graph.serialize()))),
      );
      assert.deepEqual(await state(), applied);
      const consumers = await page.evaluate((id) => {
        const node = app.graph.getNodeById(id);
        return [3, 3, 2].map((slot) => {
          const preview = LiteGraph.createNode("PreviewImage");
          preview.pos = [700, 100];
          app.graph.add(preview);
          node.connect(slot, preview, 0);
          return preview.id;
        });
      }, id);
      await button("Edit scene").click();
      await button("Cancel").click();
      await page.evaluate(() =>
        app.loadGraphData(JSON.parse(JSON.stringify(app.graph.serialize()))),
      );
      const wires = await page.evaluate(
        async ({ id, consumers }) => {
          const node = app.graph.getNodeById(id);
          const { output } = await app.graphToPrompt();
          const endpoints = consumers.map((k) => {
            const input = app.graph.getNodeById(k).inputs[0];
            const link = app.graph.links[input.link];
            return [
              link.origin_id,
              link.origin_slot,
              link.target_id,
              link.target_slot,
              output[k].inputs.images,
            ];
          });
          app.graph.remove(app.graph.getNodeById(consumers[2]));
          return { labels: node.outputs.slice(2).map((o) => o.label), endpoints };
        },
        { id, consumers },
      );
      assert.deepEqual(
        wires.labels,
        edited.cameras.map((c) => c.name),
      );
      assert.deepEqual(
        wires.endpoints,
        consumers.map((k, i) => [id, i === 2 ? 2 : 3, k, 0, [String(id), i === 2 ? 2 : 3]]),
      );
      consumers.pop();
      await button("Edit scene").click();
      const camera = page.locator(".lfgg-studio header").getByLabel("Output", { exact: true });
      await camera.selectOption({ index: 1 });
      await page.getByText("Actions", { exact: true }).click();
      await button("Remove camera").click();
      await button("Apply").click();
      await page
        .locator(".lfgg-studio [role=status]")
        .getByText(/Disconnect/)
        .waitFor();
      await button("Undo").click();
      await camera.selectOption({ index: 0 });
      await page.getByText("Actions", { exact: true }).click();
      await button("Remove camera").click();
      await page.getByText("Manage figures", { exact: true }).click();
      await button("Remove figure").click();
      await button("Apply").click();
      const remaining = await state();
      assert.equal(remaining.slots.length, 3);
      assert.equal(JSON.parse(remaining.inputs.scene).figures.length, 1);
      assert.equal(remaining.inputs.camera_layout, edited.cameras[1].id);
      const origins = await page.evaluate(async (ids) => {
        const { output } = await app.graphToPrompt();
        return ids.map((k) => output[k].inputs.images[1]);
      }, consumers);
      assert.deepEqual(origins, [2, 2]);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
