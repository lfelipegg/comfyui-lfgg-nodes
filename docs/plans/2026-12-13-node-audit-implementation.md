# LFGG node audit implementation plan

Proposed on 2026-12-13 against LFGG Nodes 1.6.0 at `29d5958`. Implementation and qualification evidence follows the checklist.

Use this plan to fix the 15 findings from the December 13 review and evaluate
seven groups of improvements. Finding numbers match the audit. Each item
includes a reproduction or acceptance check so the plan stands on its own.
The [README](../../README.md) defines current behavior, [DESIGN.md](../../DESIGN.md)
defines interactions, and [pyproject.toml](../../pyproject.toml) defines the
compatibility floors. Check those files again when starting implementation.

## Delivery order

| Phase | Scope | Completion criterion |
| --- | --- | --- |
| 1. Protect workflow inputs and output | High 01–05 | Repeated runs are stable, wiring preserves edits, masks match transparency and empty loaders pass through. |
| 2. Restore reliable execution | Medium 06–08, low 13–15 | Cache reuse, BF16, file replacement, filtering and regex boundaries have regression coverage. |
| 3. Make controls reflect execution | Medium 09–12 | Visible controls agree with the prompt, keyboard focus holds and compact mode recovers its height. |
| 4. Add workflow feedback and safeguards | U1–U7 | Each change passes its own usability and compatibility checks. Keep routing reordering separate. |

Start with **01 and 02 together**. They share the crop editor's connection
and execution handlers. Follow with 03, 04 and 05 in separate changes.
Keep 06 and 13 together in the loader, and 14 and 15 together in regex
replacement. Video controls depend on 04. Other independent fixes can be
reviewed as soon as their tests pass. Qualify phases 1–3 as a bug-fix
candidate before adding features. A feature delay should never hold up
a verified correctness fix.

For each change, capture a failing case first, implement the smallest fix,
then run the focused suite and record the result. Keep the node IDs, socket
names and order, widget positions in saved workflows, defaults, lazy
evaluation and standard-widget fallback compatible. Keep temporary UI state
out of executable prompts. Use existing dependencies and node-local hooks.

## Phase 1 · Protect workflow inputs and output

### Load and Crop Image

Work in `web/crop_editor.mjs`, `lfgg_nodes/load_and_crop_image.py`,
`tests/frontend/crop_editor.test.mjs` and `tests/unit/test_load_and_crop_image.py`.

- [x] **01 · Stop the ratio changing on the second run.** Keep authored
  ratios in their widgets. Apply the backend's reduced ratio only to the
  resolved preview and frame. Update the existing execution test that expects
  the widgets to be overwritten. On a 400 × 200 source, link width 16 and
  set local height 12. Both runs must keep height 12 and return 264 × 198
  at (68, 1). The second run previously returned 400 × 75. Reverse the linked
  axis, then test both linked, neither linked, a reroute, an unresolved
  computed ratio and execution while the image loads.
- [x] **02 · Preserve the frame when wiring outputs.** Ignore downstream
  connection changes and restore callbacks that replay unchanged inputs.
  Invalidate the resolved state when the source, effective ratio or unresolved
  upstream source actually changes. On the same image set a 100 × 100
  square at (24, 12). Attach two consumers, disconnect each and reload.
  Check the four crop fields in the editor, workflow and prompt throughout.
  Changing to a genuinely different ratio must still initialize the new frame.
- [x] **03 · Decode PNG transparency.** Check both explicit alpha and PNG
  transparency metadata. Derive inverted alpha from the oriented, cropped
  region. Compare indexed, RGB color-key and RGBA fixtures with the same
  transparent and opaque pixels. Expect mask values `[1, 0]`. Include partial
  palette alpha, an opaque source, EXIF rotation and an offset crop. Preserve
  RGB values, tensor shapes, pixel limits and the existing confined file read.

### Video Cutter

- [x] **04 · Keep the saved boundary behind a link.** In `web/video_cutter.mjs`
  separate the selection shown by the player from each local time and frame
  value. Check all four links independently before writing any widget,
  including during mode changes. Disable the matching Set action and guard
  its shortcut. Preserve inclusive frame ends, exclusive time ends and the
  `-1` end sentinel.
  In `tests/frontend/video_cutter.test.mjs`, save Start at 1 s, link 0.5 s,
  run, edit only End to 1.5 s, save and reload, then disconnect Start.
  The next prompt must use 1 s. Repeat with each boundary, inactive links,
  both boundaries linked, a mode switch and an unavailable preview.

