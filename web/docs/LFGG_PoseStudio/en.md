# LFGG Pose Studio

Open **Edit scene** and pick a figure on the canvas or in the list. Select
skin near a joint to reveal its chain. Choose **Hand** for individual fingers
and fingertips, or **Face** for the gaze target and expressions. Turning the
head leaves the gaze target in place. Choose **Inspect left wrist** or press F to see the selected joint up close.

## Browse and reuse poses

Under **Pose**, choose **Browse poses**. Search the 448 built-ins by name
or tag. Search for `collection 2` to browse the latest 224, `grip` for hand
shapes or `duet` for partner dances. Combine
style, figure count, region, support and full or partial filters. Select
a tile to try it on the draft. Drag the preview or use the direction
buttons to inspect the pose. **Mirror** swaps sides for the entire pose.
**Back** or Escape dismisses it. Inspection leaves output cameras alone.

- Assign a different figure to each role. Choosing an occupied role swaps
  its assignment. **Add new** creates a neutral figure on **Use pose**.
  Six figures fit in a scene. Chairs, walls and props are implied.
- **Keep placement** keeps the anchor position and facing while applying
  the body tilt. **Fit to floor** moves grounded figures vertically until
  the lowest skin touches Floor Y. Check secondary contacts, especially
  on unusual builds. Fit lifts airborne roles only if they intersect the
  floor, leaving clearance of 5% of their height. After a shortcut,
  use **Fit to floor** in Body to review the adjustment.
- Pins, manual plants and surface contacts default to **Keep**. Review
  gaps in centimeters. **Release** removes a specific hold on acceptance.
  Incompatible partial holds and contacts that would move a bystander
  block acceptance until resolved. **Use pose** makes one undoable draft
  change. **Apply** saves ordinary solved figures in the workflow.

## My poses

**Save pose** saves immediately, independently of scene undo and Cancel.
Select figures, an anchor, support and role names. For one figure, choose
**Selected parts** and combine regions, fingers or single joints. Neutral
angles are included. Moving a parent moves its descendants in space but
keeps their unselected local angles. Partial poses preserve placement.
The saved data excludes body proportions, world holds, external contacts,
expressions, cameras and photo evidence.

Anyone using this ComfyUI origin in this browser profile can see **My
poses**. Export backups before switching origins or clearing site data.
Review names, roles and tags before sharing. Select an entry to rename,
copy, delete or export it. Save under the same name to replace it with
confirmation. Export selected poses or the whole collection as JSON.
Import previews duplicates and defaults to keeping both. It does not
change the scene. Limits are 512 entries, 256 KiB per entry and 16 MiB
total UTF-8 JSON. If storage is unavailable, use **Save pose → Export
JSON** directly. Built-ins and applied workflows need no personal library.

## Pose directly

- Drag a wrist, palm, ankle, foot or fingertip to reach a point. Hold Alt for
  depth. At full extension the clavicle, torso and pelvis can help without
  sliding the whole figure. Finger reach stays local unless you enable
  **Assist fingertip reach**.
- Drag the elbow or knee itself to rotate it. Drag the separate **Bend**
  diamond to steer the bend while keeping the end in place. Use the **Bend**
  menu to return to **Natural**.
- Drag the pelvis to move the figure. Choose **Rotate** to turn it separately
  from the lower spine, thoracic spine and upper chest. The square beside
  the hips also moves the figure.
- **Move** shows three axis handles. For intermediate joints this swings
  the parent bone to preserve length. **Rotate** shows rings. Choose
  **Local** for axes that follow the joint or **World** for fixed axes.
  Use **Override limits** in the inspector for deliberately extreme poses.
- **Symmetry** reflects edits across the figure. **Mirror left side** or
  **Mirror right side** copies joint rotations once. World anchors remain
  independent and can prevent an exact match.
- Open **Display and inspection** for **Skeleton**, **X-ray** and **Handle size** to work through overlapping
  limbs. **Hide handles** gives a clean inspection view.

## Hold a pose

