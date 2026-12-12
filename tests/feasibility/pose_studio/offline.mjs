// Run in a disposable directory containing the verified assets and public test photo.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const assets = {
  "ort.wasm.min.mjs": "c21d9c326d453a4a61398270c804d5979e118540597cb0c07f7b3d64e6098234",
  "ort-wasm-simd-threaded.mjs": "30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3",
  "ort-wasm-simd-threaded.wasm": "4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d",
  "person_detection_mediapipe_2023mar.onnx":
    "47fd5599d6fa17608f03e0eb0ae230baa6e597d7e8a2c8199fe00abea55a701f",
  "pose_estimation_mediapipe_2023mar.onnx":
    "9d89c599319a18fb7d2e28451a883476164543182bafca5f09eb2cf767ed2f3f",
  "sprint.jpg": "5e49f458c6038e7a7e724b3f95386022648f49b4a232afb626f683478e9f3ac1",
};
const files = new Map();
for (const [name, expected] of Object.entries(assets)) {
  const data = await readFile(name);
  assert.equal(createHash("sha256").update(data).digest("hex"), expected);
  files.set(name, data);
}
files.set("worker.mjs", await readFile("worker.mjs"));
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const origin = "https://trial.invalid/";
  const unexpected = [];
  await context.route("**/*", (route) => {
    const req = route.request();
    const file = req.url().slice(origin.length);
    if (req.url() === origin)
      return route.fulfill({ contentType: "text/html", body: "<canvas></canvas>" });
    if (req.method() !== "GET" || !req.url().startsWith(origin) || !files.has(file)) {
      unexpected.push(new URL(req.url()).origin);
      return route.abort();
    }
    const contentType = file.endsWith("mjs")
      ? "text/javascript"
      : file.endsWith("wasm")
        ? "application/wasm"
        : "application/octet-stream";
    return route.fulfill({ body: files.get(file), contentType });
  });
  const page = await context.newPage();
  page.on("websocket", () => unexpected.push("websocket"));
  await page.goto(origin);
  await context.setOffline(true);
  const result = await page.evaluate(async () => {
    const photo = await createImageBitmap(await (await fetch("sprint.jpg")).blob());
    const worker = new Worker("worker.mjs", { type: "module" });
    try {
      return await new Promise((resolve, reject) => {
        setTimeout(() => reject(Error("Worker timeout")), 30000);
        worker.onmessage = (e) => resolve(e.data);
        worker.onerror = (e) => reject(Error(e.message));
        worker.postMessage(photo, [photo]);
      });
    } finally {
      worker.terminate();
    }
  });
  console.log(result, { unexpected });
  assert.deepEqual(unexpected, []);
  assert.ok(result.people >= 2 && result.refined >= 2);
} finally {
  await browser.close();
}
