// Run in a disposable directory with Playwright, as for preview.mjs.
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const root = resolve(process.argv[2]),
  base = root + "/web/pose_studio/";
const load = (name) => import(pathToFileURL(base + name + ".mjs"));
const { catalog } = await load("catalog"),
  { candidate, inspection, elevation } = await load("templates"),
  { loadScene } = await load("scene"),
  { geometry } = await load("preview");
const model = JSON.parse(await readFile(base + "rig.json"));
const initial = loadScene(
  await readFile(root + "/tests/fixtures/pose_studio/standing.json", "utf8"),
  "front",
);
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route("**/*", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/")
      return route.fulfill({ contentType: "text/html", body: "<canvas width=512 height=512></canvas>" });
    if (!/^\/(rig|preview|mesh)\.mjs$/.test(path)) return route.abort();
    return route.fulfill({ path: base + path.slice(1), contentType: "text/javascript" });
  });
  await page.goto("https://trial.invalid");
  const entries = catalog(model);
  for (const t of entries.slice(
    Number(process.argv[3] || 0),
    Number(process.argv[4] || entries.length),
  )) {
    const { scene, cast, warnings } = candidate(initial, t, model, { fit: true });
    console.log(t.id, ...warnings);
    const selection = t.partial ? Object.keys(t.roles[0].joints) : [];
    scene.cameras = [0, 90, 180, t.angle].map((a, i) => ({
      ...initial.cameras[0],
      id: "c" + i,
      ...inspection(cast, model, a, i === 3 ? elevation(t) : -4, selection),
    }));
    const views = await page.evaluate(
      async ({ scene, model }) => {
        const { draw } = await import("/preview.mjs"),
          canvas = document.querySelector("canvas");
        if (scene.figures.length >= 5) canvas.width = canvas.height = 768;
        else canvas.width = canvas.height = 512;
        return scene.cameras.map((c) => {
          draw(canvas, scene, c, model);
          return canvas.toDataURL();
        });
      },
      { scene, model },
    );
    for (const [i, url] of views.entries())
      await writeFile(t.id + "-c" + i + ".png", Buffer.from(url.split(",")[1], "base64"));
    await writeFile(t.id + ".json", JSON.stringify(scene));
    await writeFile(
      t.id + ".vertices",
      Buffer.concat(
        cast.map((p) => Buffer.from(geometry(p, model).data.filter((_, i) => i % 7 < 3).buffer)),
      ),
    );
  }
} finally {
  await browser.close();
}