**Pin in world** holds the selected wrist, ankle or fingertip at a point.
Drag its square to move the pin. **Release pin** frees it. The status area
shows remaining gaps in centimeters when a goal cannot be reached.

**Auto plant feet** detects soles near **Floor Y** during edits. Lower the
pelvis for a crouch or raise it to roll onto the forefeet. Dragging a foot
releases automatic support and landing near the floor captures it again.
Choose a leg joint and use **Plant foot** for an explicit hold. Change
**Heel lift** to pivot around the forefoot, or set it to zero for a flat
sole. Use **Release foot** to free an explicit hold. Ankle pins take priority.

Select a hand or wrist and choose **Touch surface**, then click a visible spot
on the same figure or another one. The hand follows the spot in the nearest
joint's local frame. Use **Release contact** to detach. A pinned wrist takes
priority. Overlap warnings cover likely intersections around major body parts.
Check close contact and deep bends from several angles. Fingers can intersect,
and section boundaries can show around the shoulders and hips.

## Compose a camera

For a second portrait, choose **Add camera → Face → ¾ left → Apply**.
**Add camera** copies the selected output and enters Camera mode. Front
keeps its shot and its wires. To edit an existing view, select it under
**Preview camera** on the node and choose **Edit camera**.

1. Pick a **Subject** by name, even if another figure hides it. Choose
   **Full body**, **Waist up**, **Face**, a hand or **Joint…** to fit it.
   **Frame all** fits the group. A small cross briefly marks the point
   the camera turns around. It stays out of the rendered image.
2. Choose an angle. **More…** reveals side, back, high, low and overhead
   views. With **Fit** checked, the camera fits the posed region at the
   new angle with a 5% margin. It widens the lens only if needed to stay
   within position limits. Undo reverses the angle and fit together.
3. Drag anywhere in the image to **Orbit** around the target. Choose
   **Pan** and drag to place it off center. Shift-drag also pans.
   With the frame focused, arrows orbit and Shift-arrows pan.
4. Move **Distance** toward **Closer** to change perspective while
   keeping the target in the same spot. Scroll or move **Lens** toward
   **Tight** to zoom from a fixed position. Lens changes the vertical
   field of view from 5° to 120° and can push the target offscreen.
5. **Apply** saves the whole draft and previews the selected output.
   Queueing before Apply uses the previously saved scene. **Actions**
   includes rename, remove and camera presets.

Manual camera edits turn Fit off so the next angle keeps your placement.
**Reframe left hand**, for example, brings the hand back and restores
Fit. Fit is temporary per camera and starts off on load and preset use.
Switching cameras, resizing and following never refit the shot.

For exact position and rotation, open **Precision and follow**.
**Change pivot only** sets the orbit point without moving the camera.
An outside-frame warning refers to that point. Check for obstructions
visually. A partial crop is valid. If a camera misses every figure,
Apply opens that shot for recovery. Try **Last valid view** when
available or **Frame all**.

The rectangle uses the aligned local output ratio. Linked size inputs may
change framing when the graph runs. The CPU renderer makes the final
visibility check. Antialiasing can differ slightly from the WebGL preview.

### Follow a subject

Each camera starts with **Follow → Off**. **Position** translates with the
subject. **Position + Rotation** also turns with its local frame. Groups
track position only. Change modes or adjust the composition at any time.
The current shot becomes the starting point for the next pose edit.
Follow resolves after a drag, including contact adjustments. Undo restores
the pose and cameras together. Removing the subject stops follow.

The workflow remembers targets and modes by camera ID. Reopening never
moves a camera. The scene holds the resulting transforms and crops, so
rendering needs neither the editor nor a preset. API clients moving
figures must update any cameras they want to follow.

### My cameras

**Actions → Save as preset** writes immediately to this browser profile and ComfyUI
origin. A **Subject-relative** preset adapts to the destination subject,
orientation and aspect ratio. It preserves relative distance, screen
placement, field of view and follow. **Exact** restores the world view
with follow off. A different aspect ratio can change its crop. Both
include the background crop even if no background is connected.