### Power LoRA Loader (Folder)

- [x] **05 · Keep empty and missing picker states executable.** In
  `web/power_lora_loader.mjs` distinguish the displayed folder, valid prompt
  choices and enabled rows. Disable Add when no choice exists. Use the
  backend's `<no LoRAs found>` option for an empty catalog. For a removed
  folder retain the saved missing label and emit valid catalog defaults
  only in the prompt. Never add a row or substitute a missing active file.
  Keep the required combos in `lfgg_nodes/power_lora_loader_folder.py`.
  Extend `tests/frontend/power_lora_loader.test.mjs` and
  `tests/unit/test_power_lora_loader_folder.py`. Compare workflow JSON with
  the generated prompt and validate against actual host choices. Exercise
  empty, disabled-only and ordered enabled rows, catalog refresh and a
  missing enabled file. Prove zero rows return the original MODEL and CLIP
  objects with valid test inputs. A rejected upstream checkpoint cannot
  establish successful pass-through.

**Phase exit.** Repeat 01, 02, 04 and 05 in both renderers on a disposable
host. Capture the actual queued inputs and outcomes. Let the host deliver
execution callbacks normally, including on the second run. The audit used
manual replay of real responses for some linked controls. Cover that gap
before closing these items.

## Phase 2 · Restore reliable execution

- [x] **06 · Reuse an unchanged crop.** In `lfgg_nodes/load_and_crop_image.py`
  let `IS_CHANGED` accept the other execution inputs and retain the confined
  content hash. Keep normal graph invalidation for ratio and frame changes.
  Add a full-keyword call in `tests/unit/test_load_and_crop_image.py`. In
  `tests/integration/harness.py` and `tests/integration/test_packed_comfyui.py`
  run a fixed crop → Preview Image twice on a cache-enabled host. Verify a
  second-run cache hit for the crop and preview with no unexpected-keyword
  warning. Change one coordinate, then replace the source bytes at the same
  path. Each must invalidate the result. Use a disposable fixture so this
  check cannot alter the six packaged workflow expectations.
- [x] **13 · Filter the still-image picker.** In the same loader use the
  host's supported image extensions to filter choices cheaply. Keep the
  containment, decode, pixel and single-frame checks at execution. Include
  nested files, uppercase suffixes, video, spoofed PNGs and symlink escapes.
  Verify a missing saved selection stays visible without a silent substitute.
- [x] **07 · Support BF16 Lanczos.** In `lfgg_nodes/image_dimensions.py`
  convert only the BF16 Lanczos resampling input to FP32 and restore the
  original dtype and device. Retain the unchanged-size fast path. Extend
  `tests/unit/test_image_dimensions.py` with real tensors and check the real
  host helper as well. A batch `[2, 32, 64, 3]` at cap 32 and alignment 8
  must yield `[2, 16, 32, 3]`, consistent with FP32 rounded to BF16.
  Cover one and four channels, other methods, CPU and available CUDA devices.
- [x] **08 · Refresh overwritten gallery media.** In `web/output_gallery.mjs`
  reuse the existing `sameItem` metadata comparison alongside the relative
  key. Update the caption and version the native media URL when the selected
  file changes. Preserve the element, playhead, pause state and volume when
  unchanged. Extend `tests/frontend/output_gallery.test.mjs`. Overwrite a
  selected 600 × 1600 PNG with a 400 × 200 PNG, refresh and check decoded
  dimensions and size. Cover a changed timestamp alone, unchanged video and
  a removed selection. Equal path, size, timestamp and type cannot establish
  a byte change without additional file reads. Keep the viewer metadata-only.
- [x] **14 · Normalize unknown regex groups.** In `lfgg_nodes/string_replace.py`
  handle the missing named group error during replacement validation.
  In `tests/unit/test_string_replace.py` use `(a)` with `\g<missing>` and
  both matching and nonmatching text. Expect an actionable `StringReplaceError`.
  Retain correct named and numeric references.
