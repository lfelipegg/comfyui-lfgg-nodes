// Disposable loopback hosts only. Each renderer gets a new browser profile.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch();
try {
  for (const port of process.argv.slice(2))
    for (const vue of [false, true]) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 920 } });
      const origin = "http://127.0.0.1:" + Number(port),
        prefix = "shots-" + port + "-" + vue;
      page.setDefaultTimeout(12000);
      page.on("pageerror", (e) => console.warn(e.message.slice(0, 150)));
      page.on("dialog", (d) => d.accept());
      await page.route("**/*", (r) =>
        new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
      );
      await page.goto(origin);
      await page.waitForFunction(
        () => window.app?.graph && window.LiteGraph?.registered_node_types?.LFGG_PoseStudio,
      );
      await page.waitForTimeout(1800);
      await page.keyboard.press("Escape");
      const id = await page.evaluate(async (vue) => {
        await app.ui.settings.setSettingValue("Comfy.VueNodes.Enabled", vue);
        await app.ui.settings.setSettingValue("Comfy.ColorPalette", vue ? "light" : "dark");
        app.graph.clear();
        const node = LiteGraph.createNode("LFGG_PoseStudio");
        node.pos = [150, 120];
        app.graph.add(node);
        node.widgets.find((w) => w.name === "aspect_ratio").value = "2:3";
        const sink = LiteGraph.createNode("PreviewImage");
        sink.pos = [700, 120];
        app.graph.add(sink);
        node.connect(2, sink, 0);
        return node.id;
      }, vue);
      await page.waitForTimeout(500);
      await page.keyboard.press("Escape");
      const state = () =>
        page.evaluate(
          async (id) => JSON.parse((await app.graphToPrompt()).output[id].inputs.scene),
          id,
        );
      const props = () =>
        page.evaluate((id) => app.graph.getNodeById(id).properties.lfggCameraShots, id);
      const button = (name) => page.getByRole("button", { name, exact: true });
      const click = async (name) => {
        if (["Save as preset", "My cameras"].includes(name))
          await page.getByText("Actions", { exact: true }).click();
        await button(name).click();
      };
      const precision = async () => {
        if (!(await field("Follow").isVisible()))
          await page.getByText("Precision and follow", { exact: true }).click();
      };
      const field = (name) => page.getByLabel(name, { exact: true });
      const number = async (label, value) => {
        await field(label).fill(String(value));
        await field(label).press("Enter");
      };
      const overlay = page.locator(".lfgg-frame canvas").last();
      const drag = async (dx, dy, shift = false, u = 0.5, v = 0.5) => {
        const b = await overlay.boundingBox();
        const x = b.x + u * b.width,
          y = b.y + v * b.height;
        if (shift) await page.keyboard.down("Shift");
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx, y + dy, { steps: 5 });
        await page.mouse.up();
        if (shift) await page.keyboard.up("Shift");
      };
      const png = async (locator, file) =>
        writeFile(
          prefix + file + ".png",
          Buffer.from(await locator.evaluate((c) => c.toDataURL().split(",")[1]), "base64"),
        );
      const capture = async (label) => {
        await png(page.locator(".lfgg-frame canvas").nth(1), label + "-editor");
        await click("Apply");
        await page.locator("dialog.lfgg-studio").waitFor({ state: "detached" });
        const next = await state();
        assert.deepEqual(next.figures, original.figures);
        assert.deepEqual(next.cameras[0], original.cameras[0]);
        assert.equal(await page.locator(".lfgg-pose select").inputValue(), next.cameras[1].id);
        await png(page.locator(".lfgg-pose canvas"), label + "-node");
        return next;
      };
      const queue = async (label) => {
        const sent = page.waitForRequest(
          (r) => r.method() === "POST" && new URL(r.url()).pathname.endsWith("/prompt"),
        );
        await page.evaluate(() => app.queuePrompt(0, 1));
        const req = await sent,
          body = req.postDataJSON().prompt;
        const sinks = Object.entries(body)
          .filter(([, v]) => v.class_type === "PreviewImage")
          .sort((a, b) => a[1].inputs.images[1] - b[1].inputs.images[1]);
        assert.deepEqual(
          sinks.map(([, v]) => v.inputs.images),
          [
            [String(id), 2],
            [String(id), 3],
          ],
        );
        const { prompt_id } = await (await req.response()).json();
        let record;
        for (let i = 0; i < 160 && !record; i++) {
          await page.waitForTimeout(150);
          record = (await (await page.request.get(origin + "/history/" + prompt_id)).json())[
            prompt_id
          ];
        }
        assert.ok(record?.status?.completed);
        for (const [i, [key]] of sinks.entries()) {
          const { filename, subfolder, type } = record.outputs[key].images[0];
          const blob = await page.request.get(
            origin + "/view?" + new URLSearchParams({ filename, subfolder, type }),
          );
          const data = await blob.body();
          await writeFile(prefix + label + (i ? "-cpu" : "-front") + ".png", data);
        }
      };
      const original = await state();
      if (original.version === 1)
        for (const p of original.figures)
          Object.assign(p, { plants: {}, poles: {}, contacts: {} });
      console.log(prefix, "inspection");
      await click("Edit scene");
      await page.screenshot({ path: prefix + "-pose.png" });
      await click("Add camera");
      const orbitAngle = () => field("Orbit (°)").inputValue();
      const initialAngle = await orbitAngle();
      await drag(45, 20, false, 0.7, 0.537);
      assert.notEqual(await orbitAngle(), initialAngle);
      await click("Undo");
      assert.equal(await orbitAngle(), initialAngle);
      await page.getByText("Actions", { exact: true }).click();
      await field("View name").fill("Other shot");
      await field("View name").press("Backspace");
      assert.equal(await field("View name").inputValue(), "Other sho");
      await field("View name").press("Enter");
      await page.getByText("Editing Other sho · Draft", { exact: true }).waitFor();
      await click("Undo");
      await click("Cancel");
      await click("Discard");
      assert.equal((await state()).cameras.length, 1);
      await click("Edit scene");
      await overlay.press("f");
      await click("Inspect freely");
      await click("Frame all");
      await click("Inspect left wrist");
      await drag(45, 20);
      await click("Resume posing");
      await page.screenshot({ path: prefix + "-inspect.png" });
      await click("Add camera");
      await page.keyboard.press("Escape");
      await button("Use view for Front").waitFor();
      await click("Add camera");
      await click("Use this view");
      assert.notEqual(await orbitAngle(), initialAngle);
      await click("Undo");
      await click("Pose");
      await overlay.press("f");
      await click("Add camera");
      await click("Duplicate Front");
      assert.equal(await orbitAngle(), initialAngle);
      await click("Undo");
      await click("Pose");
      await overlay.press("f");
      await click("Camera");
      await page.locator(".lfgg-choice").getByText("Return to Front").click();
      await click("Pose");
      await overlay.press("f");
      await click("Camera");
      await click("Use this view");
      await click("Undo");
      await click("Add camera");
      await click("Apply");
      const second = await page.evaluate((id) => {
        const node = app.graph.getNodeById(id),
          sink = LiteGraph.createNode("PreviewImage");
        sink.pos = [1040, 120];
        app.graph.add(sink);
        node.connect(3, sink, 0);
        return node.outputs[3].label;
      }, id);
      assert.equal(second, "Camera 2");
      await queue("reference");
      await click("Edit camera");
      await page.getByText("Editing Camera 2 · Draft", { exact: true }).waitFor();
      const fit = () => field("Fit").isChecked();
      assert.ok(!(await fit()));
      await click("Face");
      assert.ok(await fit());
      await precision();
      await field("Pivot").selectOption("left");
      assert.ok(!(await fit()));
      await page.getByText("Left hand outside frame", { exact: true }).waitFor();
      await page.screenshot({ path: prefix + "-recovery.png" });
      await click("Reframe left hand");
      assert.ok(await fit());
      await page
        .getByText("Left hand outside frame", { exact: true })
        .waitFor({ state: "hidden" });
      await page.getByText("Precision and follow", { exact: true }).click();
      await click("Pan");
      const distance = () => field("Distance (m)").inputValue();
      const hand = await distance();
      await drag(60, -30);
      assert.equal(await orbitAngle(), initialAngle);
      assert.notEqual(await distance(), hand);
      assert.ok(!(await fit()));
      const placed = await distance();
      const dolly = await field("Camera distance").boundingBox();
      const handLens = await field("Lens (°)").inputValue();
      await page.mouse.move(dolly.x + dolly.width * 0.32, dolly.y + dolly.height / 2);
      await page.mouse.down();
      await page.mouse.move(dolly.x + dolly.width * 0.26, dolly.y + dolly.height / 2, {
        steps: 4,
      });
      await page.mouse.up();
      assert.ok(Number(await distance()) < Number(placed));
      assert.equal(await field("Lens (°)").inputValue(), handLens);
      await click("Undo");
      assert.equal(await distance(), placed);
      await click("Three-quarter left");
      assert.equal(await distance(), placed);
      await click("Undo");
      await click("Undo");
      assert.ok(await fit());
      assert.equal(await distance(), hand);
      await click("Orbit");
      await overlay.press("Shift+ArrowLeft");
      await field("Camera distance").press("ArrowLeft");
      assert.ok(!(await fit()));
      await click("Pose");
      await click("Camera");
      await click("Undo");
      await click("Undo");
      assert.ok(await fit());
      await field("Output").selectOption({ index: 0 });
      assert.ok(!(await fit()));
      await field("Output").selectOption({ index: 1 });
      assert.ok(await fit());
      await click("Joint…");
      await field("Frame joint").selectOption("leftWrist");
      await button("Reframe left wrist").waitFor();
      await click("More…");
      await click("Overhead");
      assert.equal(await button("Overhead").getAttribute("aria-pressed"), "true");
      await click("Less");
      await click("Front");
      await click("Frame all");
      await page.screenshot({ path: prefix + "-all.png" });
      const slider = await field("Lens zoom").boundingBox();
      const lens = await field("Lens (°)").inputValue();
      await page.mouse.move(slider.x + slider.width * 0.7, slider.y + slider.height / 2);
      await page.mouse.down();
      await page.mouse.move(slider.x + slider.width * 0.45, slider.y + slider.height / 2, {
        steps: 5,
      });
      await page.mouse.up();
      assert.notEqual(await field("Lens (°)").inputValue(), lens);
      await click("Undo");
      assert.equal(await field("Lens (°)").inputValue(), lens);
      await click("Face");
      await click("Three-quarter left");
      await page.screenshot({ path: prefix + "-face.png" });
      await page.evaluate(
        (vue) => app.ui.settings.setSettingValue("Comfy.ColorPalette", vue ? "dark" : "light"),
        vue,
      );
      await page.waitForTimeout(900);
      await page.screenshot({ path: prefix + "-alternate.png" });
      await page.evaluate(
        (vue) => app.ui.settings.setSettingValue("Comfy.ColorPalette", vue ? "light" : "dark"),
        vue,
      );
      const before = await field("Orbit (°)").inputValue();
      // Simulate a device losing capture while the mouse button remains down.
      const b = await overlay.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      await overlay.evaluate((c) =>
        c.addEventListener("pointermove", (e) => c.releasePointerCapture(e.pointerId), {
          once: true,
        }),
      );
      await page.mouse.move(b.x + b.width / 2 + 44, b.y + b.height / 2 - 10);
      const released = await orbitAngle();
      await page.mouse.move(b.x + b.width / 2 + 58, b.y + b.height / 2 - 20);
      await page.mouse.up();
      assert.equal(await orbitAngle(), released);
      assert.ok(!(await fit()));
      assert.notEqual(await field("Orbit (°)").inputValue(), before);
      await click("Undo");
      assert.equal(await field("Orbit (°)").inputValue(), before);
      await click("Redo");
      await drag(20, -10, true);
      const z = () => field("Z (m)").inputValue(),
        fov = () => field("Lens (°)").inputValue();
      const z1 = await z(),
        f1 = await fov();
      for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -40);
      await page.waitForTimeout(300);
      assert.equal(await z(), z1);
      assert.notEqual(await fov(), f1);
      await click("Undo");
      assert.equal(await fov(), f1);
      await click("Redo");
      const f2 = await fov();
      await number("Distance (m)", 0.52);
      assert.equal(await fov(), f2);
      assert.notEqual(await z(), z1);
      await overlay.press("Shift+ArrowLeft");
      await overlay.press("Backspace");
      await precision();
      await field("Follow").selectOption("rotation");
      await number("X (m)", 50);
      await click("Last valid view");
      assert.notEqual(await field("X (m)").inputValue(), "50");
      await page.getByText("Background crop", { exact: true }).click();
      await number("Zoom", 2);
      await number("Pan X", 0.2);
      await click("Done with crop");
      await click("Save as preset");
      await field("Preset name").fill("Portrait");
      await click("Save to My cameras");
      await click("Cancel");
      await click("Discard");
      assert.deepEqual((await state()).cameras[1].position, original.cameras[0].position);
      await click("Edit camera");
      await click("My cameras");
      await button("Use preset").waitFor();
      await page.screenshot({ path: prefix + "-library.png" });
      const downloaded = page.waitForEvent("download");
      await click("Export all");
      const file = await (await downloaded).path();
      await field("Import cameras JSON").setInputFiles(file);
      await click("Import cameras");
      await click("Delete");
      await click("Use preset");
      assert.ok(!(await fit()));
      await click("Undo");
      await click("Redo");
      const edited = await capture("portrait");
      const cid = edited.cameras[1].id;
      assert.equal((await props())[cid].follow, "rotation");
      assert.equal(edited.cameras[1].background.zoom, 2);
      await queue("portrait");
      await page.screenshot({ path: prefix + "-node.png" });
      const independent = await page.evaluate(
        ({ id, cid }) => {
          const n = app.graph.getNodeById(id),
            copy = n.clone();
          const lock = copy.properties.lfggCameraShots[cid];
          if (lock.follow !== "rotation") return false;
          lock.follow = "off";
          return n.properties.lfggCameraShots[cid].follow === "rotation";
        },
        { id, cid },
      );
      assert.ok(independent);
      console.log(prefix, "reload");
      await page.evaluate(() =>
        app.loadGraphData(JSON.parse(JSON.stringify(app.graph.serialize()))),
      );
      await page.locator(".lfgg-pose select").selectOption(cid);
      await click("Edit camera");
      assert.equal(await field("Follow").inputValue(), "rotation");
      await click("Save as preset");
      await field("Preset type").selectOption("exact");
      await field("Preset name").fill("World");
      await click("Save to My cameras");
      await click("Frame all");
      await click("My cameras");
      await click("World · Exact");
      await click("Use preset");
      assert.equal(await field("Follow").inputValue(), "off");
      await page.getByText("Background crop", { exact: true }).click();
      assert.equal(await field("Zoom").inputValue(), "2");
      await click("Done with crop");
      await click("Undo");
      await click("Undo");
      await click("Pose");
      await page.getByText("Placement", { exact: true }).click();
      await number("X (m)", 0.25);
      await click("Undo");
      await click("Redo");
      await click("Camera");
      assert.ok(
        Math.abs(+(await field("X (m)").inputValue()) - edited.cameras[1].position[0] - 0.25) <
          0.0001,
      );
      await click("Undo");
      await click("Apply");
      for (const [label, ratio, kind] of [
        ["square", "1:1", "Left hand"],
        ["landscape", "3:2", "Waist up"],
      ]) {
        await page.evaluate(
          ({ id, ratio }) => {
            const n = app.graph.getNodeById(id),
              w = n.widgets.find((w) => w.name === "aspect_ratio");
            w.value = ratio;
            w.callback?.(ratio);
          },
          { id, ratio },
        );
        await click("Edit camera");
        await click("Front");
        await click(kind);
        if (label === "landscape") await click("Three-quarter right");
        if (label === "square") {
          await page.setViewportSize({ width: 640, height: 840 });
          await page.waitForTimeout(200);
          await button("More…").focus();
          await page.keyboard.press("Tab");
          assert.ok(
            await field("Distance (m)").evaluate((el) => el === document.activeElement),
          );
          const inPanel = () =>
            page.evaluate(() => {
              const active = document.activeElement;
              const panel = active.closest("section").getBoundingClientRect();
              const group = active.closest(".lfgg-adjust") ?? active.closest("label") ?? active;
              const bounds = group.getBoundingClientRect();
              return bounds.top >= panel.top + 3 && bounds.bottom <= panel.bottom - 3;
            });
          assert.ok(await inPanel());
          await page.screenshot({ path: prefix + "-narrow.png" });
          const visibleFrame = await overlay.boundingBox();
          assert.ok(visibleFrame.y >= 0 && visibleFrame.height > 200);
          for (let i = 0; i < 3; i++) {
            await page.keyboard.press("Tab");
            assert.ok(await inPanel());
          }
          assert.deepEqual(await overlay.boundingBox(), visibleFrame);
          assert.ok(
            await page
              .locator(".lfgg-studio")
              .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
          );
          await page.setViewportSize({ width: 1440, height: 920 });
          await page.waitForTimeout(200);
        }
        await capture(label);
        await queue(label);
      }
      await page.evaluate((id) => {
        const n = app.graph.getNodeById(id),
          bg = LiteGraph.createNode("EmptyImage");
        app.graph.add(bg);
        bg.widgets.find((w) => w.name === "color").value = 0x2070bd;
        bg.connect(
          0,
          n,
          n.inputs.findIndex((i) => i.name === "background"),
        );
      }, id);
      await queue("composite");
      await click("Edit camera");
      await precision();
      await number("X (m)", 65);
      await field("Output").selectOption({ index: 0 });
      await click("Apply");
      await page.getByText(/Camera 2 misses every figure/).waitFor();
      await click("Frame all");
      await click("Cancel");
      await click("Discard");
      await page.evaluate((id) => {
        const n = app.graph.getNodeById(id),
          num = LiteGraph.createNode("PrimitiveInt");
        app.graph.add(num);
        num.connect(
          0,
          n,
          n.inputs.findIndex((i) => i.name === "long_side"),
        );
      }, id);
      await page
        .locator(".lfgg-pose")
        .getByText(/Linked size unresolved/)
        .waitFor();
      await click("Edit camera");
      await page
        .locator(".lfgg-view")
        .getByText(/Linked size unresolved/)
        .waitFor();
      await click("Cancel");
      console.log(prefix, "passed");
      await page.close();
    }
} finally {
  await browser.close();
}
