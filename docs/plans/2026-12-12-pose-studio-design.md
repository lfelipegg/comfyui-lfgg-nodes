# LFGG Pose Studio design

The design interview on 2026-12-12 confirmed the scope of this interactive
3D figure editor for image-to-image workflows. Implementation and qualification are in progress.
See the [implementation plan](2026-12-12-pose-studio-implementation.md) for
technical proposals and verification. [README.md](../../README.md) describes
the shipped pack.

## Goal

Arrange several people in one shot, choose camera angles, and send a
shaded pose reference image to **VAE Encode**. A hand reaching toward the
camera should appear larger. A nearer arm should hide the part of a second
figure behind it. Both effects must survive the transition from the editor
to the image sent downstream.

Start with built-in figures and pose them by hand, or estimate starting
poses from photos and refine them. Each output camera produces one still
of the same scene. Each camera frames the group independently.
The sampler and final character appearance remain downstream.

## Node contract

Use one executable **LFGG Pose Studio** node in `LFGG/image`. The proposed
registration ID is `LFGG_PoseStudio`.

| Control or output | Behavior |
| --- | --- |
| Scene | Editable figures, poses, constraints, cameras and rendering choices in one versioned value. |
| Camera layout | Ordered camera IDs that protect wired views when a linked scene changes. Apply updates this string. Native and API edits must keep it aligned with the scene. |
| Sizing | Reuse Dimensions by Aspect Ratio's preset or custom ratio, long-side cap and alignment. |
| Background | Optional single RGB `IMAGE` shared by all cameras. Each camera frames it independently. |
| Outputs 0 and 1 | Actual aligned `width` and `height` as integers. |
| Following outputs | One RGB `IMAGE` per created camera, each containing one still. A new node starts with one camera. |

For example, connect the front camera to VAE Encode and the side camera
to Preview Image. Select the side view in the node. The sampler must keep
receiving the front view, including after save and reload. There is no
extra socket that follows the preview selection. See
[ADR 0010](../adr/0010-preserve-pose-studio-camera-links.md).

## Figures and interaction

- Support one to six figures. Select, move, turn, duplicate or remove each
  independently. Use a figure list so a person hidden by another figure
  remains selectable.
- Show a smooth, neutral clay surface with a nose and ears that make the
  head direction readable. Give each figure body presets and controls for
  height, build, shoulder width and hip width.
- Drag a hand or foot to bend the corresponding limb automatically
  (inverse kinematics). Rotate individual joints for fine control. Preserve
  the pose when placing a whole unpinned figure in the scene.
- Keep a foot planted while crouching or pin two hands to a common point
  in the scene. A pin stays at its location when a figure moves. Preserve
  bone lengths and show the gap to unreachable targets. Let the user move
  or release a pin. A visible override permits stylized joint angles.
- Start from hand presets such as open, fist or point. Adjust finger curl,
  spread and individual joint angles. Allow fingertip dragging and pinning
  in 3D. A fingertip pin and a wrist pin must be distinguishable.
- Start from expression presets. Adjust brows, eyelids, mouth and jaw.
  Move a gaze target to steer both eyes independently of head orientation.
  Make those changes legible in a close-up of the pose reference image.

## Editing and cameras

Show a compact preview in the graph. **Edit scene** opens a large workspace
inside ComfyUI. **Apply** commits one edit to the workflow. **Cancel**
discards the entire draft, including imports and camera changes. Name, save
and switch between multiple output cameras without reposing the figures.
Support one to eight cameras. Show one image socket per created camera.
Selecting a camera changes only the preview. Keep a free inspection view
for checking a pose from the side or behind. An explicit action copies that
view to a saved camera. Renaming a camera preserves its links. Disconnect a
wired camera before deleting it.

### Working layout

