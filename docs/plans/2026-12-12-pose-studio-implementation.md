# LFGG Pose Studio implementation plan

Use this plan with the [confirmed design](2026-12-12-pose-studio-design.md)
and the [project glossary](../../CONTEXT.md#posing). The baseline is
`c3764da`, reviewed on 2026-12-12. See the trial record below for progress.
Filenames, internal formats, library candidates and resource limits
below are engineering proposals to verify before freezing the public API.

| Stage | Usable result | Evidence required to finish |
| --- | --- | --- |
| Feasibility | Disposable trials of the hardest parts of all three stages | Working camera links, matching projections, local inference and an accuracy baseline |
| 1. Manual studio | Pose one to six figures, render one to eight stills, composite a shared background | Real graph reload, headless render, image comparisons and an img2img trial |
| 2. Single photo | Detect, select and edit people locally in the browser | Offline network audit, correct uncertainty labels and a portable saved scene |
| 3. Calibrated views | Reconstruct the group in physical units and inspect partial results | Both automatic 95th-percentile tests pass against known 3D references |

## Trial record, 2026-12-12

The [disposable probes](../../tests/feasibility/pose_studio/) are excluded
from the pack. No release qualification has been performed.

- **Camera wiring.** CPU ComfyUI v0.28.0 (frontend 1.45.21) and
  [v0.48.0](https://github.com/Comfy-Org/ComfyUI/releases/tag/v0.48.0)
  (1.61.13), legacy and Nodes 2.0, Chromium 151.0.7922.34.
  A red, B green, C blue, 64 × 48. After deleting B, both C consumers
  moved from index 4 to 3. Checked endpoint IDs, labels, prompt indices,
  decoded red/blue/blue pixels, refused wired deletion, 1 → 8 → 1,
  reload, undo/redo, clone and clipboard. Graph callbacks alone missed
  undo. Bracketing them with canvas change events worked. Separate API
  prompts confirmed missing camera 8 emitted an actionable WebSocket
  error and no image. Linked AC → CA silently changed slot 2 from red
  to blue in the unguarded prototype. The approved correction is in
  [ADR 0010](../adr/0010-preserve-pose-studio-camera-links.md).
- **Projection.** Two original articulated ellipsoid proxies with an
  overlapping reach, portrait, landscape, hand close-up and near clip,
  plus six figures at 1024². CPU NumPy vs Chromium WebGL2 SwiftShader
  gave 0 px maximum center difference, silhouette intersection over
  union 1, zero owner disagreements and ≤1/255 background ramp difference.
  Single-threaded CPU process, one/eight views including float32 output
  retention, 74/449 ms and 61,612/168,560 KiB peak RSS. Median of 15
  translated redraws with readback was 22.1 ms. These are proxy renderer
  timings. Full mesh, antialiasing, pointer events and queue overhead
  remain to be measured.
- **Inference.** The [MediaPipe API terms](https://developers.google.com/edge/mediapipe/legal/tos)
  describe outbound metrics. Tested standalone ONNX Runtime Web 1.31.1
  (MIT) WASM instead, with the [detector](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/person_detection_mediapipe)
  and [body landmark weights](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/pose_estimation_mediapipe)
  from OpenCV Zoo (Apache 2.0). Five runtime/model files total 32,474,712
  bytes. SHA-256 pins are in `offline.mjs`. The [public sprint photo](https://commons.wikimedia.org/wiki/File:Defense.gov_photo_essay_110517-F-3646G-224.jpg)
  yielded three proposals and three finite landmark arrays above the
  pose score threshold (0.5). Cold load 1,042 ms, inference 205 ms.
  Offline browser context recorded no unexpected requests. No detector
  accuracy, detailed hand, face or gaze qualification follows from this.
- **Metric feasibility.** Synthetic parallel pinholes recovered the
  proposed point within 10⁻¹² m. Isolated k1 = −0.2 recovered within
  10⁻⁶ m. Missing views, conflicting known identities, vertical mismatch,
  reversed disparity and tiny disparity were rejected. One and four
  pixels of disparity error at 3 m caused 1.51 and 6.12 cm depth error.
  Identity association, full lens model, fitted rig and both automatic
  accuracy tests remain open.
- **Evaluation data.** [CMU Panoptic](https://domedb.perception.cs.cmu.edu/)
  restricts use to research and prohibits commercial use.
  [Hi4D](https://github.com/yifeiyin04/Hi4D) requires an application and
  provides paired fitted SMPL joints. [ExPI](https://github.com/GUO-W/ExPI_toolbox)
  and [4D Association](https://github.com/zhangyux15/4d_association)
  need further rights, consent and joint-definition checks. No dataset
  was accepted, downloaded or used for scoring. Keep qualification pending.

## Implementation log, 2026-12-12

- **Feasibility follow-up.** With six proxy figures and native previews,
  prompt submission through history took 90/562 ms on the minimum host
  and 87/582 ms on current for one/eight 1024² cameras. The isolated
  camera trial rejected incompatible linked IDs with the declared
  layout. The stereo probe now rejects invisible observations and
  unsupported distortion. Adverse hand, face and gaze cases remain open.
- **Stage 1 in progress.** V1 scene, layout guard, CPU mesh renderer,
  WebGL editor and two-view workflow implemented. Tested production
  dragging, undo, draft cancellation, Apply, pins, finger presets,
  wired reload, labels, prompt indices, refused wired deletion and
  preserving both consumers on earlier-camera deletion with all four
  host/renderer combinations. Initial 512² standing comparison gave
  mean absolute normalized RGB difference 0.00122 and silhouette IoU
  0.99226. See the expanded production trials below.
- **Integration.** Development expectations omitted Output Gallery and
  three other existing nodes. Based the harness on 1.6.0 and added
  independent fixtures for the three IDs. Left release snapshots intact.
  Both hosts append temp to the supplied base. Current also enriches
  history with media properties and an input preview for LoadVideo.
  Updated the harness to recognize those specific forms. The intermediate
  archive passed validation, packaging (28 passed, 1 skipped), and CPU
  integration on each tag (53 passed, 1 skipped). See final checks below.
- **Stage 2 in progress.** A real offline Chromium run of the production
  capture worker selected five local toolkit files, verified their hashes
  and returned three proposals with 33 landmarks each. No unexpected
  requests or entries in local/session storage, IndexedDB or Cache Storage.
  A single-photo body lift uses estimated torso scale and a shared camera.
  The later seven-file run adds hand and face refinement.
- **Stage 3 in progress.** Added calibration parsing, distortion inversion,
  positive-depth and parallax checks, outlier rejection, provisional
  association, rig fitting and post-fit reprojection residuals. Synthetic
  tests cover reversal, ambiguity, a missing wrist and nearest-rank scoring.
  Thresholds are development guesses. No held-out accuracy claim.

### Production trials and remaining evidence

- **Rendering.** Joined the palm to the forearm and the foot to the
  shin. A close-up test reproduces and guards against the wrist shading
  discontinuity. Four full-mesh WebGL/CPU comparisons now cover standing,
  two overlapping figures, a curled finger and asymmetric limb lengths.
  Silhouette IoU ranged from 0.99319 to 0.99756. Normalized mean absolute
  RGB error ranged from 0.00112 to 0.00128. The overlap test compares
  visible surface ownership wherever the individual shades differ enough
  to distinguish them. The earlier six-figure mesh benchmark with all
  outputs retained took 0.95 s / 268,260 KiB for one 1024² view and
  7.43 s / 357,044 KiB for eight on a single CPU thread. These timings
  preceded the wrist and foot changes.
- **Real hosts.** On both versions, queued previews while the draft had
  an unapplied Reach pose. Both camera pixel hashes matched after loading
  the saved graph without the extension. Tested clone independence, lost
  WebGL context and fallback to native inputs. Light and dark inspection,
  640-pixel-wide layout, local guide, keyboard opening and Escape, and
  applying after a new scene link were exercised. The guide exposed a
  focus loss after rebuilding the controls. The dialog now restores
  focus and handles Escape even then. The latest editor uses one bend
  direction per target per figure.
- **img2img.** Local SD 1.5 influencer_v10.safetensors, 384², seed 48351,
  12 Euler steps, normal scheduler, CFG 6. A fixed sports illustration
  prompt requested covered athletes in blue tracksuits and gloves.
  Each trial used VAE Encode, KSampler, VAE Decode and Preview Image.
  The checkpoint and generated images are excluded from the pack. The
  temporary checkpoint copy was removed. These are visual observations
  from the earlier mesh. No setting reliably preserved all pose cues.

| Reference | Denoise 0.35 | Denoise 0.6 | Denoise 0.8 |
| --- | --- | --- | --- |
| Raised hand | Raised arm retained, gray surface cues, fingers lost | Arm lowered | Both arms lowered |
| Crossed arms | Bent elbows, forearms lost against chest | Hands at face | Arms spread |
| Two-person contact | Contact retained, strong mannequin appearance | Handshake retained with clothing | Raised contact, glowing artifact |
| Close hand | Finger layout retained, gray glove | Glove, distorted little finger | Entirely different two-person scene |

- **Offline imports.** The final [toolkit inventory](../../web/docs/LFGG_PoseStudio/en.md#optional-offline-photo-toolkit)
  adds OpenCV Zoo hand and 478-point face weights to the five-file trial.
  The seven-file worker returned three bodies and three face arrays on
  the public sprint fixture. The scene shows three prominent runners but
  misses smaller people in the background. The estimated foreground head
  can crop differently from the source. Inspect depth, body orientation
  and the camera before applying. Fingers, expression and iris direction
  use crop-local geometry with neutral fallbacks. No real hand swap,
  fine gaze, crowded six-person or facial quality qualification yet.
- **Reconstruction.** Two copies of the same photo triggered insufficient
  support and explicit single-view fallback on the current host. Tested
  wrong scale, swapped hip detections, three-ray least squares, clipped
  visibility, edited status, and five missing pairs for a lost sixth
  person. The matcher uses the view with most proposals as its anchor.
  People absent there may be missed. Calibration requires a proper
  rotation, distortion vector, actual oriented size, distinct centers
  and confirmed synchronization. Measured status means provisional
  geometric support. It is never a promise of centimeter accuracy.
  [MV3DHumans](https://cvssp.org/data/MV3DHumans/) is synthetic and
  noncommercial research only. No independently annotated, authorized
  1–6 person set is verified. Both held-out thresholds, protocol freeze,
  group/occlusion reports and assisted-vs-automatic comparison remain open.

### Verification checkpoint

- Ruff and Git whitespace checks passed. Python unit tests passed 678
  with 2 skips. All 15 frontend test modules passed, with 223 individual
  tests in the single-process run. Six standalone stereo checks passed.
- Ran Comfy node validate and pack against a disposable copy of the
  candidate so the existing local archive and Git index stayed intact.
  The archive suite passed 28 with one skip. Checked 24 packaged Pose
  Studio files byte for byte against the workspace. No toolkit binary,
  checkpoint or test photo was included.
- Repeated the archive integration suite after the final keyboard and
  multi-ray changes. Both v0.28.0 and v0.48.0 passed 53 with one skip
  per host, including two distinct 512² camera previews. Browser checks
  used Linux CPU hosts, Chromium and SwiftShader. Hardware GPU and other
  platform/browser coverage, accuracy qualification and release work
  remain outstanding.

## Standards

The initial trial review found two standards issues and one possible data
clump. Made refusal actionable, moved executable code out of the disposable
registration root and named projection inputs. Stage 1 had one medium
reload coverage issue and a duplicated-validator concern. Added production
reload assertions for both cameras and fan-out. Python and JS still share
fixtures rather than a generated schema. Capture review found incomplete
toolkit documentation (medium), a missing error-path test (low) and repeated
worker lifecycle code. Added setup, provenance, hashes, file limits and
storage behavior, plus cancellation and invalid toolkit trials. Both
worker types now use a bounded task helper. Forced worker timeout paths
still need separate browser coverage.

## Spec

The feasibility review flagged adverse capture cases, incomplete lens and
visibility checks and missing queue timing. The latter two now have
evidence. Stage 1 review found an unused persisted length field (high),
missing cross-render regression coverage (medium) and browser gaps (low).
Added deformation and regression probes above. Capture review identified
lost measurement provenance (high), undisclosed replacement conflicts and
incorrect status after correction (medium), and incomplete privacy proof
(low). Store only the optional constrained label and bounded derived joint
status in node properties. A checksum of solved joint positions flags
manual movement and affected spacing. Review lists fields that would
change and offers Skip per target. Corrected observations are marked
Edited. Real browser probes cover cancellation, digest failure, unchanged
draft before Apply, reload and zero disparity. A complete audit across
browser engines and host logging configurations remains open.

Review counts including heuristics across feasibility, manual and capture
are 8 Standards findings (highest medium, toolkit disclosure and restore
coverage) and 10 Spec findings (highest high, unused lengths and lost
measurement status). Both high findings have regression tests.

## Feasibility before the public contract

Start with four small experiments. Record versions, sample inputs, results,
resource use and failures. A failed photo experiment leaves manual editing
useful. It does not satisfy the corresponding photo milestone.

### Camera wiring

Use a disposable executable V1 node on the minimum and current hosts in
both frontends. Follow [ADR 0010](../adr/0010-preserve-pose-studio-camera-links.md).
Declare `width`, `height`, then `camera_1` through `camera_8`. Return a
ten-item tuple. Render only created cameras. For each unused backend
position test an [ExecutionBlocker](https://docs.comfy.org/custom-nodes/backend/lazy_evaluation)
with an actionable missing-camera message. An unused position must have
no effect on valid outputs. Prove this with an actual prompt and the
pack's minimum backend before relying on it.

Expose only the occupied prefix of camera slots in the enhanced UI. Map
each stable camera ID to its ordinal in the applied scene. Slot names
remain machine-stable, while labels use the user-facing camera names.
Keep the first two positions present for every camera count.

1. Create A, B and C with visibly different views. Wire A and C to separate
   previews and fan C out to another consumer. Rename C and change the
   preview selection. Inspect both prompt origin indices and actual images.
2. Delete unwired B. Snapshot links by camera ID and destination before
   changing the scene. Use supported graph operations to preserve C's
   consumers at its new position in the same undoable edit. Validate both
   endpoints. If this cannot be done, refuse the edit and retain the
   previous scene and wiring. Never manipulate global connectivity stores.
3. Try deleting wired C. It must stay intact. Exercise undo, redo, duplicate,
   copy/paste, graph reload, already-disconnected slots and 1 → 8 → 1 views.
   Ignore a restore callback with a null link until a real connection exists.
4. Inspect `/object_info`, workflow JSON, submitted API prompts and pixels.
   Test a missing frontend too. The native schema may expose reserved
   positions there. A consumer of one must receive an actionable error.

If the host cannot support this safely, stop that edit path and record the
specific incompatibility. Revisit the design before changing wire semantics
or raising the pack's compatibility floor.

### Projection and rendering

Build a tiny original rig with a reaching arm and a second, partially
occluded figure. Use the same rig parameters and camera fixtures in a
browser 3D preview and a headless CPU render. Test a close hand, overlapping
limbs, portrait and landscape views, near-plane clipping and the background
crop. Target agreement within one output pixel for projected landmarks on
an identical camera. Compare silhouettes and depth ordering separately
from lighting. Benchmark one and eight 1024-square views with six figures.
Record peak memory, frame time while dragging and queue time before
selecting geometry detail or adding a renderer dependency.

### Browser inference

Try a detector followed by per-person landmark refinement in a worker.
[MoveNet MultiPose](https://storage.googleapis.com/movenet/MoveNet.MultiPose%20Model%20Card.pdf)
is a candidate for six 2D person proposals.
[Holistic Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/holistic_landmarker?tab=Web)
is a candidate for body, hands and face features on each crop. Neither
step establishes metric spacing. Check crowded crops, a partially hidden
person, left and right hand swaps, small faces and looking sideways.

These candidates are unapproved. In particular, Google's
[MediaPipe terms](https://developers.google.com/edge/mediapipe/legal/tos)
describe outbound metrics and update requests. Reject any runtime that
attempts these calls. Evaluate local inference from separately licensed
weights if the packaged API cannot meet the offline boundary. Check code,
model and asset rights separately, along with hashes, browser compatibility
and the installed size. No third-party runtime or model belongs in the
base archive as part of this plan.

### Metric feasibility

First recover known landmarks projected through two synthetic cameras.
Introduce distortion, swapped people, occlusion, tiny baselines and noisy
pixels one at a time. Then try independent calibrated captures of one
person, an interacting pair and a group. Compare the raw triangulation and
the fitted rig against reference positions in the same frame. If fitting
erases the necessary body proportions, change the rig before locking its
format. Synthetic correspondences alone cannot qualify the detector.

## Stage 1. Manual studio

### 1. Define the scene and execution boundary

- Add tests in `tests/unit/test_pose_scene.py` and shared, synthetic fixtures
  under `tests/fixtures/pose_studio/`. Define parsing and validation in
  `lfgg_nodes/pose_scene.py`. Mirror acceptance and rejection cases in
  `tests/frontend/pose_scene.test.mjs`.
- Use a declared multiline `scene` string containing versioned JSON with
  an executable default. Include the rig revision, ordered figures and
  cameras, stable IDs, local joint rotations, root transforms, proportions,
  hand and face values, gaze targets, world pins, limit overrides, camera
  framing and per-camera background transforms. Save solved joint rotations
  so queueing never has to replay a drag or rerun inverse kinematics.
- Use one right-handed frame in meters, Y up, with local camera forward
  along negative Z. Specify normalized quaternion order, projection and
  rotation conventions in the shared fixtures. Reject duplicate keys or
  IDs, non-finite values, invalid rotations, missing references, excessive
  nesting, unknown revisions and out-of-range counts before allocating.
  Start with a 512 KiB UTF-8 scene cap and verify the largest valid fixture.
- Keep preview selection, inspection camera, editor draft, undo history,
  cached images and worker state transient. Store the optional relink label
  and compact measurement status as workflow-only metadata. Never serialize
  captures, raw landmarks, calibration files, file handles or absolute paths.
- In `lfgg_nodes/pose_studio.py`, reuse
  `DimensionsByAspectRatio.INPUT_TYPES()` and `calculate()` for the five
  sizing controls, followed by required `scene` and `camera_layout`
  strings and optional `background`. Apply keeps the ordered ID list
  synchronized. Reject mismatches before rendering even in API prompts.
  Register once in both root import paths and V1 mappings. Check the
  proposed ID `LFGG_PoseStudio`, display name, order and category in
  `tests/unit/test_contract.py`.
- Lock local editing of connected inputs. For a linked scene, keep the
  last declared layout and show that upstream values are unresolved.
  Test rejection of an incompatible camera order before allowing a scene
  link to control a wired graph. Recheck native edits and API execution
  without JavaScript. Missing presentation metadata must never change
  the rendered pixels.

### 2. Render the applied scene

- Keep the rig and renderer independent of ComfyUI in
  `lfgg_nodes/pose_rig.py` and `lfgg_nodes/pose_render.py`. Start with an
  original, license-cleared articulated mesh, skin weights and deformation
  targets shared with the preview. Include recognizable finger silhouettes,
  eyelids, brows, pupils, jaw, nose and ears. Load only pack-owned data,
  lazily, and retain no scene or tensors globally.
- Transform and skin once per scene. For each camera, project and clip
  geometry, depth-test surfaces across all figures, shade with a soft key
  and fill, and antialias edges. Use bounded tiles for color, coverage
  and depth. Respect cancellation between tiles and cameras. Preserve
  deliberate crops. Report a camera that misses every figure.
- Accept a single finite, normalized RGB background with batch size one.
  Preserve its device and supported floating dtype on outputs. With no
  background use CPU float32. Validate dimensions and bound source pixels
  before making a copy. Reject larger batches explicitly. Keep the source
  untouched and composite using fractional edge coverage.
- For each camera first scale to cover using the larger of the two
  output-to-source axis ratios. Multiply by zoom, initially 1. Place the
  crop using normalized horizontal and vertical offsets in the available
  excess, initially 0.5 each. With no excess the axis cannot pan. Recompute
  after size changes. Test distinct crops with an asymmetric source grid.
- Return a contiguous [ComfyUI image](https://docs.comfy.org/custom-nodes/backend/images_and_masks)
  of shape `[1,H,W,3]` in `[0,1]` per camera. Start with the composition
  node's limit of 16,777,216 total aligned output pixels, counting created
  cameras only. Eight 1024-square float32 images occupy 96 MiB. Reject an
  over-budget request before allocation and suggest a smaller long side.
  Bound geometry and intermediate allocations independently.
- Cover these cases with real tensors in `tests/unit/test_pose_render.py`.
  Check the exact budget boundary, invalid scenes and backgrounds,
  deterministic repeatability, device/dtype, distinct views and coverage
  at intersections. Verify that camera selection cannot change pixels.

### 3. Build the editor and qualify the workflow

- Use `web/pose_studio.js` as a thin [extension hook](https://docs.comfy.org/custom-nodes/js/javascript_hooks)
  scoped to this node. Keep state, solving and drawing in build-free
  modules under `web/pose_studio/`. Reuse `web/node_ui.mjs` and scoped
  styles. Start with a native dialog and native inputs for the large
  workspace. Update `DESIGN.md` and run its validator if introducing a
  shared interaction pattern.
- Install once for new and restored nodes. Keep display widgets out of
  serialization. Support manual node sizing, both host renderers, light
  and dark themes, keyboard operation, focus return and reduced motion.
  Use event-driven redraws. Dispose of graphics resources and listeners
  on removal. Preserve native widgets and applied data on preview failure.
- Implement root placement, selection, body presets, direct rotations and
  limb inverse kinematics first. Then implement world pins, finger chains,
  face controls, gaze and joint-limit overrides. Bound solver iterations
  and report the residual for unreachable pins. Test a crouch with planted
  feet, a shared handshake pin after a 90° orbit, a pinned fingertip and a
  gaze change without head movement. Duplicating a figure must produce
  fresh IDs and independent constraints.
- Add camera creation, naming, inspection, framing and per-camera background
  transforms. Apply scene changes and slot changes together. Cancel and
  failed validation must leave the previous graph untouched. Preserve the
  one-figure and one-camera minimums. Show clear capacity messages at the
  sixth figure and eighth camera when an addition would exceed the limit.
- Test these paths in `tests/frontend/pose_studio.test.mjs` and in real
  ComfyUI. Include a queue while the editor is open, configuration replay,
  clone independence, lost graphics context and stale connected inputs.
  Compare saved and reloaded renders with the extension disabled.

**Workflow trial.** Add `workflows/pose_studio.json` with two views routed
to separate native previews and no model dependency. Separately exercise
Pose Studio → VAE Encode → sampler → VAE Decode → Preview Image with a
compatible checkpoint and prompt. Hold the sampler seed and prompt fixed,
compare two poses and several denoise settings, and record which pose cues
and clay features survive. Include close fingers, crossing arms and a
two-person interaction. Record the tested model and settings with the
observations. There is no universal denoise recommendation.

## Stage 2. Single-photo import

Implement the optional toolkit interface in `web/pose_studio/capture.mjs`
and a dedicated worker. Follow [ADR 0009](../adr/0009-keep-pose-capture-in-the-browser.md).

1. Define a versioned adapter from local decoded pixels to bounded person
   proposals, image-space landmarks, confidence where available and feature
   estimates. Pin trusted local toolkit assets by version and digest. Never
   evaluate a script, model URL or file path supplied in a workflow. When
   the toolkit is missing, keep manual editing and rendering available and
   show the local setup instructions at the import action.
2. Let the user choose local still files in the browser. Start with JPEG
   and PNG, at most 32 MiB and 24 megapixels per view, eight views and
   128 MiB encoded per set. Validate headers, actual type and oriented
   dimensions, reject animation and malformed files, and decode one view
   at a time. Apply a bounded worker timeout and cancellation. Discard
   superseded replies, revoke object URLs and free frames on close.
3. Detect people, review the matches, fit a common estimated camera and
   lift the selected poses into the rig. Preserve left/right identity and
   undo crop transforms. Show a source overlay and front/side comparisons.
   Offer manual corrections and neutral defaults for unresolved body,
   hand, expression or gaze details. Preserve the existing draft on failure
   or no detections. Do not silently drop people when the scene is full.
4. **Add** preserves the selected group arrangement. **Replace** previews
   which figures will be removed and keeps unrelated figures and output
   cameras. **Refit** uses a reselected set and explicitly matched figures.
   Show conflicts with manual edits before replacing anything. Commit via
   Apply. Persist the optional short label only as workflow metadata.
5. Test `tests/frontend/pose_capture.test.mjs` with synthetic observations
   and exercise the actual worker in an offline browser. Inspect every
   network request, workflow, API prompt, browser store, log and execution
   result for source leakage. Block external traffic and verify that no
   attempts occur. Allow existing same-origin static asset loads and normal
   ComfyUI graph traffic. No new pack routes, uploads, analysis requests,
   file writes or capture cache. Verify that a saved scene on another
   machine produces the same render without local tools or files.

## Stage 3. Calibrated reconstruction

### Capture contract

Document a local `capture.json` with an example fixture consisting of at
least two views. Proposed version 1 fields follow the
[camera model](https://docs.opencv.org/4.x/d9/d0c/group__calib3d.html).

| Field | Meaning and validation |
| --- | --- |
| `version`, `units`, `views` | Version 1, meters or millimeters, two to eight views of the same pose. Convert to meters once. |
| `id`, `image`, `width`, `height` | Unique ID, unique relative name from the selected files and oriented pixel dimensions. Reject URLs, absolute paths, traversal, ambiguous matches and mismatched sizes. |
| `K`, `distortion` | Row-major 3×3 intrinsics in pixels with positive focal lengths. Support a pinhole with zero distortion or five coefficients in order `k1,k2,p1,p2,k3`. Reject unsupported lens models explicitly. |
| `R`, `t` | Proper orthonormal world-to-camera rotation and three-component translation in declared units. Camera axes are right, down and forward. Convert once to the editor convention. |

Validate finite numbers, keys, shapes and matrix conditioning in the browser.
Cap the manifest at 256 KiB. Use a shared right-handed world frame. Verify
calibration against the oriented capture dimensions before inference. Reject
repeated camera centers and degenerate baselines for measurement. Require
the user to confirm synchronization or an unchanged pose.

### Synthetic calibration example

Use this proposed manifest to check signs, scale and units before running
inference. The second camera is 0.6 m to the right of the first. Both face
the same way. For a world point `[0, 1, 0]` meters, applying
`camera = R × world + t` then projecting gives pixel `[640, 360]` on the
left and `[440, 360]` on the right. Recover the original point in meters.

```json
{
  "version": 1,
  "units": "m",
  "views": [
    {
      "id": "left",
      "image": "left.png",
      "width": 1280,
      "height": 720,
      "K": [[1000, 0, 640], [0, 1000, 360], [0, 0, 1]],
      "distortion": [0, 0, 0, 0, 0],
      "R": [[1, 0, 0], [0, -1, 0], [0, 0, -1]],
      "t": [0, 1, 3]
    },
    {
      "id": "right",
      "image": "right.png",
      "width": 1280,
      "height": 720,
      "K": [[1000, 0, 640], [0, 1000, 360], [0, 0, 1]],
      "distortion": [0, 0, 0, 0, 0],
      "R": [[1, 0, 0], [0, -1, 0], [0, 0, -1]],
      "t": [-0.6, 1, 3]
    }
  ]
}
```

### Fit and review

Implement the matching, triangulation and rig fit as pure functions in
`web/pose_studio/reconstruction.mjs`, executed off the UI thread. Add
`tests/frontend/pose_reconstruction.test.mjs` with known synthetic cameras.

- Associate people using cross-view geometry and skeleton agreement.
  Keep ambiguous matches open for review. Carry the same figure ID across
  views. Test a left/right swap, two people crossing and a missed person.
- Undistort points, triangulate from at least two independent rays and
  reject outliers. Tune confidence, baseline angle and reprojection
  thresholds on a development set, then freeze them before evaluating
  held-out data. Test wrong units, mirrored axes, behind-camera joints,
  nearly parallel rays, missing wrists and a third contradictory view.
- Fit proportions and rotations jointly with placement. Preserve measured
  scale and display residuals on the final rig. Mark insufficiently
  supported parts as estimated. Include per-joint status, view count,
  editable correspondence and a way to inspect distances between hips.
  Update status after reposing, changing proportions or moving a figure.
  Camera-only edits leave measurements unchanged.

### Automatic accuracy test

Use an independently annotated, consented evaluation set with known
calibration and joint locations. Cover 1–6 people, close contacts, different
depths and partial occlusion. Keep private inputs outside the repository.
Freeze trial selection, visibility masks, identity matching and reference
joint definitions in advance. Use synthetic fixtures for regression tests.

For each metric in the [accuracy contract](2026-12-12-pose-studio-design.md#accuracy-acceptance),
count eligible observations **N** and those with error at most 0.05 m
**P**. Require `N > 0` and `P ≥ ceil(0.95 × N)` independently for each
metric. This is the nearest-rank 95th-percentile test with misses ranked
above every finite error. An empty pair set cannot pass. Test 95/100 and
94/100 and a missing person in a six-person group, which loses five pairs.
Publish aggregate coverage, misses and error distributions by group size
and occlusion, plus the separate assisted result. If either automatic
threshold fails, leave measured reconstruction unqualified.

## Integration and completion

At each stage, add focused tests for every new validation and failure path.
Update `README.md` and `web/docs/LFGG_PoseStudio/en.md` only for shipped
behavior. Track any added dependencies in `pyproject.toml`. Review import
cost, local asset provenance and the pack's 5 MiB member and 10 MiB total
archive limits. Never bundle private photos, model caches or local paths.

- Update the archive inventory in `tests/package/test_archive.py` and the
  development manifest, workflows and preview assertions in
  `tests/integration/test_packed_comfyui.py` and `tests/integration/harness.py`.
- Run `python -m ruff check .`, `python -m pytest -q tests/unit`,
  `node --test tests/frontend/*.test.mjs`, `comfy node validate`,
  `comfy node pack` and `python -m pytest -q tests/package --archive node.zip`.
- Run `python -m pytest -q tests/integration --comfy-ref v0.28.0 --archive node.zip --device cpu`
  and repeat on the then-current supported stable host. Verify the minimum
  frontend 1.45.21 and current frontend, legacy and Nodes 2.0 rendering,
  startup, metadata, keyboard use, restored links and the actual camera
  images. Follow the [full qualification process](../../README.md#develop-and-qualify)
  for the remaining platform and device matrix.
- Record checks actually run, limitations and outstanding failures per
  stage. Refresh the context index after documentation changes. Leave
  existing release manifests untouched. Publication requires a separate
  release decision.
