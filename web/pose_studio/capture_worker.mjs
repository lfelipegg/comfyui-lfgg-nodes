import { decodeStill, verifyToolkit } from "./capture.mjs";

let ort;
function input(photo, x, y, side, detector, detail = "", angle = 0) {
  const size = detector || detail === "hand" ? 224 : 256;
  const nchw = detector || detail === "face";
  const ctx = new OffscreenCanvas(size, size).getContext("2d");
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-angle);
  ctx.scale(size / side, size / side);
  ctx.drawImage(photo, -x - side / 2, -y - side / 2);
  const pixels = ctx.getImageData(0, 0, size, size).data;
  const n = size * size;
  const values = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      const value = pixels[4 * i + c] / 255;
      if (nchw) values[c * n + i] = detector ? 2 * value - 1 : value;
      else values[3 * i + c] = value;
    }
  }
  return new ort.Tensor("float32", values, nchw ? [1, 3, size, size] : [1, size, size, 3]);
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
    if (people.length === 12) break;
  }
  return people;
}

const sigmoid = (x) => 1 / (1 + Math.exp(-x));

async function detect(photo, detector, refine, hand, face) {
  const { width, height } = photo;
  const side = Math.max(width, height),
    x = (width - side) / 2,
    y = (height - side) / 2;
  const detected = await detector.run({ "input_1:0": input(photo, x, y, side, true) });
  const boxes = proposals(detected["Identity_1:0"].data, detected["Identity:0"].data);
  const people = [];
  for (const { cx, cy, radius } of boxes) {
    const r = side * radius * 1.15;
    if (!(r > 2 && r < side * 3)) continue;
    const left = x + cx * side - r,
      top = y + cy * side - r,
      scale = (2 * r) / 256;
    const output = await refine.run({ input_1: input(photo, left, top, 2 * r, false) });
    const score = output.Identity_1.data[0],
      data = output.Identity.data;
    if (!(score >= 0.5 && score <= 1) || data.length !== 195 || !data.every(Number.isFinite))
      continue;
    const points = Array.from({ length: 33 }, (_, i) => {
      const [u, v, z, visibility, presence] = data.subarray(5 * i, 5 * i + 5);
      const px = left + scale * u,
        py = top + scale * v;
      const inside = px >= 0 && px < width && py >= 0 && py < height;
      return {
        x: px,
        y: py,
        z: z * scale,
        confidence: inside ? Math.min(sigmoid(visibility), sigmoid(presence)) : 0,
      };
    });
    people.push({ score, points, features: await details(photo, points, hand, face) });
  }
  return { width, height, people, saturated: boxes.length === 12 };
}

self.onmessage = async ({ data: { files, toolkit, views } }) => {
  const urls = [];
  try {
    const assets = await verifyToolkit(toolkit);
    function url(name) {
      const src = URL.createObjectURL(new Blob([assets[name]], { type: "text/javascript" }));
      urls.push(src);
      return src;
    }
    ort = await import(url("ort.wasm.min.mjs"));
    ort.env.wasm.numThreads = 1;
    // ComfyUI 0.28 in offline mode allows blob modules but blocks blob fetches.
    ort.env.wasm.wasmPaths = { mjs: url("ort-wasm-simd-threaded.mjs") };
    ort.env.wasm.wasmBinary = assets["ort-wasm-simd-threaded.wasm"];
    const load = (name) =>
      ort.InferenceSession.create(assets[name + "_mediapipe_2023mar.onnx"], {
        executionProviders: ["wasm"],
      });
    const detector = await load("person_detection"),
      refine = await load("pose_estimation");
    const hand = await ort.InferenceSession.create(
      assets["handpose_estimation_mediapipe_2023feb.onnx"],
      { executionProviders: ["wasm"] },
    );
    const face = await ort.InferenceSession.create(assets["face_landmarker_Nx3x256x256.onnx"], {
      executionProviders: ["wasm"],
    });
    const results = [];
    for (const [i, file] of files.entries()) {
      const photo = await decodeStill(file);
      try {
        if (views && (views[i].width !== photo.width || views[i].height !== photo.height))
          throw Error("Calibration dimensions differ from oriented pixels.");
        results.push(await detect(photo, detector, refine, hand, face));
      } finally {
        photo.close();
      }
    }
    self.postMessage({ version: 1, results });
  } catch (error) {
    const message = /^(Toolkit digest|Choose |Use localhost|Each view|Calibration dimensions)/.test(
      error.message,
    )
      ? error.message
      : "Could not analyze locally. Check the images, toolkit and browser support.";
    self.postMessage({ error: message });
  } finally {
    urls.forEach((src) => URL.revokeObjectURL(src));
  }
};

async function details(photo, points, hand, face) {
  const features = {};
  const [a, b] = [points[5], points[2]];
  const size = 4.4 * Math.hypot(b.x - a.x, b.y - a.y);
  if (size >= 64 && Math.min(a.confidence, b.confidence) > 0.55) {
    const crop = input(
      photo,
      (a.x + b.x - size) / 2,
      (a.y + b.y) / 2 - size * 0.4,
      size,
      false,
      "face",
      Math.atan2(b.y - a.y, b.x - a.x),
    );
    const output = await face.run({ input: crop });
    const confidence = sigmoid(output.score.data[0]);
    if (confidence > 0.85 && output.landmarks.data.every(Number.isFinite))
      features.face = { confidence, points: output.landmarks.data };
  }
  for (const [i, side] of ["left", "right"].entries()) {
    const wrist = points[15 + i],
      finger = points[19 + i],
      pinky = points[17 + i];
    const dx = (finger.x + pinky.x) / 2 - wrist.x,
      dy = (finger.y + pinky.y) / 2 - wrist.y;
    const size = 3.4 * Math.hypot(dx, dy);
    if (size < 48 || Math.min(wrist.confidence, finger.confidence, pinky.confidence) < 0.65)
      continue;
    const crop = input(
      photo,
      wrist.x + 0.7 * dx - size / 2,
      wrist.y + 0.7 * dy - size / 2,
      size,
      false,
      "hand",
      Math.atan2(dx, -dy),
    );
    const output = await hand.run({ input_1: crop });
    const confidence = output.Identity_1.data[0],
      points3d = output.Identity_3.data;
    if (confidence > 0.8 && points3d.every(Number.isFinite))
      features[side] = { confidence, points: points3d };
  }
  return features;
}
