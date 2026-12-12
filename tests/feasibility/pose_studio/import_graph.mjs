import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });
  page.setDefaultTimeout(10000);
  const origin = "http://127.0.0.1:" + Number(process.argv[2] ?? 8292);
  const unexpected = [];
  let reviewing = false;
  await page.route("**/*", (route) => {
    const r = route.request();
    if (new URL(r.url()).origin !== origin || (reviewing && r.method() !== "GET")) {
      if (reviewing) unexpected.push(r.method());
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(origin);
  await page.waitForFunction(
    () => window.app?.graph && window.LiteGraph?.registered_node_types?.LFGG_PoseStudio,
  );
  const id = await page.evaluate(() => {
    app.graph.clear();
    const node = LiteGraph.createNode("LFGG_PoseStudio");
    app.graph.add(node);
    return node.id;
  });
  const state = () =>
    page.evaluate(async (key) => {
      const { output } = await app.graphToPrompt();
      const saved = JSON.stringify(app.graph.serialize());
      if (/sprint\.jpg|data:image|\.onnx|blob:|landmarks|confidence/.test(saved))
        throw Error("Capture leakage");
      return output[key].inputs;
    }, id);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const original = await state();
  await button("Edit scene").click();
  await button("Import photos").click();
  reviewing = true;
  await page
    .getByLabel("Local toolkit")
    .setInputFiles(
      [
        "ort.wasm.min.mjs",
        "ort-wasm-simd-threaded.mjs",
        "ort-wasm-simd-threaded.wasm",
        "person_detection_mediapipe_2023mar.onnx",
        "pose_estimation_mediapipe_2023mar.onnx",
        "handpose_estimation_mediapipe_2023feb.onnx",
        "face_landmarker_Nx3x256x256.onnx",
      ].map((name) => "worker/" + name),
    );
  await page.getByLabel("Local photos").setInputFiles("worker/sprint.jpg");
  await page.getByLabel("Relink label").fill("Sprint");
  await button("Analyze locally").click();
  await button("Back").click();
  assert.deepEqual(await state(), original);
  await button("Import photos").click();
  const assets = [
    "ort.wasm.min.mjs",
    "ort-wasm-simd-threaded.mjs",
    "ort-wasm-simd-threaded.wasm",
    "person_detection_mediapipe_2023mar.onnx",
    "pose_estimation_mediapipe_2023mar.onnx",
    "handpose_estimation_mediapipe_2023feb.onnx",
    "face_landmarker_Nx3x256x256.onnx",
  ];
  await page.getByLabel("Local toolkit").setInputFiles(assets.map((name) => "worker/" + name));
  await page.getByLabel("Local photos").setInputFiles("worker/sprint.jpg");
  await page.getByLabel("Relink label").fill("Sprint");
  await button("Analyze locally").click();
  await page.getByText("Person 3", { exact: true }).waitFor();
  await page.screenshot({ path: "review.png" });
  await button("Use selected").click();
  await button("Use view for Front").waitFor();
  await button("Add camera").click();
  await button("Keep inspecting").click();
  await button("Return to Front").waitFor();
  assert.deepEqual(await state(), original);
  await button("Apply").click();
  const applied = await state();
  assert.equal(JSON.parse(applied.scene).figures.length, 4);
  assert.deepEqual(unexpected, []);
  reviewing = false;
  await page.evaluate(() =>
    app.loadGraphData(JSON.parse(JSON.stringify(app.graph.serialize()))),
  );
  assert.deepEqual(await state(), applied);
  const metadata = await page.evaluate((id) => {
    const { lfggMeasurements: m, lfggCaptureLabel: label } =
      app.graph.getNodeById(id).properties;
    return [label, m.length, m[0].joints.leftHip.state];
  }, id);
  assert.deepEqual(metadata, ["Sprint", 3, "Estimated"]);
  await button("Edit scene").click();
  await button("Import photos").click();
  const { readFile } = await import("node:fs/promises");
  const files = await Promise.all(
    assets.map(async (name) => ({
      name,
      mimeType: "application/octet-stream",
      buffer: name.endsWith(".wasm") ? Buffer.from("bad") : await readFile("worker/" + name),
    })),
  );
  await page.getByLabel("Local toolkit").setInputFiles(files);
  await page.getByLabel("Local photos").setInputFiles("worker/sprint.jpg");
  await button("Analyze locally").click();
  await page.getByText(/digest mismatch/).waitFor();
  assert.ok(await button("Use selected").isDisabled());
  await button("Back").click();
  await button("Cancel").click();
  assert.deepEqual(await state(), applied);
  await button("Edit scene").click();
  await button("Import photos").click();
  await page.getByLabel("Local toolkit").setInputFiles(assets.map((name) => "worker/" + name));
  const buffer = await readFile("worker/sprint.jpg");
  await page
    .getByLabel("Local photos")
    .setInputFiles(
      ["a.jpg", "b.jpg"].map((name) => ({ name, mimeType: "image/jpeg", buffer })),
    );
  const views = ["a", "b"].map((id, i) => ({
    id,
    image: id + ".jpg",
    width: 3000,
    height: 1906,
    K: [
      [2000, 0, 1500],
      [0, 2000, 953],
      [0, 0, 1],
    ],
    distortion: [0, 0, 0, 0, 0],
    R: [
      [1, 0, 0],
      [0, -1, 0],
      [0, 0, -1],
    ],
    t: [-0.6 * i, 1, 3],
  }));
  await page.getByLabel("Calibration").setInputFiles({
    name: "capture.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ version: 1, units: "m", views })),
  });
  await button("Analyze locally").click();
  await page.getByText(/confirm synchronization/).waitFor();
  await page.getByLabel("Same instant or unchanged pose").check();
  await button("Analyze locally").click();
  await page
    .getByText(/Insufficient hip support/)
    .first()
    .waitFor();
  await button("Estimate this view only").click();
  await page.getByText("Estimated", { exact: true }).waitFor();
  await button("Back").click();
  await button("Cancel").click();
  assert.deepEqual(await state(), applied);
  console.log(
    "Review, cancellation, privacy, Apply, reload, bad toolkit and zero-disparity fallback passed",
  );
} finally {
  await browser.close();
}