In **My cameras**, select a preset and check the destination preview.
**Use preset** changes just the selected draft camera in one undo step.
Choose **Add camera** first to keep both shots. The name, wires, order
and shared dimensions stay with the destination camera.

Rename, duplicate or delete personal shots here. Save under an existing
name to confirm replacement. Library changes survive scene undo and
Cancel. Export one, selected or all before clearing browser data.
**Import cameras JSON** reviews duplicates and defaults to keeping both.
Import never changes the scene. Backups use version 1 UTF-8 JSON, up to
512 KiB, 512 entries and 64 characters per name. They contain no image,
guide, capture files, output links or source figure IDs. If storage is
unavailable or full, use **Save as preset → Export JSON**.

## Inspect while posing

Drag empty space to orbit, Shift-drag to pan or scroll to zoom a temporary
view. For close-ups choose **Inspect freely**. Even over skin, drags now
navigate. **Frame all** fits the group in this temporary view. Choose
**Resume posing** to edit joints at the same viewpoint.

For Front, **Use view for Front** copies the view into the draft and
**Return to Front** discards it. The buttons name the selected output.
Entering **Camera** offers the same choice. **Add camera** lets you use
the inspection for a new shot or duplicate the selected camera. Escape
keeps you inspecting. Switching outputs discards inspection. Apply never
copies it automatically.

| With the viewport focused | Action |
| --- | --- |
| Q, W, R | Direct, Move, Rotate |
| F, X, H | Focus, toggle X-ray, toggle handles |
| Arrows | Nudge an endpoint or rotate the selected joint |
| Alt or Shift with arrows | Use Z or make a finer adjustment |
| Backspace | Reset the selected rotation and bend preference |
| Ctrl/Cmd + Z, add Shift to redo | Undo or redo a draft edit |

The inspector also provides numeric controls. **Apply** updates the workflow
once. The footer counts pixels across all created cameras. Linked sizes use a
local estimate until execution. **Cancel** or Escape asks before discarding
changes. Choose **Keep editing** to return to the draft or **Discard** to
leave it. Undo back to the applied scene to exit without a prompt.
Opening a revision 1 scene upgrades it in
memory with neutral new pivots and unchanged camera framing. Applying saves
scene and rig revision 2. Keep a copy for older installations. The renderer
uses saved rotations directly, so loading never solves the pose again.

Each saved camera has its own IMAGE output after width and height. The
preview selector never reroutes a wire. Disconnect a camera before deleting it.
Connect an output to Preview Image or VAE Encode. The background accepts
one RGB image. Adjust its cover crop independently for each camera.

The editable scene travels with the workflow. In native widgets or API
mode, keep camera_layout equal to the comma-separated camera IDs in scene
order. An upstream scene must match this layout. A reserved output for
a missing camera blocks its consumer. Combined output area is limited to
16,777,216 pixels. Lower the long side or remove a view to stay within it.

## Align a background

Choose **Camera → Background crop** to pan or zoom the cover crop.
**Done with crop** returns to the same shot. A local preview guide
stays in the open editor. Only the connected IMAGE reaches the renderer.
Run the graph to check the actual composite in Preview Image.

## Optional offline photo toolkit

Manual editing and rendering work without these files. To prepare photo
import, obtain these seven files once on a connected machine and keep
them together outside the pack. The total size is 41,439,050 bytes.
Keep the upstream licenses and notices with your copies.

