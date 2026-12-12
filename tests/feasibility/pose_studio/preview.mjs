import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(process.argv[2]);
const scene = JSON.parse(await readFile(resolve(root, "tests/fixtures/pose_studio/standing.json")));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/")
      return route.fulfill({
        contentType: "text/html",
        body: "<canvas width=512 height=512></canvas>",
      });
    if (!/^\/(preview|rig|mesh)\.(mjs|json)$/.test(url.pathname)) return route.abort();
    return route.fulfill({
      path: root + "/web/pose_studio" + url.pathname,
      contentType: url.pathname.endsWith("json") ? "application/json" : "text/javascript",
    });
  });
  await page.goto("https://trial.invalid");
  for (const name of ["standing", "overlap", "fingers", "stretched"]) {
    const test = structuredClone(scene);
    const p = test.figures[0];
    if (name === "overlap") {
      test.figures.push({ ...structuredClone(p), id: "rear", position: [0.115, 0, -0.28] });
      p.joints.leftShoulder = [-0.4, 0, 0, Math.sqrt(0.84)];
    }
    if (name === "fingers") {
      test.cameras[0].position = [0.274, 0.71, 0.49];
      test.cameras[0].fov = 30;
      p.joints.leftIndex1 = [0.5, 0, 0, Math.sqrt(0.75)];
    }
    if (name === "stretched") {
      p.lengths = {
        rightHip: 0.78,
        rightKnee: 1.18,
        leftShoulder: 1.25,
        leftElbow: 1.13,
        leftWrist: 1.2,
      };
      p.joints.leftElbow = [0, 0, 0.6, 0.8];
    }
    const png = await page.evaluate(
      async ({ scene, name }) => {
        const { draw } = await import("/preview.mjs");
        const model = await (await fetch("/rig.json")).json();
        const canvas = document.querySelector("canvas");
        canvas.width = name === "overlap" ? 640 : 512;
        canvas.height = name === "stretched" ? 580 : 512;
        draw(canvas, scene, scene.cameras[0], model);
        return canvas.toDataURL();
      },
      { scene: test, name },
    );
    assert.ok(png.startsWith("data:image/png;base64,"));
    await writeFile(name + "-webgl.png", Buffer.from(png.split(",")[1], "base64"));
    await writeFile(name + "-scene.json", JSON.stringify(test));
  }
} finally {
  await browser.close();
}
