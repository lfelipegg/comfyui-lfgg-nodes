# Pose Studio camera controls and presets

Confirmed design and implementation plan, 2026-12-12. Baseline `44a3ea4`.
All four stages are implemented. See the [editor help](../../web/docs/LFGG_PoseStudio/en.md#compose-a-camera). This extends [Editing and cameras](2026-12-12-pose-studio-design.md#editing-and-cameras)
and uses the [posing glossary](../../CONTEXT.md#posing).

## First shot to get right

Keep **Front** wired to a full-body reference. Give **Camera 2** its own
portrait close-up without moving a figure or changing Front.

1. Choose **Camera 2 → Edit scene → Camera**. The viewport says **Editing
   Camera 2** and shows the exact output rectangle. **Frame all** recovers
   the scene even if only a few fingers are visible.
2. Choose the figure, **Face** and **Three-quarter left**. Drag over the
   face to orbit, Shift-drag to compose off center, then use the wheel to
   tighten the shot. Use **Distance** to change perspective independently.
3. Choose **Apply**. The node previews Camera 2. Queue the graph and check
   that its own IMAGE output shows the close-up. Front still produces the
   same full-body image. Both keep their original wires and dimensions.

## Baseline behavior before Camera mode

The [viewport](../../web/pose_studio/viewport.mjs) sends wheel and empty-space
drags to a temporary inspection view. A drag over the figure can pose it.
The [Camera inspector](../../web/pose_studio/controls.mjs) already offers
position, angle steps and vertical field of view, but the active view decides
where those edits go. **Apply** saves the draft. An inspection view reaches
the output only through **Copy view to camera**.

**Workaround at the baseline.** Select Camera 2 and open **Edit
scene**. Choose **Front view** to recenter, scroll out until the subject
is visible, then drag empty space to orbit and Shift-drag empty space to
pan. Scroll in for the close-up. Choose **Copy view to camera → Apply**.

Two checks on the existing code establish the starting point. These used
the standing figure and the reported 2:3 ratio, 1024 long-side cap and
alignment of 8, which resolve to **672 × 1008**.

- In a synthetic close-up, place the camera 0.5 m in front of the left
  wrist and 0.02 m to its left at 30° vertical field of view. The wrist
  projects to (411, 504). A 45° orbit around the figure's midpoint sends it
  to (−205, 504), outside the image. Orbit around the wrist and it stays at
  (411, 504). Use this as the first regression case.
- A CPU render after a scene JSON round trip produced four distinct views
  for Front, a narrower lens angle, a closer camera and a 45° view. Front
  matched the single-camera render exactly. The current camera fields
  already express all four views.

## 1. Edit the selected output directly

Add a shortcut beside the output camera selector that opens the existing
**Camera** inspector. Use the same mode state for both entry points. Show
the mode and camera name in text above the frame, including on narrow screens.

| In Camera mode | Result on the selected draft camera |
| --- | --- |
| Drag anywhere in the frame | Orbit horizontally and vertically around the framing target. Bypass skin picking, pose handles and contact placement. |
| Shift-drag | Pan in the camera plane at the target depth. Keep the target as the pivot even when off center. |
| Wheel or Lens zoom | Narrow or widen the vertical field of view from 5° to 120° at a fixed camera position. Keep an editable degree value. |
| Distance | Move closer or farther along the target ray at fixed field of view. Keep the target's screen position. |
| Precise controls | Retain position in meters, pitch, orbit and roll. Offer keyboard-accessible steps for every gesture. |

Keep pose tools and pose shortcuts inactive in Camera mode. Scope shortcuts
to the focused viewport and preserve text editing. Group one drag, continuous
wheel burst or slider gesture into one undo step. Repaint during motion
without rebuilding focused fields on every event. Finish or cancel gestures
cleanly on capture loss, camera switch, undo and dialog close.

While posing, keep **Focus**, orbit, pan and wheel navigation temporary.
Label this view **Inspecting · output unchanged**. On entering Camera with
an inspection active, offer **Use this view** and **Return to Camera 2**
using the actual camera name. The first copies only viewpoint and lens as
one undoable edit. The second restores that camera's current draft.
Keep the explicit copy action while inspecting, including after photo import.
Never silently adopt an inspection on Apply or carry it to another camera.

Switching cameras retains each draft. **Cancel** discards scene edits and
leaves the graph preview alone. **Apply** commits once, then selects the
active output by ID for preview. Preview selection remains presentation
only. A queued prompt during editing still uses the previous applied scene.

## 2. Frame a subject and change the angle

- Keep **Frame all** visible in Camera mode. Add **Figure**, **Waist up**,
  **Face**, **Left hand**, **Right hand** and **Selected joint**. Name the
  figure and joint in the controls. Allow choosing a subject from the list
  even if it is hidden or offscreen. **Retarget** changes the pivot without
  moving the camera. **Reframe** explicitly centers and fits the target.
- Offer **Front**, **Back**, **Left**, **Right**, both **Three-quarter**
  views, **High**, **Low** and **Overhead**. Set repeatable angles relative
  to the figure's facing, or scene axes for a group. Use a stable up
  direction overhead. Angle shortcuts reset roll. Free orbit and roll remain
  available. Preserve the target's placement through angle changes.
- Fit the posed mesh for whole figures and groups. Bound smaller regions
  using the relevant posed geometry or padded rig landmarks, including
  fingertips and the top of the head. Use the aligned output aspect ratio,
  both frame axes, perspective depth and a small margin. The library's
  square [inspection helper](../../web/pose_studio/templates.mjs) is a
  starting point. Keep existing pose thumbnails unchanged.
- Fit by adjusting distance at the current lens angle where possible.
  If a very narrow lens makes recovery impossible, widen it within bounds
  and show the new value. Start tests with a 5% margin on each edge.
  Protect the 0.02 m near plane during fit and respect the existing position
  and lens limits. Report an impossible fit without committing invalid
  coordinates. Leave intentional close crops alone. Resizing, switching
  cameras and reopening never trigger an automatic fit.
- For a view that misses the scene, name the affected camera, offer
  **Retarget** and **Frame all**, and retain a way back to its last valid
  view. Check every created camera before Apply. A partially visible
  figure is valid. Test triangles crossing the frame even when all their
  vertices fall outside it. The CPU renderer remains authoritative for
  visibility.

## 3. Follow a moving target

Each camera has its own target and follow choice. Changing figure selection
for posing never silently retargets a camera. For an older camera with no
target, offer the selected figure as the initial pivot without altering
the saved view.

| Follow | What happens when a hand lifts and twists |
| --- | --- |
| Off by default | The camera stays put. Reframe when desired. |
| Position | Translate the camera by the hand's displacement. Keep the viewing angle, distance and lens. |
| Position and rotation | Carry the camera's position and orientation in the hand's local frame. The view turns with the hand. |

Use a stable rig frame for a part, the figure's root for a whole figure
and the group center for **Frame all**. Groups offer Off and Position.
Keep the pivot independent of camera orientation so orbiting never
recalculates the center from a changing silhouette.
Enabling follow or changing modes starts from the current view without a
jump. Manual camera edits establish a new offset. Keep the background crop
and lens fixed during follow.

Resolve all affected cameras from the final solved pose, including contacts,
placement, templates and photo replacement. Keep the interaction view stable
during a pose drag so the pointer does not chase a moving joint. Resolve the
camera by gesture end in the same undo step. Undo and redo restore pose,
cameras and locks together. A missing target stops follow, preserves the
last valid view and offers recovery. Never substitute another figure by index.

Follow [ADR 0012](../adr/0012-keep-pose-studio-camera-follow-in-the-editor.md).
Remember target descriptors and follow modes by stable camera ID in bounded,
validated workflow editor metadata. Derive offsets from the applied view and
target when reopening. Drop stale references safely. Support workflows
without this metadata. Applying, cloning, undoing and reloading must preserve
independent cameras without adding fields to the executable scene.

## 4. Save and reuse shots in My cameras

**Save camera** takes the selected draft camera and asks for a name and
preset type. **My cameras** previews the candidate in the destination scene
before **Use preset** makes one undoable edit. Keep the camera ID, name,
output order, wiring and shared sizing. Use **Add camera** first to keep
both shots.

| Preset type | What travels | What happens on reuse |
| --- | --- | --- |
| Subject-relative | Target kind and side or joint, relative view orientation, lens, normalized framing and off-center placement, follow mode | Choose the destination subject. Recalculate the view for its size, facing and the new aspect ratio. Preserve deliberate zoom and pan. |
| Exact | Scene position, rotation and vertical field of view | Restore the viewpoint with follow off. A different aspect ratio can change the crop. If it misses every figure, leave the current camera intact and offer recovery. |

Both types restore the camera's **background crop** even when no image is
connected. Never include the image, guide, capture data, paths, source
figure IDs or output links. Show the crop with an available local guide.
When the incoming background is unavailable, explain that the composite
appears on execution. Keep background zoom separate from lens zoom.

For relative shots, record the target's normalized screen position and
distance relative to a fit at the saved angle and lens. In the destination,
compute the equivalent fit and restore that distance ratio and placement.
Test a same-scene round trip before testing different builds and aspect
ratios. Preview any clipping or occlusion. Never silently move a figure to
make a preset work.

Follow the [My poses library pattern](../adr/0011-keep-pose-templates-independent-of-workflows.md).

- Store named presets locally per browser profile and ComfyUI origin,
  separate from My poses. Allow rename, duplicate, confirmed replacement
  and confirmed deletion. Saving to the library is immediate and survives
  scene Cancel. Explain this before saving. Scene undo affects only the draft.
- Provide versioned JSON import and export for one, selected or all presets.
  Review duplicates before import, default to keeping both and commit the
  reviewed import atomically. Import never changes a scene. Keep direct
  export available if browser storage is full or unavailable.
- Define a distinct file type. Start with the existing My poses ceilings
  for entry count, UTF-8 bytes, nesting and labels. Test tighter byte
  limits for these smaller records. Check size before decoding. Validate
  strict UTF-8, unique keys and IDs,
  allowed fields, target types, modes, finite transforms, normalized
  rotations and crop ranges. Reject pose backups, unsupported versions
  and attachments. Use plain text labels. Test concurrent and failed writes.
- Document browser storage and user-initiated JSON downloads. No new
  network requests, server library or runtime dependencies are needed.

## Implementation order and proof

All four stages belong to the first version. Start each with failing
focused tests, then verify the complete shot in the editor.

| Stage | Main files under `web/pose_studio/` | Evidence required |
| --- | --- | --- |
| 1. Camera mode | `editor.mjs`, `viewport.mjs`, `controls.mjs`, `studio.css`, `node.mjs` | Drag across a face without changing any joint. Check lens versus distance, inspection choices, undo, Cancel, Apply and preview selection. |
| 2. Framing | Camera math using `rig.mjs`, `preview.mjs` and `templates.mjs` | The panned wrist stays within one pixel through orbit. Recover a lost portrait shot. Fit wide groups, crouches and raised hands. Test repeated presets, roll and overhead. |
| 3. Follow | `editor.mjs`, `viewport.mjs`, `node.mjs` | Compare all three modes on the same hand motion. Test multiple locks, figure removal, reload, missing metadata and undo. Confirm camera-only edits preserve measurement status. |
| 4. Presets | Camera-specific validation and UI using patterns from `collection.mjs` and `library.mjs` | Reuse a face shot on a taller, turned figure. Check exact recall, both crops, import failures, backup round trips, library deletion and independent workflow playback. |

Run the focused suites from the repository root.

```sh
node --test tests/frontend/pose*.test.mjs
python -m pytest -q tests/unit/test_pose_scene.py tests/unit/test_pose_render.py
```

Extend the [production probes](../../tests/feasibility/pose_studio/README.md#production-probes)
on disposable hosts. Compare the editor, node preview and queued CPU
composition for portrait, square and landscape shots, including a hand
close-up and an oblique view. Use the existing silhouette and pixel checks
on matched backgrounds. Check the actual composite separately. Preserve the
unresolved-size warning when sizing inputs are linked.

Exercise keyboard access, focus, narrow layouts, light and dark themes,
both frontends, old scenes, graph reload and execution with the extension
disabled. Preserve the existing V1 inputs, scene revisions, eight-camera
limit, pixel budget and [camera link guarantees](../adr/0010-preserve-pose-studio-camera-links.md).
Update the [editor help](../../web/docs/LFGG_PoseStudio/en.md), [README](../../README.md#pose-studio)
and [design guidance](../../DESIGN.md#rich-editors-and-reports) with implementation.
Validate design changes and run the repository's package and integration
gates before claiming qualification.

## Implementation and verification, 2026-12-12

**Edit camera** opens the selected output directly from the node. The
editor's **Camera** shortcut and **Edit** selector enter the same mode.
**Retarget** is a selector so a different body region can become the
pivot without a fit. Exact presets start with the group pivot and follow
off. The editor keeps targets and modes in `lfggCameraShots` by camera ID.
No node inputs, scene revisions or output positions changed.

The [camera probe](../../tests/feasibility/pose_studio/cameras.mjs) ran
in isolated Chromium profiles on ComfyUI 0.28.0 and 0.48.0, in legacy
and Nodes 2.0 modes. The tests used dark and light palettes, including
a 640 × 840 viewport. The [pixel comparison](../../tests/feasibility/pose_studio/camera_compare.py)
resizes the queued CPU render to each preview's resolution and compares
RGB values on a 0–1 scale. These are the worst results across the editor
and node preview on the four host and renderer combinations.

| Camera 2 | Minimum silhouette IoU | Maximum mean absolute error |
| --- | ---: | ---: |
| 672 × 1008 portrait | 0.99878 | 0.00214 |
| 1024 × 1024 hand | 0.99858 | 0.00133 |
| 1008 × 672 oblique waist up | 0.99792 | 0.00097 |

Front's portrait pixels matched before and after editing Camera 2. The
connected background composite passed a separate foreground and background
check. The fallback probe deleted the saved camera preset and checked the
queued image digests again after loading without the extension. Browser
tests also covered pose manipulation, photo review, pose templates, graph
reload and camera link preservation. These checks cover CPU execution and
Chromium WebGL previews. They do not establish identical rasterization
on other graphics hardware or visibility of subpixel geometry.
