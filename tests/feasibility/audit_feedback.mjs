// Use only on a disposable host with audit_source.py and a fresh profile.
import { chromium } from "playwright";
import assert from "node:assert/strict";

const origin = "http://127.0.0.1:" + Number(process.argv[2]);
const browser = await chromium.launch();
try {
  for (const vue of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1480, height: 900 } });
    page.setDefaultTimeout(8000);
    page.on("pageerror", error => console.warn(error.message.slice(0, 120)));
    await page.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.goto(origin);
    await page.waitForFunction(() => window.app?.graph && window.LiteGraph?.registered_node_types?.LFGG_RoutingOrganizer);
    await page.waitForTimeout(1600);
    await page.keyboard.press("Escape");
    const button = name => page.getByRole("button", { name, exact: true });
    const focused = locator => locator.evaluate(el => el === document.activeElement);
    await page.evaluate(async vue => {
      await app.ui.settings.setSettingValue("Comfy.VueNodes.Enabled", vue);
      await app.ui.settings.setSettingValue("Comfy.ColorPalette", vue ? "light" : "dark");
      app.graph.clear();
      const add = (type, x) => {
        const node = LiteGraph.createNode(type);
        node.pos = [x, 120];
        app.graph.add(node);
        return node;
      };
      const source = add("PrimitiveInt", 30);
      source.widgets[0].value = Date.now() % 10000000;
      const routing = add("LFGG_RoutingOrganizer", 300);
      const inspect = add("LFGG_ValueInspector", 770);
      source.connect(0, routing, 0);
      routing.connect(0, inspect, 0);
    }, vue);
    await page.waitForTimeout(600);
    const actions = button("Channel actions");
    await actions.press("Enter");
    await button("Rename channel").press("Enter");
    const field = page.getByRole("textbox").and(page.locator(":not([aria-label='Batch Count'])")).last();
    await field.fill("Width");
    await field.press("Enter");
    await page.waitForTimeout(400);
    assert.ok(await focused(actions));
    const check = () => page.evaluate(async () => {
      const routing = app.graph.findNodesByType("LFGG_RoutingOrganizer")[0];
      const {output, workflow} = await app.graphToPrompt();
      const id = type => String(app.graph.findNodesByType(type)[0].id);
      return [
        workflow.nodes.find(n => String(n.id) === String(routing.id)).properties.lfgg_routing_channels[0].label,
        routing.inputs.length,
        output[routing.id] === undefined,
        output[id("LFGG_ValueInspector")].inputs.value,
        [id("PrimitiveInt"), 0],
      ];
    });
    const [label, count, virtual, actual, expected] = await check();
    assert.deepEqual([label, count, virtual, actual], ["Width", 2, true, expected]);
    await actions.press("Enter");
    await button("Add channel").press("Enter");
    await page.waitForTimeout(250);
    await actions.press("Enter");
    await page.getByLabel("Channel", {exact:true}).selectOption("1");
    await button("Remove channel").press("Enter");
    await page.waitForTimeout(250);
    assert.deepEqual(await check(), [label, count, virtual, actual, expected]);
    await page.evaluate(() => app.queuePrompt(0, 1));
    const copy = button("Copy report");
    await page.locator('[data-role="status"][data-state="current"]').waitFor();
    await copy.press("Enter");
    await page.locator('[data-role="status"]').filter({hasText: /Copied|Clipboard unavailable/}).waitFor();
    await page.evaluate(() => app.queuePrompt(0, 1));
    await page.waitForTimeout(450);
    await page.locator('[data-role="status"][data-state="current"]').waitFor();
    await page.evaluate(() => {
      const node = app.graph.findNodesByType("PrimitiveInt")[0];
      app.canvas.emitBeforeChange();
      app.graph.beforeChange(node);
      node.widgets[0].value += 1;
      node.widgets[0].callback?.(node.widgets[0].value);
      app.graph.afterChange(node);
      app.canvas.emitAfterChange();
    });
    await page.locator('[data-role="status"][data-state="stale"]').waitFor();
    console.log({vue, label, actual});
    await page.evaluate(() => {
      app.graph.clear();
      const node = LiteGraph.createNode("LFGG_PoseStudio");
      node.pos = [60, 80];
      app.graph.add(node);
    });
    await page.waitForTimeout(600);
    for (const width of [390, 640, 1080]) {
      await page.setViewportSize({width, height: 900});
      await page.evaluate(() => app.canvas.centerOnNode(app.graph.findNodesByType("LFGG_PoseStudio")[0]));
      await page.waitForTimeout(350);
      await button("Edit scene").press("Enter");
      const studio = page.getByRole("dialog", {name:"Pose Studio"});
      await studio.waitFor();
      await button("Add camera").press("Enter");
      await page.waitForTimeout(180);
      const budget = await page.getByLabel("Camera pixel budget").textContent();
      assert.match(budget, /× 2 .*16,777,216/);
      // Queue serialization must see the applied scene throughout editing.
      assert.equal(await page.evaluate(async () => {
        const pose = app.graph.findNodesByType("LFGG_PoseStudio")[0];
        return JSON.parse((await app.graphToPrompt()).output[pose.id].inputs.scene).cameras.length;
      }), 1);
      assert.ok(await studio.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      await page.keyboard.press("Escape");
      await button("Keep editing").waitFor();
      assert.ok(await focused(button("Keep editing")));
      await page.keyboard.press("Enter");
      await button("Undo").press("Enter");
      await page.keyboard.press("Escape");
      await studio.waitFor({state:"hidden"});
      assert.ok(await focused(button("Edit scene")));
      console.log({vue, width, budget});
    }
    await page.close();
  }
} finally {
  await browser.close();
}