| Area | Common actions |
| --- | --- |
| Graph node | Check framing, choose the preview camera, open the editor, change shared output sizing. |
| Scene list | Select a figure even behind another figure. Add, duplicate, rename or remove one. Choose an output camera or inspection view. |
| Viewport | Orbit, pan and zoom. Drag a target in its current depth plane. Use a depth handle or a side view to adjust distance. Inspect a clean view with handles hidden. |
| Inspector | Edit the selected figure, limb, hand, face, pin or camera with labeled controls and precise numeric fields. Show selected near/far limbs and left/right explicitly. |
| Import review | Compare capture views, choose people, correct matches and inspect measurement quality. Return to the draft before committing. |
| Actions | Undo and redo within the draft. Apply or cancel once. |

Start with one neutral standing figure and a perspective camera framing the
whole body. Offer standing, seated, crouching and reaching poses. Keep pose,
body proportions and placement distinct. Applying a preset to a person
preserves their build and location. Provide a bend-direction control for
elbows and knees. Show which pins constrain a movement. Deleting or replacing
a figure removes its own constraints and keeps other figures' pins intact.

Use the pack's [design rules](../../DESIGN.md). Provide keyboard alternatives
for selection, movement and rotation, scoped shortcuts, visible focus,
textual status and clear errors. Restore focus on close. Stack controls at
narrow widths. Resizing the node or editor must preserve camera framing.
An open draft stays out of a queued workflow until Apply. Cancel stale
imports and reject a commit over a changed or removed node.

### Output

Use the same aspect ratio, long-side cap, alignment and output dimensions
for all cameras. A separate total pixel budget bounds the render.

Use light gray clay, soft directional shading and a plain contrasting
backdrop with light, gray and dark choices. Keep pins, handles, joint
markers, labels, guides and selection highlighting out of every output.

With a background connected, start from a centered crop that fills the
frame without stretching. Pan and zoom the photo separately for each
camera. A reset affects only that camera's crop. Keep the figure placement
unchanged when editing the background, and keep crops when disconnecting
it. Use the photo as a flat layer behind the entire group.

Some upstream images are unavailable until execution. In that case show
“Run to see the composite in Preview Image” and keep the controls usable.
Allow an explicitly selected local guide for aligning a crop and label it
as a preview. Downstream Preview Image shows the actual composite.

## Workflow and privacy

Save the editable, versioned scene as a declared workflow input. Queuing
renders the applied scene on the backend. Keep captured images, calibration
files and raw detections in the browser. A saved scene reopens and renders
without the source files or estimation tools. The saved poses, expressions
and camera placements are derived data that travel with the workflow.

Remember a short relative capture-set label for later **Relink**. Show the
label before saving. On another machine, reselect the local files and check
the calibration manifest, when present, before **Refit**. A label cannot
grant access to a folder.
Keep the current scene until the user reviews and applies the proposed
changes. Disconnecting a capture has no effect on the pose.

Photo analysis is a user-initiated action in an optional, locally installed
browser toolkit. No runtime downloads, third-party calls or server analysis.
The separate background input is ordinary workflow data and reaches the
ComfyUI backend. Never use a capture view as that input automatically.
See [ADR 0009](../adr/0009-keep-pose-capture-in-the-browser.md).

## Photo import and reconstruction

Preview the detected people and let the user choose whom to add or use to
replace existing figures. Detection alone changes nothing. Preserve the
relative placement of the selected people in a **shared reconstruction**.
Test that placement from a second angle. Independent skeletons centered at
their own hips cannot establish the distance between two people.

### One photo