- [x] **15 · Count expanded regex bytes.** In the same files count escaped
  literals by their expanded UTF-8 length while bounding capture expansion
  before allocation. Keep the final byte check. Replace the final `b` in
  `"a" * 1_048_575 + "b"` with the regex escape `\n`. Accept exactly
  1,048,576 bytes. Compare with Python substitution on bounded examples for
  escaped slashes, octal escapes, multibyte text and repeated groups. Reject
  a result one byte over the limit and prove oversized captures fail early.

## Phase 3 · Make controls reflect execution

Pair each module below with its matching `tests/frontend/*.test.mjs` suite.
Run the video cases after 04. Test the rendered controls as well as the
serialized values.

- [x] **09 · Give immediate time-entry feedback.** In `web/video_cutter.mjs`
  accept nonnegative decimal seconds as well as the existing timecode form.
  On commit show the effective frame-aligned time. For invalid, blank,
  reversed or out-of-range input, retain the previous selection, restore its
  value and announce the error with a valid example. Check Tab and Enter on
  both ends, frame fields, linked controls and the source-end sentinel.
  On a two-second, 30 fps clip, typing `1.5` in End must replace the old
  `-1` with 1.5 and show `00:00:01.500` in the field and summary.
- [x] **12 · Recover compact video height.** Replace the stretched root
  measurement with visible child bounds, following `web/output_gallery.mjs`
  and the existing ownership rules in `web/editor_view.mjs`. Round to the
  design grid, refit only when content changes and preserve manual sizing.
  Repeat three open/close cycles at narrow and wide widths, with and without
  metadata. Verify the original automatic height returns within one grid
  step, no clip reload occurs and manual enlargement survives reload.
- [x] **10 · Lock linked template insertion.** In `web/prompt_composer.mjs`
  identify the upstream-controlled template. Disable both insertion actions,
  dismiss pending pickers and guard delayed selection callbacks. Connect
  while a style picker is open, try a wildcard, queue and disconnect. The
  link must remain the prompt source and the original local template must
  return unchanged. Verify insertion works again after disconnecting.
- [x] **11 · Preserve skill-list focus.** In `web/prompt_assistant.mjs`
  update rows in place where practical. When replacing rows, retain scroll
  position and restore focus by skill, reference path and control role.
  Choose a nearby available control if a row disappears. Verify Space on
  consecutive skills, Enter on references, Tab order, linked required
  references, filtering and refresh in a real browser.

**Phase exit.** Re-run all 15 reproductions and the candidate checks below.
Keep results for the exact tested archive separate from the original audit.

## Phase 4 · Add workflow feedback and safeguards

These are proposed product changes. Start with U3 after 05 and U4 after 11
for small, independent improvements. Implement U1 before the pixel readout
in U2. U5, U6 and U7 can be reviewed independently. Extend the corresponding
frontend tests for each change.

- [x] **U1 · Sizing and composition.** Keep the requested-ratio graphic
  and add a distinct aligned output caption in `web/ratio_preview.mjs`.
  Use fixtures from `lfgg_nodes/sizing.py` to check long-side and megapixel
  rules, alignment, tie-breaks and impossible budgets. Reuse the local
  calculation in `web/pose_studio/node.mjs` where its results agree.
  Cache by inputs instead of recalculating every draw. Show the batch total
  against 16,777,216 pixels in Composition. For linked or image-derived
  sizes, show that execution is needed, then show the last resolved size
  when available. If required, add a small UI-only dimensions message at
  the V1 adapter boundary with tests for unchanged result tuples and
  caching. Never force execution for a preview. Verify the image long-side
  example 4096 × 2160, cap 1024, alignment 8 → 880 × 464.
