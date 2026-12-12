import * as ort from "./ort.wasm.min.mjs";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL(".", import.meta.url).href;

function input(photo, x, y, side, detector) {
  const size = detector ? 224 : 256;
  const ctx = new OffscreenCanvas(size, size).getContext("2d");
  ctx.drawImage(photo, x, y, side, side, 0, 0, size, size);
  const pixels = ctx.getImageData(0, 0, size, size).data;
  const n = size * size;
  const values = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      const value = pixels[4 * i + c] / 255;
      if (detector) values[c * n + i] = 2 * value - 1;
      else values[3 * i + c] = value;
    }
  }
  return new ort.Tensor("float32", values, detector ? [1, 3, 224, 224] : [1, 256, 256, 3]);
}

function proposals(scores, boxes) {
  const candidates = [];
  let index = 0;
  for (const [grid, repeats] of [
    [28, 2],
    [14, 2],
    [7, 6],
  ]) {
    for (let y = 0; y < grid; y++)
      for (let x = 0; x < grid; x++) {
        for (let anchor = 0; anchor < repeats; anchor++, index++) {
          const score = scores[index];
          if (score < 0) continue;
          const offset = index * 12;
          const cx = (x + 0.5) / grid + boxes[offset + 4] / 224;
          const cy = (y + 0.5) / grid + boxes[offset + 5] / 224;
          const radius =
            Math.hypot(
              boxes[offset + 6] - boxes[offset + 4],
              boxes[offset + 7] - boxes[offset + 5],
            ) / 224;
          candidates.push({ cx, cy, radius, score });
        }
      }
  }
  const people = [];
  for (const box of candidates.sort((a, b) => b.score - a.score)) {
    if (people.every((p) => Math.hypot(p.cx - box.cx, p.cy - box.cy) > 0.35 * box.radius))
      people.push(box);
    if (people.length === 6) break;
  }
  return people;
}

self.onmessage = async ({ data: photo }) => {
  try {
    const start = performance.now();
    const load = (name) =>
      ort.InferenceSession.create(new URL(name + "_mediapipe_2023mar.onnx", import.meta.url).href, {
        executionProviders: ["wasm"],
      });
    const detector = await load("person_detection");
    const refine = await load("pose_estimation");
    const ready = performance.now();
    const side = Math.max(photo.width, photo.height);
    const x = (photo.width - side) / 2,
      y = (photo.height - side) / 2;
    const detected = await detector.run({ "input_1:0": input(photo, x, y, side, true) });
    const boxes = proposals(detected["Identity_1:0"].data, detected["Identity:0"].data);
    let refined = 0;
    for (const { cx, cy, radius } of boxes) {
      const r = side * radius * 1.15;
      const crop = input(photo, x + cx * side - r, y + cy * side - r, 2 * r, false);
      const output = await refine.run({ input_1: crop });
      if (
        output.Identity_1.data[0] >= 0.5 &&
        output.Identity.data.length === 195 &&
        output.Identity.data.every(Number.isFinite)
      )
        refined++;
    }
    self.postMessage({
      people: boxes.length,
      refined,
      loadMs: ready - start,
      runMs: performance.now() - ready,
    });
  } catch (error) {
    self.postMessage({ error: String(error) });
  } finally {
    photo.close();
  }
};