Label the whole result **Estimated**. Fit the detected people into a common
view, preserving apparent scale, image position and overlap. Use body length
priors and floor contacts as editable guesses. Let the user compare the
projection to the source and adjust depth. A smaller person farther from
the camera and a shorter person nearby can project to the same height.
This [scale and depth ambiguity](https://openaccess.thecvf.com/content/CVPR2023/papers/Wen_Crowd3D_Towards_Hundreds_of_People_Reconstruction_From_a_Single_Image_CVPR_2023_paper.pdf)
precludes a centimeter claim from this path.

### Calibrated capture set

Require at least two calibrated views of the same instant, or a still pose
held unchanged across views. Specify a versioned JSON manifest. Each view
identifies a photo, oriented pixel width and height, lens intrinsics,
distortion, and a world-to-camera rotation and translation. All views use
one world frame and explicit physical units. Verify calibration against the
actual oriented pixels. A crop or resize changes the intrinsics.

1. Detect candidate people in each view. Keep the original pixel transform
   through all crops and resizes. Show numbered overlays. Match people by
   camera geometry and corresponding landmarks, including mirrored or
   crossed limbs. Let the user correct associations and drag landmarks.
2. Correct lens distortion and triangulate each joint from agreeing views.
   Check visibility, ray angle, positive depth, distance between camera
   centers and reprojection error. Reject outliers and flag weak geometry.
   See the [camera conventions](https://docs.opencv.org/4.x/d9/d0c/group__calib3d.html)
   and [multi-view triangulation reference](https://docs.opencv.org/4.x/d0/dbd/group__triangulation.html).
3. Fit the editable rig in the shared frame, preserving relative scale.
   Check the fitted joints again. Show which views support a measurement
   and how far its projection lies from each observation. Never call that
   pixel residual a 3D error in centimeters.
4. Label supported joints **Measured**, unsupported joints **Estimated**
   and a mixed result **Partial**. Allow correction, retry and explicit
   acceptance of a partial result. If nothing can be measured, offer an
   explicitly estimated import. Manual changes mark affected joints and
   derived distances **Edited**. An imported measurement cannot certify
   the user's new pose.

### Hands, face and gaze

Estimate finger bends, facial expression and gaze where the views provide
enough detail. Use the clearest consistent observations. Initialize the
eyes from head and eye orientation, with a movable target at an assumed
distance. A visible iris alone does not establish where two sight lines
intersect. Keep these estimates editable. Flag obscured features and use a
neutral starting value when data is missing. Judge these details visually
on close views, separately from body accuracy.

## Accuracy acceptance

Use two independent 95th-percentile error thresholds. Each must be **5 cm
or less** on held-out, calibrated capture sets with independently known
3D references. This target applies to the test set. Individual captures
can have larger errors.

| Test | Error per observation |
| --- | --- |
| Visible major joints | Euclidean distance from the fitted joint to the reference joint in the shared frame. Count left and right shoulders, elbows, wrists, hips, knees and ankles. |
| Spacing between people | Absolute difference between reconstructed and reference pelvis-center distances for each unordered pair. Define each center as the midpoint of the two hips. |

Score the automatic result before manual corrections. Preserve the calibrated
world frame and scale throughout evaluation. Centering people individually
would hide placement errors. Predefine visibility using reference annotations
in at least two views. Count missing or unmeasured eligible joints as
misses. A missing person incurs a miss for each eligible joint and every
affected pair. A pair needs both measured hips on each figure to pass.
Count unresolved associations and swapped identities as misses as well.
Keep these observations in the denominator. Report coverage and the
manually corrected scores separately. Manual fixes cannot qualify the
automatic result.

## What success means

Judge the reference itself and its usefulness in a generation separately.
The reference must show the intended silhouettes, limbs, overlap and framing.
In an [img2img workflow](https://docs.comfy.org/tutorials/basic/image-to-image),
the denoise setting changes how closely generation follows the reference.
Check whether a generated character keeps the pose and whether the mannequin's
surface or shading carries through. Record those observations with the tested
settings. Exact pose reproduction by every model is outside this node's control.

## Scope boundaries

Deliver manual posing and rendering first, offline browser estimation
second, and measured reconstruction third. Test the riskiest parts of all
three before fixing the persisted schema. This design covers stills only.
It excludes animation, imported character rigs, generation of clothing or
identity, ControlNet maps, and built-in sampling.
