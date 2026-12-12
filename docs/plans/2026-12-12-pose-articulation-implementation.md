# Pose Studio articulation implementation

Follow the [milestone design](2026-12-12-pose-articulation-design.md).
Baseline 62143bd. No release changes.

## Test boundaries and progress

Use the verification boundaries requested in the milestone, testing each
behavior before implementing it.

- [x] Audit. Reproduced a 313 mm elbow jump over 2 mm of target travel
  and feet 94 mm below the floor despite accurate ankle pins. Three pairs
  of JS and Python meshes agreed within 0.0001 mm. Inspected raised arms
  and crouch in four CPU views. Baseline 60 Python and 63 JS tests passed.
- [x] Scene parsing and workflow reload catch migration and invalid references.
  They cannot establish visual parity.
- [x] Solved joint positions, foot contacts, limits and continuity cover
  kinematics. Mesh and image checks cover skin deformation separately.
- [x] Test cross-figure contact and constraint management through scene edits.
- [x] Exercise pointer, keyboard, overlays, undo and camera behavior in
  isolated ComfyUI sessions. Test narrow and full layouts.
- [x] Fit synthetic single and calibrated observations, check provenance
  after edits. This cannot qualify real-world accuracy.
- [x] Inspect front, side, rear and oblique images of crossed arms, hands
  on hips, face touch, overhead reach, crouch, kneeling, sitting, walking,
  running, looking back, torso twist, tiptoe, handshake and grasp. Compare
  preview and headless results, record six-figure costs and limitations.
- [x] Review standards and spec, verify package and integration, update docs.

## Implementation record

1. Kept the V1 node contract and the original default scene in object metadata.
   Both runtimes validate revisions 1 and 2. Loading adds neutral frames and
   empty constraints in memory. Apply serializes revision 2. Existing positions,
   pins, joint frames, camera order, crops and framing survive the upgrade.
2. Added pelvis, upper chest, clavicle, hand, foot and toe-base rotations to
   the shared pivot hierarchy. The existing spine and chest serve as lower
   and thoracic spine. Heel and toe-tip sites supply positions. A smooth
   rotation band and flexion-dependent cross sections deform the same clay
   profiles on CPU and in the browser.
3. Replaced the fixed bend reference with a transported bend plane and a
   bounded hinge solve. Added reach assistance, separate pole controls,
   mirrored edits, floor plants, heel roll, directional contacts and coarse
   overlap checks. A reach that broke a held wrist by 19 cm now retries
   without moving the trunk and reports the missing reach.
4. Added skin picking, chain overlays, translation axes, rotation rings,
   focus and inspection navigation. Kept per-drag history and separate camera
   edits. Retain WebGL buffers for figures that have not moved.
5. Kept the scoring landmarks stable. Used extra face, palm, heel and toe
   observations for orientation. Shoulder-line rotation is shared between
   chest frames. Measured positions and estimated orientations have distinct
   provenance. Unsupported pivots start neutral.
6. Updated the node help, repository summary, domain vocabulary, design
   guidance and [reproduction steps](../../tests/feasibility/pose_studio/README.md#production-probes).

## Verification record

- Reviewed 14 synthetic scenarios plus the six-figure scene in an isolated
  ComfyUI editor, each from front, side, rear and oblique cameras. These
  scenes exercise solved rotations and constraints. Separate pointer probes
  exercise actual editing. Early images exposed open soles, an overhead crop,
  poor handshake orientation and toe deformation extending into the thigh.
  Corrected these and repeated the comparison.
- All 60 WebGL views at 493 × 493 passed the CPU comparison. Minimum silhouette
  intersection over union was 0.98579. Maximum mean absolute RGB difference
  was 0.00222 on a 0–1 scale. All vertex coordinates agreed within 0.0003 mm.
  A six-figure drag on software WebGL took 66 ms median over 15 pointer moves
  including Playwright communication and GPU synchronization. This leaves
  room to improve interactivity. Hardware frame rates remain unmeasured.
- Tested both legacy and Vue nodes on ComfyUI v0.28.0 and v0.48.0. Exercised
  direct knee and finger edits, hand-to-face contact, keyboard symmetry,
  selection, overlays, inspection, camera links, undo, cancel, reload, narrow
  layout, local guide, linked input invalidation and disabled-extension
  rendering. Corrected a hand-side mismatch after numeric joint selection.
  The current host also passed offline photo review, rejected-toolkit,
  privacy and zero-disparity fallback probes with a public test image.
- Ruff, whitespace checks and the design validator passed. Frontend and
  stereo tests passed 245 cases. Python unit tests passed 685 with two CUDA
  skips. Package validation, packing and 28 archive tests passed. The approved
  release manifest check was out of scope. Integration tests passed 52 with
  two opt-in host entries skipped. Exercised the packed archive separately
  through the repository harness on clean local clones of both tags using
  their existing CPU environments. Checked object metadata and all six
  packaged workflow families.
- Remaining limits include seams around shoulders and hips, finger overlap
  during a grasp and contact sliding on strongly deforming surfaces. Contacts
  use a joint-local offset. Overlap hints are sparse and do not prevent
  collision. Mutually incompatible constraints can retain gaps. The visual
  scenarios do not establish real-world capture accuracy or hardware speed.

## Standards

Review of the working changes against 62143bd found two medium issues.

- Toolbar rebuilds lost keyboard focus, conflicting with the focus guidance
  in DESIGN.md. The editor restores toolbar focus and the browser test checks
  that activating Skeleton leaves it focused.
- Possible duplicated code in the joint allowlists across the two validators
  and rig. Kept independent trust-boundary validation and added checks against
  the packaged pivot and finger definitions and the displayed skeleton.

## Spec

Review against the requested milestone and design found three medium issues.

- “Use shared rest pivots, smooth deformation and joint correctives.” The
  first pass only blended rotations. Shared corrective profiles now broaden
  shoulder, elbow, hip and knee caps with flexion. Deep-bend tests check
  joint width, opposite-side isolation and browser/CPU agreement.
- “Offer bilateral editing and one-shot mirroring.” Keyboard and numeric
  endpoint edits diverged from pointer edits. All three now use the same
  mirrored target solver. Regression tests exercise both wrists.
- “Report unreachable goals in scene units.” The initial warning disappeared
  after a drag and numeric goals were silent. The editor retains a selection
  warning in centimeters and checks actual endpoint distance after constraints.

Standards had two findings, highest severity medium for focus loss. Spec had
three findings, highest severity medium for missing joint correctives.
