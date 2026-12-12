const MiB = 1024 * 1024;

function check(ok, message = "Malformed still image.") {
  if (!ok) throw Error(message);
}

export function inspectStill(bytes, mime) {
  check(
    bytes instanceof Uint8Array && bytes.byteLength >= 24 && bytes.byteLength <= 32 * MiB,
    "Choose a valid JPEG or PNG of at most 32 MiB.",
  );
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const png = view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a;
  const type = png ? "image/png" : "image/jpeg";
  check(!mime || type === mime, "Image type does not match its contents.");
  let width, height;
  if (png) {
    check(view.getUint32(8) === 13 && view.getUint32(12) === 0x49484452);
    width = view.getUint32(16);
    height = view.getUint32(20);
    let data = false,
      ended = false;
    for (let i = 8; i + 12 <= bytes.length;) {
      const size = view.getUint32(i),
        tag = view.getUint32(i + 4);
      check(i + size + 12 <= bytes.length);
      check(tag !== 0x6163544c, "Choose a still image. Animation is unsupported.");
      if (tag === 0x49444154) data = true;
      if (tag === 0x49454e44) {
        ended = size === 0 && i + 12 === bytes.length;
        break;
      }
      i += size + 12;
    }
    check(ended && data);
  } else {
    check(view.getUint16(0) === 0xffd8 && view.getUint16(bytes.length - 2) === 0xffd9);
    let scan = false;
    for (let i = 2; i + 4 < bytes.length;) {
      check(bytes[i++] === 255);
      while (bytes[i] === 255) i++;
      const marker = bytes[i++],
        size = view.getUint16(i);
      check(size >= 2 && i + size <= bytes.length - 2);
      if (marker === 0xda) {
        scan = true;
        break;
      }
      if ([0xc0, 0xc1, 0xc2].includes(marker)) {
        check(width === undefined && size >= 8);
        height = view.getUint16(i + 3);
        width = view.getUint16(i + 5);
      }
      i += size;
    }
    check(scan);
  }
  check(
    width > 0 && height > 0 && width * height <= 24000000,
    "Choose an image with at most 24 million pixels.",
  );
  return { width, height, type };
}

export async function decodeStill(file) {
  check(file.size <= 32 * MiB, "Each view must be at most 32 MiB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { width, height, type } = inspectStill(bytes, file.type);
  const frame = await createImageBitmap(new Blob([bytes], { type }), {
    imageOrientation: "from-image",
  });
  if (!(
    (frame.width === width && frame.height === height) ||
    (frame.width === height && frame.height === width)
  )) {
    frame.close();
    throw Error("Decoded dimensions differ from the header.");
  }
  return frame;
}
const assets = {
  "handpose_estimation_mediapipe_2023feb.onnx":
    "db0898ae717b76b075d9bf563af315b29562e11f8df5027a1ef07b02bef6d81c",
  "face_landmarker_Nx3x256x256.onnx":
    "111795f8703cdeb6d0c68a9f3cc966a0f23f8786bb00f4577a11f461fc4276ac",
  "ort.wasm.min.mjs": "c21d9c326d453a4a61398270c804d5979e118540597cb0c07f7b3d64e6098234",
  "ort-wasm-simd-threaded.mjs": "30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3",
  "ort-wasm-simd-threaded.wasm": "4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d",
  "person_detection_mediapipe_2023mar.onnx":
    "47fd5599d6fa17608f03e0eb0ae230baa6e597d7e8a2c8199fe00abea55a701f",
  "pose_estimation_mediapipe_2023mar.onnx":
    "9d89c599319a18fb7d2e28451a883476164543182bafca5f09eb2cf767ed2f3f",
};

export async function verifyToolkit(files) {
  const table = new Map(files.map((file) => [file.name, file]));
  check(
    files.length === 7 && Object.keys(assets).every((key) => table.has(key)),
    "Choose all seven local toolkit files listed in Pose Studio help.",
  );
  check(crypto.subtle, "Use localhost or HTTPS to verify toolkit files.");
  const trusted = {};
  for (const [name, digest] of Object.entries(assets)) {
    const file = table.get(name);
    check(file.size <= 20 * MiB, "Oversized toolkit file.");
    const bytes = await file.arrayBuffer();
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    check(
      [...hash].map((x) => x.toString(16).padStart(2, "0")).join("") === digest,
      "Toolkit digest mismatch for " + name + ". See Pose Studio help.",
    );
    trusted[name] = new Uint8Array(bytes);
  }
  return trusted;
}

export function validateSet(files) {
  check(files.length >= 1 && files.length <= 8, "Select one to eight still views.");
  check(
    files.reduce((sum, file) => sum + file.size, 0) <= 128 * MiB,
    "Choose at most 128 MiB of views.",
  );
  check(
    files.every((f) => f.size <= 32 * MiB),
    "Each still must be at most 32 MiB.",
  );
}

export function estimate(files, toolkit, signal, views) {
  validateSet(files);
  return task("capture", { files, toolkit, views }, signal);
}

export function solveGroup(payload, signal) {
  return task("solve", payload, signal);
}

function task(kind, payload, signal) {
  signal.throwIfAborted();
  const capture = kind === "capture";
  const worker = new Worker(
    new URL(capture ? "./capture_worker.mjs" : "./solve_worker.mjs", import.meta.url),
    { type: "module" },
  );
  let timer, cancel;
  return new Promise((resolve, reject) => {
    cancel = () => reject(Error("Import cancelled."));
    signal.addEventListener("abort", cancel, { once: true });
    worker.onerror = () =>
      reject(Error("Offline worker unavailable. Check browser support and toolkit files."));
    worker.onmessage = ({ data }) => (data.error ? reject(Error(data.error)) : resolve(data));
    timer = setTimeout(
      () => reject(Error("Capture timed out. Try fewer views.")),
      capture ? 60000 : 15000,
    );
    worker.postMessage(payload);
  }).finally(() => {
    signal.removeEventListener("abort", cancel);
    clearTimeout(timer);
    worker.terminate();
  });
}
