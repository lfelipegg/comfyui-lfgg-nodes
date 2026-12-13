// Run with a disposable ComfyUI origin. Supplies only synthetic skill entries.
import { chromium } from "playwright";
import assert from "node:assert/strict";

const origin = "http://127.0.0.1:" + Number(process.argv[2]);
const browser = await chromium.launch();
try {
  for (const vue of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1460, height: 1080 } });
    page.setDefaultTimeout(10000);
    await page.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.route("**/lfgg/v1/prompt-assistant/skills", route => route.fulfill({ json: {
      skills: Array.from({ length: 12 }, (_, i) => ({
        name: "sample" + i, available: true, root: "examples", skill_size: 50,
        files: [{ path: "notes.md", size: 30 }, { path: "required.md", linked: true, size: 20 }],
      })),
    } }));
    await page.goto(origin);
    await page.waitForFunction(() => window.app?.graph && window.LiteGraph?.registered_node_types?.LFGG_PromptAssistant);
    await page.waitForTimeout(1500);
    await page.keyboard.press("Escape");
    await page.evaluate(async vue => {
      await app.ui.settings.setSettingValue("Comfy.VueNodes.Enabled", vue);
      await app.ui.settings.setSettingValue("Comfy.ColorPalette", vue ? "dark" : "light");
      app.graph.clear();
      const add = (type, x) => {
        const node = LiteGraph.createNode(type);
        node.pos = [x, 70];
        app.graph.add(node);
        return node;
      };
      const load = add("LoadVideo", -450);
      load.widgets[0].value = "audit.mp4";
      load.connect(0, add("LFGG_VideoCutter", 160), 0);
      add("LFGG_PromptAssistant", 730);
    }, vue);
    const role = name => page.locator('[data-role="' + name + '"]');
    await page.waitForTimeout(650);
    await role("end-timecode").fill("1.5");
    await role("end-timecode").press("Tab");
    assert.equal(await role("end-timecode").inputValue(), "00:00:01.500");
    const height = () => page.evaluate(() => app.graph.findNodesByType("LFGG_VideoCutter")[0].size[1]);
    for (const width of [320, 490]) {
      await page.evaluate(w => {
        const n = app.graph.findNodesByType("LFGG_VideoCutter")[0];
        n.setSize([w, n.size[1]]);
      }, width);
      await page.waitForTimeout(350);
      const initial = await height();
      for (let i = 0; i < 3; i++) {
        await role("editor-disclosure").press("Enter");
        await page.waitForTimeout(220);
        const open = await height();
        await role("editor-disclosure").press("Enter");
        await page.waitForTimeout(250);
        const closed = await height();
        console.log({ vue, width, initial, open, closed });
        assert.ok(Math.abs(closed - initial) <= 4);
      }
    }
    await role("disclosure").press("Enter");
    const box = role("skill-toggle").nth(1);
    await box.press("Space");
    assert.ok(await box.evaluate(el => el.checked && document.activeElement === el));
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    assert.ok(await role("files-toggle").nth(1).evaluate(el => el.getAttribute("aria-expanded") === "true" && document.activeElement === el));
    await role("file-toggle").first().press("Space");
    assert.ok(await role("file-toggle").first().evaluate(el => el.checked && document.activeElement === el));
    assert.ok(await role("file-toggle").last().isDisabled());
    await page.close();
  }
} finally {
  await browser.close();
}