- Use the three dist files listed below from
  [ONNX Runtime Web 1.31.1](https://www.npmjs.com/package/onnxruntime-web/v/1.31.1)
  (MIT). Select the WASM runtime, with SIMD support.
- Use the full precision models for
  [person detection](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/person_detection_mediapipe),
  [body](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/pose_estimation_mediapipe) and
  [hands](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/handpose_estimation_mediapipe)
  from OpenCV Zoo (Apache-2.0). Download the actual Git LFS objects.
- Use the 478-point [Face Landmarker ONNX conversion](https://github.com/yakhyo/mediapipe-face-mesh-onnx/releases/tag/weights)
  from [Yakhyokhuja Valikhujaev](https://github.com/yakhyo/mediapipe-face-mesh-onnx#license-and-attribution)
  (Apache-2.0).

The worker verifies SHA-256 before loading any code or weights. Use
localhost or HTTPS with WebGL 2, Web Crypto, module workers, blob modules,
OffscreenCanvas and WebAssembly SIMD enabled. Tested in Chromium 151.
There is no runtime download, pack upload, server analysis or capture cache.

| File | SHA-256 |
| --- | --- |
| `handpose_estimation_mediapipe_2023feb.onnx` | `db0898ae717b76b075d9bf563af315b29562e11f8df5027a1ef07b02bef6d81c` |
| `face_landmarker_Nx3x256x256.onnx` | `111795f8703cdeb6d0c68a9f3cc966a0f23f8786bb00f4577a11f461fc4276ac` |
| `ort.wasm.min.mjs` | `c21d9c326d453a4a61398270c804d5979e118540597cb0c07f7b3d64e6098234` |
| `ort-wasm-simd-threaded.mjs` | `30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3` |
| `ort-wasm-simd-threaded.wasm` | `4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d` |
| `person_detection_mediapipe_2023mar.onnx` | `47fd5599d6fa17608f03e0eb0ae230baa6e597d7e8a2c8199fe00abea55a701f` |
| `pose_estimation_mediapipe_2023mar.onnx` | `9d89c599319a18fb7d2e28451a883476164543182bafca5f09eb2cf767ed2f3f` |

### Import and relink

Where available, nose, ear, palm and foot observations help orient the rig.
A calibrated heel or toe tip can have a measured position. Rotations and
unobserved pivots remain estimates. Expand **Capture** for per-site evidence
and edited positions. Real-world reconstruction accuracy is still unqualified.

1. Choose **Import photos**, select the toolkit files together, and choose
   one to eight local JPEG or PNG stills. Each view is limited to 32 MiB
   and 24 megapixels, with 128 MiB total. Use only authorized captures.
2. For two or more views, confirm synchronization or a motionless pose.
   Include a UTF-8 capture.json of at most 256 KiB. Use version 1, units
   **m** or **mm**, and an array named **views**. Each view needs a unique
   **id**, **image** (exact selected filename), oriented **width** and
   **height**, **K**, **distortion**, **R** and **t**. Use row-major
   3×3 matrices, a three-element translation, and the five
   [OpenCV coefficients](https://docs.opencv.org/4.x/d9/d0c/group__calib3d.html)
   k1, k2, p1, p2, k3. Use five zeros for a pinhole. The camera frame
   is right, down, forward. World coordinates use Y up. Apply R then
   add t to convert world to camera. Calibrate the actual oriented pixels.
3. Choose **Analyze locally**. Compare source markers and the front and
   side views. Drag markers to correct them. Check matches before accepting
   a partial group. A single view is **Estimated**. An experimental
   **Measured** joint passed geometric checks in two or more views.
   Residuals are pixel discrepancies after fitting. **The 5 cm accuracy
   targets remain unverified.** Treat missing hands, small faces, gaze
   and overlapping people with care. Missed people may need manual posing.
4. Choose **Add**, **Skip** or a named **Replace / Refit** target for each
   person. Review the listed changes before confirming. **Use selected**
   returns to the draft. A single-photo inspection view can be copied to
   an output camera. Adjust pose and depth before **Apply**. Moving fitted
   joints marks them **Edited**. Camera changes preserve their status.
5. To relink, reopen import and reselect the files. The optional 40-character
   label is visible before saving. The workflow remembers it as
   `lfggCaptureLabel` and stores compact joint status in `lfggMeasurements`.
   Neither property grants file access. The applied scene includes the
   derived poses and expressions. Raw observations, images, calibration,
   toolkit files and file handles stay out of the workflow and API prompt.
