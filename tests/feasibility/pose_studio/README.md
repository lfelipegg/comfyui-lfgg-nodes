# Pose Studio feasibility probes

Run from a disposable directory containing copies of these files. Use an
empty browser profile and isolated ComfyUI checkouts. The camera probe
clears the active graph, changes frontend settings, queues prompts and
uses the host clipboard. Never point it at a working session.

These are engineering experiments outside the shipped pack. See the
[trial record](../../../docs/plans/2026-12-12-pose-studio-implementation.md#trial-record-2026-12-12)
for results and limits. Tested with Python 3.12, NumPy, Pillow, aiohttp,
Node 24, Playwright 1.62 and its Chromium.

## Camera links

Copy only the camera_trial folder into custom_nodes of each test host.
Start each with its pinned requirements on loopback with CPU and partner
APIs disabled. Use different ports, for example 8291 and 8292.

```sh
python camera_prompt.py 8291
python camera_prompt.py 8292
node camera_graph.mjs 8291 8292
```

The API probe uses loopback object metadata, WebSocket events, prompt
submission, history and preview reads. Expect one blocked preview and
one deliberately rejected layout per host. Chromium also loads the local
frontend and writes queued-*.png and trial-*.png in the working directory.
ComfyUI writes its normal settings, database and temporary preview files.
The probe supports controlled edits on its own disposable graphs only.

## Projection and stereo

```sh
export OPENBLAS_NUM_THREADS=1
python camera_trial/trial_render.py
node browser_render.mjs
python projection.py
python camera_trial/trial_render.py 1
python camera_trial/trial_render.py 8
node stereo.test.mjs
```

The Linux CPU probe writes cases.json and *-cpu.png. The WebGL probe
writes per-case landmark JSON and diagnostic PNGs. Red identifies the
occluding figure. Green and blue encode shading or crop coordinates.
No network access is needed. The stereo trial assumes known identities,
parallel cameras and one distortion coefficient.

## Worker

Use the runtime and test asset sources linked in the trial record.
Place these files beside offline.mjs in the disposable directory.

- From the onnxruntime-web 1.31.1 npm distribution, copy dist/ort.wasm.min.mjs,
  dist/ort-wasm-simd-threaded.mjs and dist/ort-wasm-simd-threaded.wasm.
- From OpenCV Zoo at 48b10fa505aeb51fbd127fc60a5c660040e823b7, use the
  full person_detection_mediapipe_2023mar.onnx and
  pose_estimation_mediapipe_2023mar.onnx Git LFS objects.
- Use the original 3000 × 1906 sprint photograph by Christopher Griffin
  as sprint.jpg. Do not substitute personal captures.

Run `node offline.mjs`. It checks all five assets and the public photo
against SHA-256 pins. Playwright serves the allowlisted fixture bytes
from memory and blocks other requests. The worker returns aggregate
counts and timing. No model, photo, cache or generated result belongs
in the repository.

## Production probes

Install the candidate pack on the isolated hosts first. Use the same
disposable directory and browser setup as above. Set REPO to the checkout
root. The frontend probes intentionally change only the test graphs and
their settings. They use loopback graph, prompt, history and preview
requests. They write local diagnostic screenshots.

- Run `node articulation.mjs "$REPO" 8292` to load fourteen synthetic poses
  and a six-figure comparison in the real editor. It writes solved JSON,
  vertex buffers and four WebGL PNGs per scene, then times a six-figure drag
  including browser communication. In that directory run
  `PYTHONPATH="$REPO" python articulation_compare.py` with Torch to check
  vertex coordinates, silhouettes and pixel differences. Inspect each view
  as well. Both renderers can reproduce the same anatomical defect.
- Run `node cameras.mjs 8291 8292` then `python camera_compare.py 8291 8292`
  for both frontend modes, light and dark, keyboard and mouse edits, narrow
  layout, personal storage, JSON downloads, follow, reload and wired outputs.
  It checks inspection choices, named recovery, Fit history, lost pointer
  capture, text editing and keyboard focus through both slider groups.
  The probe uses loopback graph, prompt, history and preview requests and
  writes screenshots and PNGs locally. The comparator checks Front pixel
  identity, portrait, square hand and oblique landscape previews against the
  queued CPU images, and a separate connected background composite. Review
  the screenshots as well. Use fresh disposable profiles and graphs.
- Run `node studio.mjs 8291 8292` for real handle drags, undo, cancellation,
  applied camera edits, loaded wires, labels, prompt origins and fan-out.
- Run `node fallback.mjs 8291 8292` to queue while editing and compare two
  output pixel digests after reload with the extension disabled. It also
  checks clone independence and forced graphics loss. The applied shot has
  camera follow enabled and its personal preset is deleted before reload.
- Run `node preview.mjs "$REPO"` to serve pack modules from memory in a
  browser and save four synthetic scene JSON files and reference PNGs.
  Run `PYTHONPATH="$REPO" python compare.py` with Torch available in the
  same directory. Benchmark separately with trailing argument 1 or 8
  and OMP_NUM_THREADS and OPENBLAS_NUM_THREADS set to 1.
- Put the [seven production toolkit files](../../../web/docs/LFGG_PoseStudio/en.md#optional-offline-photo-toolkit)
  and the hash-checked public sprint.jpg in a disposable worker directory.
  Copy local_import.mjs there and run `node local_import.mjs "$REPO"`
  inside that directory. The probe serves only allowlisted pack modules.
  It checks proposal counts, face availability, request attempts, browser
  stores and console events in an offline context. It also reproduces the
  ComfyUI 0.28 connection policy with partner APIs disabled. The worker
  supplies verified WebAssembly bytes directly to the local runtime.
- From the parent of worker, run `node theme.mjs 8291` and repeat for
  8292. The public photo serves as a temporary local guide. Run
  `node import_graph.mjs 8291` and repeat for 8292 for end-to-end photo
  review including inspection. It also
  supplies the same public image twice under different names to force
  zero disparity and exercise explicit estimated fallback. This cannot
  measure reconstruction accuracy.
- The frontend reconstruction suite exercises accuracy.mjs with synthetic
  reference joints. The scorer expects reference visibility to be fixed
  independently, measured joint names supplied with final rig positions
  in meters, and associations flagged for known swaps or uncertainty.
  Qualification remains pending a suitable evaluation set.

### Template library

Copy the probes into a fresh disposable directory with Playwright available.
Run `node templates.mjs "$REPO"` there to render all built-ins, or append
zero-based start and exclusive end indices for a batch. Only local modules
are served. It writes four WebGL PNGs, solved JSON and a vertex buffer per
entry. Run `PYTHONPATH="$REPO" python articulation_compare.py --templates`
in that directory. The comparator checks all the vertex files present.
Inspect the views in addition to comparing the pixels.

On isolated loopback hosts with the complete archive installed, run
`node library.mjs 8291 8292`, `node studio.mjs 8291 8292` and
`node fallback.mjs 8291 8292`. These use disposable graphs, browser storage,
downloads, screenshots and local preview outputs. The library probe changes
the test host theme and renderer settings. The fallback probe queues an
applied library pose with another template still under review.

From the checkout root, run
`node tests/feasibility/pose_studio/template_fit.mjs` for the full library
or append a zero-based start and exclusive end. The probe prints one JSON
line per full arrangement and profile. It uses Fit to floor, the standing
fixture, Neutral, Slim, Broad, alternating Slim and Broad, and a fixture
with asymmetric limb lengths. `gaps` and `soles` are unrounded distances
in centimeters for hand contacts and automatic plants in cast order.
Warnings include surface gaps and potential overlaps. This probe needs no
host or network. Keep redirected results in the disposable directory.

The library probe checks 448 built-ins, searches for the second collection,
checks thumbnail reuse and times a jump to the end. The legacy runs also
import 448 personal copies and time three more opens. Heap samples are
coarse browser estimates. Use a fresh browser profile for each run.
