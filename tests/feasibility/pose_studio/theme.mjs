import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch();
try {
  const origin = "http://127.0.0.1:" + Number(process.argv[2]);
  const page = await browser.newPage({
    viewport: { width: 1220, height: 860 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(12000);
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
  await page.goto(origin);
  await page.waitForFunction(
    () => window.app?.graph && window.LiteGraph?.registered_node_types?.LFGG_PoseStudio,
  );
  await page.waitForTimeout(1800);
  await page.keyboard.press("Escape");
  const id = await page.evaluate(async () => {
    await app.ui.settings.setSettingValue("Comfy.ColorPalette", "light");
    app.graph.clear();
    const node = LiteGraph.createNode("LFGG_PoseStudio");
    app.graph.add(node);
    return node.id;
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Edit scene").focus();
  await page.keyboard.press("Enter");
  const dialog = page.locator("dialog.lfgg-studio");
  await dialog.waitFor();
  await page
    .locator(".lfgg-studio section")
    .getByLabel("Edit", { exact: true })
    .selectOption("Background");
  await page.getByLabel("Local preview guide").setInputFiles("worker/sprint.jpg");
  await page.getByText("Local guide · preview only").waitFor();
  await page.screenshot({ path: "light.png" });
  await page.setViewportSize({ width: 640, height: 840 });
  await page.waitForTimeout(250);
  assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
  await page.screenshot({ path: "narrow.png" });
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  await page.setViewportSize({ width: 1220, height: 860 });
  await button("Edit scene").click();
  await button("Reach").click();
  const changed = await page.evaluate((id) => {
    const node = app.graph.getNodeById(id);
    const linked = LiteGraph.createNode("PrimitiveString");
    app.graph.add(linked);
    const slot = node.inputs.findIndex((i) => i.name === "scene");
    if (slot < 0) return node.inputs.map((i) => i.name);
    linked.connect(0, node, slot);
    return node.inputs[slot].link != null;
  }, id);
  assert.equal(changed, true);
  await button("Apply").click();
  await page.getByText(/The node changed/).waitFor();
  await button("Cancel").click();
  assert.ok(await button("Edit scene").isDisabled());
  console.log("Keyboard, theme, guide, narrow layout, linked scene invalidation passed");
} finally {
  await browser.close();
}