- [x] **U2 · Pose Studio.** Limit changes to unsaved draft protection and
  camera budget feedback. In `web/pose_studio/editor.mjs` and
  `web/pose_studio/controls.mjs`,
  let Escape close a nested menu or dialog first. If dismissing a changed
  scene, offer Keep editing and Discard with focus on Keep editing. A clean
  scene or undo back to the applied state exits directly. Leave immediately
  saved library entries intact. Show aligned width × height × created cameras
  against 16,777,216 before Apply, marking linked estimates clearly. Test
  under, at and above the cap, narrow and wide layouts, cancel, undo,
  keyboard return, queue during editing and camera link persistence.
  Follow the [camera link decision](../adr/0010-preserve-pose-studio-camera-links.md)
  and [production probes](../../tests/feasibility/pose_studio/README.md#production-probes).
  Keep the existing camera navigation and inspection work intact.
- [x] **U3 · LoRA strengths.** In `web/power_lora_loader.mjs` count rows
  whose CLIP and model strengths differ before combining them. For an
  explicit user toggle, warn how many will change and allow cancellation.
  Cancel must preserve all values and the separate setting. Confirm must
  retain today's merge rule. Test equal and mixed strengths, disabled rows,
  undo and workflow restore. Loading a workflow must never open a dialog.
- [x] **U4 · Prompt Assistant memory policy.** Align the tooltip in
  `lfgg_nodes/prompt_assistant.py`, the picker in `web/prompt_assistant.mjs`
  and the node help. Explain that `share` with `server default` can unload
  every loaded router model. Show the narrower effect of an explicit model
  and distinguish single-model mode. Recommend an explicit model on shared
  servers. Check all policy and model combinations
  with `tests/unit/test_prompt_assistant_vram.py` and frontend tests.
  Preserve the existing unload behavior and avoid new server requests.
- [x] **U5 · Save Image Dynamic.** Add a read-only, non-serialized relative
  destination preview using the existing frontend extension pattern.
  Compare preview examples to `lfgg_nodes/save_image_dynamic.py` and
  `tests/unit/test_save_image_dynamic.py`. Show `unknown_model` when missing,
  an unresolved token when connected, and placeholders for unknown dimensions,
  server time, batch and the collision-safe counter. Show metadata as
  requested or off, including the possible server override. Test automatic
  counter suffixes, repeated PNG extensions, invalid paths and native fallback.
  Never probe the filesystem, reserve a filename or expose the output root.
  Add a frontend test and include any new assets in the package inventory.
- [x] **U6 · Switches and String Join.** In `web/switches.mjs` identify
  the locally selected Boolean or Index branch with text and a visual cue.
  Warn if it is absent. Identify a linked selector as upstream-controlled.
  Preserve backend validation and lazy execution. In `web/string_join.mjs`
  label an available trailing socket without changing its name or treating
  an empty string as absent. Verify new nodes, restore callbacks with null
  links, disconnected interior slots, the 32-slot limit, types and fan-out.
- [x] **U7 · Value Inspector and Routing Organizer.** In
  `web/value_inspector.mjs` add a keyboard-operable Copy report action for
  the displayed, bounded and redacted text. Keep manual selection available
  if clipboard access fails. Extend the existing pending and failed states
  to mark an earlier report stale on a confirmed input or upstream value
  change. Check reconnection, unrelated graph moves, cached results, empty
  reports and reload. In `web/routing_organizer.mjs` expose the existing
  Add, Rename and Remove actions through a discoverable keyboard-accessible
  menu with focus return. Verify both renderers, label persistence, safe
  splicing and no execution entry in the prompt.

### Separate routing decision

The [current contract](../../README.md#nodes) explicitly excludes channel
reordering. The keyboard menu above can ship independently. For the audit's
Move up and Move down suggestion, first prototype the operation on a
disposable graph according to the [virtual routing decision](../adr/0002-use-a-virtual-routing-organizer.md).
Move each input/output pair, label, propagated type and all links together.
Require reversible changes, intact fan-out, exact bypass after deleting the
organizer, unchanged prompt destinations and a successful reload on both
renderers. If those checks and the proposed contract change are accepted,
document the behavior and add the commands in a separate change. Otherwise
keep channel order fixed and record the failing case.

## Verification and handoff

1. **Per change.** Keep a runnable regression for each changed behavior.
   Compare pre-change and post-change workflow JSON and generated prompts.
   Check a fresh node, an older workflow, clone, save and reload. For
   dynamic slots also verify package, display name, category, title migration,
   labels, links and unchanged disconnected slot counts.
2. **Browser checks.** Use disposable graphs, synthetic media and isolated
   profiles. Run classic and Nodes 2.0 in light and dark themes. Check narrow
   and wide nodes, keyboard-only interaction, visible focus, manual resizing
   and native fallbacks. Include 390, 640 and 1080 pixel editor widths for
   Pose Studio. Keep reproducible browser steps or probes alongside the
   tests. Record host and frontend versions and any unavailable checks.
3. **Documentation.** Update the README and relevant `web/docs` help with
   each user-visible behavior. If a shared interaction or token changes,
   update DESIGN.md and run the available design-md structural validator.
   Update `tests/package/test_archive.py` for new shipped files. Re-ingest
   the context index after meaningful Markdown changes.
4. **Candidate checks.** Run the following in the development environment.
   Pack in an isolated working copy to avoid replacing any existing archive.

   ```sh
   node --test tests/frontend/*.test.mjs
   python -m ruff check .
   python -m pytest -q tests/unit
   comfy node validate
   comfy node pack
   python -m pytest -q tests/package --archive node.zip
   python -m pytest -q tests/integration --comfy-ref v0.28.0 --archive node.zip --device cpu
   ```

5. **Before release.** Recheck current pinned versions against the
   [qualification instructions](../../README.md#develop-and-qualify).
   Repeat packed checks on the current supported stable host. Inspect
   `/object_info` for all 22 nodes and exercise each affected family
   beyond the six tracked workflows. Record results, skips and remaining
   risks for Linux, Windows, CPU and CUDA. Only claim live model or router
   coverage when actually exercised in an isolated environment. Keep the
   approved release manifests untouched. Versioning and publication are
   separate release decisions.

## Implementation evidence · 2026-12-13

**Phase 1** · Reproduced reduced ratio widget writes, consumer resets, ignored
PNG transparency, linked mark writes and invalid combo prompts. After fixes,
36 crop, 23 video and 26 LoRA frontend tests and 82 loader unit tests passed.
On isolated Linux CPU ComfyUI v0.48.2 with frontend 1.61.13, classic dark and
Nodes 2.0 light, two normal queues per renderer sent linked width, height 12,
then the resolved crop (68, 1, 264, 198). Both returned that rectangle.
After fan-out, removal and reload the square remained (24, 12, 100, 100).
Linked Start 0.5 plus edited End restored local (1, 1.5) on disconnect.
The absent folder stayed in workflow JSON. All LoRAs and the empty sentinel
passed validation and a typed test sink verified both identities. No weights.

To repeat, copy tests/feasibility/audit_source.py to a disposable host's
custom_nodes. Use an empty LoRA catalog, input/audit.png (400 × 200) and
input/audit.mp4 (two seconds, 30 fps). Run node_audit.mjs with the loopback
port in a scratch directory with Playwright and Chromium. The probe changes
test graphs and settings, queues previews and reads history.

**Phase 2** · Before fixes, host logs showed IS_CHANGED rejecting ratio_width,
the picker listed MP4, three BF16 shapes failed NumPy conversion, gallery
refresh reused the old URL, and seven regex cases failed. After fixes,
185 targeted Python tests passed (one CUDA skip), 19 gallery tests passed.
The real v0.48.2 CPU helper matched FP32 rounded to BF16 for [2, 16, 32, C]
with C = 1, 3 and 4. Packed cache evidence is recorded below.

**Phase 3** · Reproduced rejected decimal time, retained expanded height,
linked insertions and lost picker focus before fixing them. On the same host,
audit_controls.mjs used synthetic skills with no language model. Tab committed
1.5 as 00:00:01.500. Space, Tab and Enter retained skill and reference focus.
At 320 and 490 px three expand/collapse cycles each returned to the original
height on classic light and Nodes 2.0 dark.

**Bug-fix qualification before Phase 4** · Isolated candidate SHA-256
`9f29bc687d4015c786185ac5c648d7568a49b9951588cc06ff8a47f640c8c171`.
All 18 frontend suites, Ruff, 707 unit tests, Comfy validation and packing,
28 archive tests and 53 v0.28.0 Linux CPU integration tests passed. Two CUDA
checks, one approved-manifest check and the alternate installation mode were
skipped. Verified the 22 definitions, six workflows and a separate crop and
preview cache sequence (miss, hit, miss after coordinate edit, miss after
same-path replacement).

**Phase 4** · Added sizing fixtures for hard caps, aspect fidelity, largest
exact fits, impossible alignment, preview caching and 880 × 464 image sizing.
The V1 adapters preserve output tuples and send dimensions in `lfgg_size`.
Both tested hosts can omit a cached parent's UI entry. The integration probe
checks dimensions on execution and cache membership on repeated runs.
A fresh browser with no prior result can therefore lack a caption or report
until the next uncached execution. The frontend never forces a rerun.

The focused frontend suites cover separate strength cancellation, merging
and restore, memory policy hints, linked size estimates, under/at/over budget,
path tokens and validation, branch selection, trailing labels, clipboard
fallback and stale reports. The CPU tests cover policy effects with test
doubles. A further crop replay test reproduced an unchanged image callback
resetting the square. The editor now ignores that replay and allows retries
after load failure.

Additional browser checks used v0.48.2 and frontend 1.61.13 as in Phase 1.
Copy the probes from tests/feasibility into the scratch Playwright directory
and use the isolated host port as the first argument.

- `audit_feedback.mjs` exercised keyboard Add, Rename and Remove, focus return,
  saved labels and a direct integer prompt through the virtual organizer.
  The first version opened Rename on Enter press and ComfyUI accepted the
  default on release. Opening on release fixed it. Both renderers passed
  copy feedback, repeat queue and stale status after an upstream edit.
  A fresh primitive value exercises an uncached report first.
- In that probe, at 390, 640 and 1080 px in both renderers, two draft
  cameras displayed 2,097,152 of 16,777,216 pixels while the prompt retained
  one applied camera. Escape focused Keep editing. After Undo, Escape
  returned to Edit scene directly. No horizontal dialog overflow.
- The Pose Studio studio, cameras, library and fallback probes passed on the
  same host. Camera outputs, reload, fan-out and immediate library saves
  survived the new dismissal flow. The fallback probe queued during editing
  and matched two output digests with the extension disabled. Camera comparison
  found identical Front pixels and silhouette IoU above 0.997 on the tested
  square, portrait and landscape cases.
- `audit_media.mjs` takes the disposable host output directory as a second
  argument. It creates a fresh subfolder per renderer and replaces a synthetic
  PNG there. Both decoded 600 × 1600 then 400 × 200, with captions changing
  from 25 KiB to 2.4 KiB. The destination preview showed unknown_model,
  the switch warned about its missing branch, and String Join labeled the
  spare input. Save and switch kept three and one widget values respectively.

**Separate routing experiment** · Reordering failed compatibility checks.
On each renderer a disposable organizer routed Width (INT) to two inspectors
and Gain (FLOAT) to one. A scratch workflow swap exchanged both socket arrays,
labels and the channel indices on all incident links. Reload swapped the
labels but retained the old type order. The inspectors received Gain, Gain,
Width. A second swap recovered the original graph. Deleting the organizer
after a swap preserved the wrong destinations. No reorder commands shipped.

**Final qualification** · Isolated candidate SHA-256
`d9bdc757f66262bb6c7e96e52fc03692044527ad045c30e9ff57e5a50a849c59`.

| Check | Result |
| --- | --- |
| Frontend | 19 test files passed |
| Ruff and Git whitespace | Clean |
| Unit | 709 passed, two CUDA skips |
| Comfy validation and packing | Passed in a clean temporary copy |
| Archive inventory and bytes | 28 passed, approved release check skipped |
| Linux CPU v0.28.0 | 53 passed, alternate installation mode skipped |
| Linux CPU v0.48.2 | 53 passed, alternate installation mode skipped |
| DESIGN.md | Structural validator clean. Google lint had zero errors and four baseline warnings. |

The inventory rejected a test log in an earlier staging directory. The
qualified archive was rebuilt from clean sources with all logs outside it.
Both hosts checked 22 node definitions, the six tracked workflows and the
cache probe. The design warnings concern the host-provided primary color
and three tokens used outside component definitions (muted, border and
success). They also occur on the unchanged baseline.

**Limits** · Browser probes used Chromium on Linux. Both themes and both
renderers were exercised across the probes. The complete visual matrix,
Windows, CUDA, actual LoRA weights and live llama-server modes remain
unverified. The gallery cannot identify identical-metadata replacements.
Inspector change detection follows scalar widgets and links through up to
128 upstream nodes. Release approval, immutable manifest verification,
versioning and publication remain separate.
