import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage(),
    origin = "https://fixture.invalid/";
  const requests = [],
    unexpected = [];
  page.on("websocket", () => unexpected.push("websocket"));
  page.on("console", (msg) => unexpected.push(msg.type()));
  await context.route("**/*", async (route) => {
    const req = route.request(),
      path = req.url().slice(origin.length);
    if (
      !req.url().startsWith(origin) ||
      req.method() !== "GET" ||
      !/^((capture|capture_worker|reconstruction|rig|scene)\.mjs)?$/.test(path)
    ) {
      unexpected.push("unexpected request");
      return route.abort();
    }
    // ComfyUI 0.28 with partner APIs disabled permits blob scripts but no blob fetch.
    const headers = { "Content-Security-Policy": "connect-src 'self' data:" };
    if (!path)
      return route.fulfill({ headers, contentType: "text/html", body: "<input multiple type=file>" });
    requests.push(path);
    const data = await readFile(process.argv[2] + "/web/pose_studio/" + path).catch(() => null);
    if (!data) return route.abort();
    return route.fulfill({ headers, body: data, contentType: "text/javascript" });
  });
  await page.goto(origin);
  await context.setOffline(true);
  await page
    .locator("input")
    .setInputFiles([
      "sprint.jpg",
      "ort.wasm.min.mjs",
      "ort-wasm-simd-threaded.mjs",
      "ort-wasm-simd-threaded.wasm",
      "person_detection_mediapipe_2023mar.onnx",
      "pose_estimation_mediapipe_2023mar.onnx",
      "handpose_estimation_mediapipe_2023feb.onnx",
      "face_landmarker_Nx3x256x256.onnx",
    ]);
  const counts = await page.evaluate(async () => {
    const { estimate } = await import("./capture.mjs");
    const [photo, ...toolkit] = document.querySelector("input").files;
    const { results } = await estimate([photo], toolkit, new AbortController().signal);
    const { people, width, height } = results[0];
    return {
      features: people.filter((p) => p.features?.face).length,
      width,
      height,
      count: people.length,
      landmarks: people.map((p) => p.points.length),
      stored:
        localStorage.length +
        sessionStorage.length +
        (await indexedDB.databases()).length +
        (await caches.keys()).length,
    };
  });
  console.log({ counts, requests, unexpected });
  assert.deepEqual(unexpected, []);
  assert.ok(counts.features > 0);
  delete counts.features;
  assert.deepEqual(counts, {
    width: 3000,
    height: 1906,
    count: 3,
    landmarks: [33, 33, 33],
    stored: 0,
  });
} finally {
  await browser.close();
}
