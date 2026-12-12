# Pose Studio template library

Design and implementation plan, 2026-12-12. The baseline is `af7f31d`.
[Pose Studio in the README](../../README.md#pose-studio) describes current
behavior. See the [posing glossary](../../CONTEXT.md#posing) and
[articulation design](2026-12-12-pose-articulation-design.md) for the rig
and editing conventions. The interview confirmed the scope and editing
choices below. The candidate names, split by size, module boundaries and
resource limits are proposals to test. The [implementation record](#implementation-record)
tracks the completed local candidate. No release has been published.

## What the artist can do

Keep **Stand**, **Sit**, **Crouch** and **Reach** in the Body inspector.
Add **Browse poses** and **Save pose**. Search by name or tag, filter by
style and figure count, compare mannequin previews, mirror a pose and edit
the result. **My poses** lets the artist reuse their edits.

Cover one to six figures. Give everyday, portrait, fashion, action, dance,
yoga and floor poses comparable space. A complex pose should change how
the body carries weight, twists, reaches or touches another figure. A
different camera angle, body build or reflection counts as the same pose.

## Collection and milestones

Plan for **200 new solo and group templates plus 24 partial poses**.
The [shortlist](2026-12-12-pose-template-shortlist.md) names every candidate.
Keep the four existing shortcuts available separately. Additional collections
can use the same format and checks.

| Cumulative milestone | Solo | Pair | Three | Four | Five | Six | Full total | Partial |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pilot | 7 | 1 | 1 | 1 | 1 | 1 | 12 | 0 |
| First collection | 56 | 20 | 6 | 6 | 6 | 6 | 100 | 24 |
| Second collection | 112 | 40 | 12 | 12 | 12 | 12 | 200 | 24 |

1. **Test 12 challenging poses first.** Write placement, mirroring and
   contact tests, then implement the reusable template reader and draft
   preview. Validate the cases below on mixed builds before authoring
   the rest of the collection.
2. **Finish the editor with the pilot.** Add search, role assignment,
   constraint review, partial selection, personal saving and file transfer.
   Qualify one saved example of each kind in another workflow and another
   browser profile. Include one finger and a noncontiguous joint selection.
3. **Reach 100 full and 24 partial poses.** Add the remaining 88 full
   entries and the four sets of six partial poses. Review the contact and
   silhouette checks per batch. Exercise the picker and package on both
   supported ComfyUI frontends.
4. **Reach 200 full poses.** Add the second 100 and repeat the same review.
   Measure cold open, filtering, preview cost and memory with the full
   library and an additional personal collection. Replace weak entries
   before counting the collection complete.

### Pilot review

| Candidate | What must be visible or measurable |
| --- | --- |
| Tie a shoelace | Deep hip fold, bent knee, both hands near one shoe without going through the shin |
| Chin in palm | Hand under chin, fingers beside the cheek and a credible elbow angle |
| Runway pivot | Opposing hip and shoulder turns with the weight over the supporting foot |
| Sprint start | Offset feet, low hips, forward torso and fingertips near the ground |
| Split leap | Distinct front and trailing legs with visible clearance in the air |
| Crow balance | Both palms supporting the body, bent arms and lifted feet |
| Reclining spinal twist | Back close to the floor, bent legs to one side and shoulders counterturned |
| Dance dip | One supporting role and one leaning role with a reachable hand on the back |
| Help a friend walk | One figure between two helpers, each with a clear shoulder or arm contact |
| Dance ripple | Four different phases of one gesture visible together in a single still |
| Fan of five | A central figure and two flanking pairs with clear faces and arm lines |
| Team hands in | Six figures around one reachable hand stack with distinct heights and no circular dependencies |

## Evidence behind the plan

- [The current buttons](../../web/pose_studio/controls.mjs) replace joint
  rotations and clear automatic foot plants. They leave the figure at its
  original height. Starting from the [standing fixture](../../tests/fixtures/pose_studio/standing.json)
  with no pins, the left sole measured **43.0 cm** above Floor Y after
  Sit and **42.6 cm** after Crouch. Applying the same rotations to Slim
  and Broad gave gaps from 40.6 to 45.4 cm. A fixed downward shift would
  fit only one build. Add a regression through the actual button path.
- [The articulation trials](../../tests/feasibility/pose_studio/articulation.mjs)
  already exercise kneeling, a handshake, finger curl and other useful
  starting points. Their placements and camera settings are specific to
  the test scene. Adapt the pose ideas to the selected figures.

### How to use the books

The initial survey sampled local contents pages and chapter lists.
Portrait material separates chair sitting, floor sitting and leaning.
Drawing references emphasize opposing shoulder and hip angles. Yoga
distinguishes prone, supine, quadruped and balance positions. The action
material includes climbing, running and jumping.

For each authoring batch, compare several relevant examples by hand.
Identify the weight-bearing points, line of action, relative depth of
overlapping limbs and hand shapes. For example, compare a runway pivot
with a dancer's turn. The supporting foot, shoulder angle and free leg
should explain the difference even without clothes, props or a special
camera angle. Use a second viewing angle to check invented depth.

Author original arrangements on the pack rig. Record the support, intent
and review result for each entry. Keep books, scans, photos, extracted
pages, local paths and private indexes outside the repository, package
and workflow. Render previews from the rig. Built-ins work offline without
access to the books or photo toolkit.

## Browsing and trying a pose

1. Open **Browse poses** from the selected figure. Reuse the editor's
   [review dialog](../../web/pose_studio/review.mjs) and the
   [design system](../../DESIGN.md#rich-editors-and-reports) for a responsive
   grid and a larger inspection view. Keep the graph node compact.
2. Offer **Built-in** and **My poses**, a search box, and combinable filters
   for full or partial pose, region, figure count, style and support.
   Searching for `twist` with **Floor** should surface a reclining twist.
   A two-figure dance search
   should find a dip. Show result count, clear filters and useful empty
   states. Give every tile a text name, figure count and keyboard selection.
3. Frame the whole arrangement on neutral mannequins from an angle that
   separates limbs. For a partial pose, frame the affected area closely.
   Mark implied supports such as a chair. Selecting a tile previews
   the result with the actual figures in a temporary copy. Allow orbit and
   **Mirror**. The inspection view can fit a crowd without moving a saved
   camera. Warn if the selected output crops the result.
4. **Use pose** accepts the reviewed result as one undoable draft edit.
   **Back** or Escape discards the preview and restores focus. The outer
   **Apply** and **Cancel** retain their existing meanings. Repeated previews
   must leave the undo stack, capture evidence and queued graph untouched.
5. Render only visible tiles, reusing one scratch canvas and a bounded
   thumbnail cache. Keep the interactive preview separate. Stop pending
   draws on filter changes or close, release buffers and retain text labels
   if a thumbnail fails. Measure first visible results, scrolling and memory
   on the full collection before choosing a cache size.

## Placement and roles

**Keep placement** is the default. Keep the selected figure's X, Y, Z
and facing. Apply the template's body tilt where required, such as for a
reclining pose. Show the change before acceptance. Keep the four shortcuts
fast for unconstrained figures and retain their current placement behavior.

**Fit to floor** is an explicit option for grounded poses. Also offer it
after using a shortcut such as Sit. Compute the vertical adjustment from
the actual figure's intended supports and the scene's Floor Y. Preserve
horizontal position and heading. Show the displacement and any remaining
gaps. Keep the shared floor fixed. Preserve intentional clearance in jumps
and the seat height implied by chair poses. Skip fitting for partial poses.

For a group, assign the selected figure to an anchor role. Show each
remaining role with **Choose figure** or **Add new**. Allow swapping roles.
Require a different figure for each role and show the resulting count.
Use relative positions and headings in the anchor's frame. Adapt spacing
to the actual builds, preview all moves and fit each grounded role to its
declared supports when requested. Keep unassigned figures unchanged.

For example, **Team hands in** needs six roles. With four figures in the
scene, the artist can assign all four and add two. Leaving one existing
figure out would require seven figures. Disable **Use pose** and show the
missing capacity without deleting, replacing or adding anyone. At six
figures the artist can still use the template by assigning all six.

### Constraints and contact

- Keep explicit pins, planted feet and surface contacts by default. Compare
  the candidate with the current draft. List conflicts by figure and joint,
  show the gap in centimeters and preview **Keep** or **Release** per
  conflict. Release only after explicit selection. Recompute automatic
  plants on the affected chains after fitting and honor Auto plant feet.
- Map template contacts to actual figure IDs after assignment. Use
  directional attachments supported by the existing solver. For the hand
  stack, establish the lowest hand first, then target the others in order.
  Never require two hands to drive one another. Detect conflicting targets
  and cycles before following contacts. Preserve unrelated constraints.
- Check incoming contacts as well as outgoing ones. If a bystander's
  hand follows a moving shoulder, do not let the solver silently move
  that bystander. Flag the conflict and require the artist to include the
  figure, release the contact explicitly or change the assignment.
- Solve on a copy, with explicit pins taking priority. Report remaining
  gaps and overlaps. Never stretch a limb, enable a joint override silently
  or claim an unreachable contact succeeded. Block invalid mappings,
  unresolved destructive conflicts and changes outside the selected scope.
  Make a failed preview recoverable without altering the draft.

## Partial poses

**Save pose → Selected parts** works on one figure. Combine named regions
with arbitrary joints. Offer independent left and right hands, arms, legs
and feet, plus torso and head/neck. Expand a finger to its three joints
or pick just one knuckle. Show the exact joint list, including the boundary
between arm and hand or leg and foot. Store an explicit selection and the
local rotation for every selected joint, including neutral rotations.
Use the same selection when saving part of a full template after editing.

For example, save a straight left index finger and a head tilt. Mirroring
targets the right index finger and reflects the head tilt. Applying to
a clenched hand straightens those three finger joints and leaves the
thumb and other fingers curled. The arm and torso retain their local
rotations. A change to a parent can naturally move its descendants in
space. Preserve all unselected local rotations and the figure's placement.
Disable whole-body reach and editing symmetry for this operation. Preview
any incompatible hold instead of letting the solver change other joints.

## My poses and portable files

**Save to My poses** writes immediately, independently of scene Apply.
Show that confirmation in the editor. The artist can save a variation,
cancel the scene and still find the variation in another workflow.
Scene undo and redo do not edit the library. Offer rename, save as a copy,
confirmed replacement and confirmed deletion for personal entries. Built-ins
remain read-only.

- **Save selection.** Choose one to six figures, or selected parts of one.
  For a group, choose an anchor and name the roles. Save hands, bends,
  relative placement and internal surface contacts with the pose. Store
  support intent without world coordinates. Show excluded external holds.
  For a partial pose, restrict data to the chosen joints and applicable
  bend hints. Preserve the destination's expression and gaze.
- **Exclude private or scene-specific data.** Omit original figure IDs and
  names, shape, limb lengths, world pins, absolute placement, cameras,
  backgrounds, file paths, photos, calibration and capture records.
  Use neutral role labels unless the user names them. Show the exported
  name, roles and tags so the user can review their own text.
- **Local persistence.** Follow [ADR 0011](../adr/0011-keep-pose-templates-independent-of-workflows.md).
  Use a namespaced IndexedDB store, scoped to the browser profile and
  ComfyUI origin. Display a backup reminder. Explain that other users of
  the same browser profile and origin can see the library. If unavailable
  or full, keep the draft, built-ins and file export usable. Never silently
  evict someone's saved poses or display success after a failed write.
- **Transfer.** Export one entry, a selection or the whole personal library
  as a versioned JSON download. Read only files the user chooses. Preview
  the names, counts, errors and duplicates before import. Default to keeping
  both with a new local ID. Allow skipping or explicitly replacing a
  personal entry. Import in one transaction, without applying to the scene.
- **Bounds to test.** Start with 256 KiB per entry, 512 entries and 16 MiB
  total UTF-8 JSON including the envelope for a library or backup. Keep a
  full backup importable under the same limits. Check byte size before
  decoding and reject invalid UTF-8, duplicate keys, excessive nesting,
  unknown versions or fields, unsafe references, invalid joints, nonfinite
  numbers and unsupported attachments. Bound names, tags and role labels.
  Treat all labels as plain text. Regenerate previews locally. Accept no
  embedded media, executable data or external resource references.

Loading built-ins uses packaged resources on the ComfyUI origin. Personal
writes go to browser storage and explicit file downloads only. No server
library, upload endpoint, book scanner or photo analysis is required.

## Workflow compatibility

Keep the executable V1 node, scene revisions 1 and 2, existing widget order,
six-figure limit and eight output cameras. Validate the completed candidate
before entering [draft history](../../web/pose_studio/editor.mjs). Save
solved rotations, placement and ordinary constraints through the existing
revision 2 path. Opening an old workflow never reapplies a template.

Keep template names, lookups, library state and previews outside the
executable scene. An applied scene must render after the template is
renamed or deleted, on a different computer or with the extension disabled.
Do not alter output order, camera links, crops, backdrop or `camera_layout`.
Preserve figure identity, name, proportions and individual limb lengths.
Use the existing measurement comparison so changed measured positions
become **Edited** and an undo restores their evidence. New figures inherit
no capture records. See [ADR 0009](../adr/0009-keep-pose-capture-in-the-browser.md)
and [ADR 0010](../adr/0010-preserve-pose-studio-camera-links.md).

## Engineering approach

Keep the work in [`web/pose_studio/`](../../web/pose_studio/). Proposed
module boundaries follow the current editor. No new node, runtime dependency
or generated asset build is needed.

| Part | Work |
| --- | --- |
| Catalog | Separate the searchable index from pose data. Give each entry an internal ID, label, style, support, tags, figure count and inspection angle. Derive figure count from the pose and check index consistency. |
| Template data | Use a versioned, data-only format for built-ins and personal entries. Express joints as local unit quaternions, with explicit bend directions, relative transforms and declared supports. Use template-local references for contacts. |
| Personal collection | Keep validation and conversion separate from browser storage and downloads. Validate stored records on read as well as import. Store format and rig revisions independently and report unsupported revisions without overwriting the original. |
| Application | Build a candidate from the original draft on each change. Use `rig.mjs`, `posing.mjs` and `mesh.mjs` for proportions, reach, contacts and surface checks. Validate resulting scene text with `scene.mjs`. Return the candidate, warnings and changes for review. |
| Editor | Wire the inspector in `controls.mjs` to a library dialog. Reuse `preview.mjs` and the transaction and measurement paths in `editor.mjs`. Keep dialog styles scoped in `studio.css`. |

**Mirror** reflects the whole arrangement in its local left/right plane.
Swap both sides from the same source, reflect centerline twist and lean,
finger joints, bend directions, offsets and contact targets. Keep the
assigned figures in their roles. Never reflect existing world pins. The
current [one-sided mirror](../../web/pose_studio/rig.mjs) copies one side
over the other and would destroy an asymmetric pose if used twice.
Test that reflecting twice restores the original geometry.

Separate authored supports from persistent constraints. A knee or palm
touching the floor is a geometric requirement at placement time. The rig
only has foot plants, endpoint pins and hand-to-body contacts. Check the
deformed surface from multiple angles. A joint center alone can put the
skin below the floor. Mark jumps as airborne and account for the whole
figure's tilt in lying and inverted poses.

## Verification plan

- **Catalog checks.** Enforce unique IDs, accurate filters, valid labels,
  valid joint names and bounds, finite transforms and resolvable contact
  targets. Flag near-duplicate silhouettes and mirrored copies for review.
  Do not ship a thumbnail that hides a broken pose from a second angle.
- **Fit checks.** Start with Neutral, Slim and Broad, then mixed heights,
  unequal limb lengths, a rotated anchor and nonzero Floor Y. Measure
  declared support and contact gaps in centimeters. For the pilot, try a
  1 cm tolerance for ground contact after fitting and 2 cm for intentional
  hand contact on standard builds. Review the measurements alongside the
  images before fixing tolerances. Include an extreme build where a
  contact cannot be reached and verify the warning.
- **Selection checks.** Compare every unselected joint and unassigned
  figure before and after use. Exercise neutral fingers over a fist, one
  knuckle, mirrored mixed regions, a pin on a fingertip, cross-group holds,
  a cyclic contact and an over-capacity group. On failure the draft and
  both history stacks must remain unchanged.
- **Personal library checks.** Save and cancel, reopen another workflow,
  export and reimport on a clean profile, then delete the original and
  render the applied scene. Compare the solved poses and check exported
  fields against the allowlist. Test invalid files, duplicates, unsupported
  versions, unavailable storage, quota failures and interrupted writes.
- **Visual review.** Extend the [articulation probes](../../tests/feasibility/pose_studio/README.md#production-probes)
  to load actual library entries. Inspect front, side, rear and oblique
  renders for balance, readable hand shapes, intersections and accidental
  gaps. Compare WebGL and CPU output with the existing silhouette overlap
  threshold above 0.975 and normalized mean RGB error below 0.01. Both
  renderers can agree on a bad pose, so retain human review.
- **Editor checks.** Exercise light and dark themes, narrow and wide layouts,
  keyboard, focus return, cancelled previews, repeated mirroring, one-step
  undo and redo, Apply, Cancel, queue during preview and rejection of a
  stale or linked scene. Check clone, reload, old scenes, camera wires and
  rendering with the extension disabled on both supported frontend modes.
- **Distribution.** Update [node help](../../web/docs/LFGG_PoseStudio/en.md),
  README behavior and file access notes, and the [archive inventory](../../tests/package/test_archive.py).
  Verify packaged resources and absence of private material. Run
  `node --test tests/frontend/pose*.test.mjs`, Ruff, unit tests, validation,
  packing, archive tests and the [documented integration checks](../../README.md#develop-and-qualify)
  against the minimum and current supported ComfyUI versions. Recheck the
  supported hosts before implementation. Publishing is separate.

## Implementation record

- Stage 1, 2026-12-12. Authored the twelve pilot arrangements after visual
  reference review. Four-angle inspection prompted changes to the tying
  foot, sprint fingertips, crow knees and dip contact. On Neutral, Slim
  and Broad anchors with a rotated heading and raised/lowered placement,
  fitted mesh minima and directed hand targets pass the 1/2 cm tests.
  This measures the lowest surface, not every secondary weight-bearing
  point. All 48 pilot views passed the production CPU comparison at
  384 px (minimum overlap 0.9780, maximum mean error 0.0021).
  Continue with the personal format, selection and browser review paths.

- Stage 2. Library editor and IndexedDB transfer implemented. The pilot
  browser probe passed on both local hosts (0.28.0 and 0.48.0), both
  renderer settings. It exercised Sit and Fit to floor, a dip, mirror,
  unchanged prompt during review, undo/redo, group save, cancel and
  clean-profile file transfer. First thumbnail took 203–250 ms. Repeat
  with the full catalog. Partial selection, hostile files and incoming
  holds have focused Node tests.

- Stage 3. Reached 56 solo, 20 pairs, six each for 3–6 figures and 24
  partials. Reviewed four-view sheets and corrected the high five, relay
  pass, turn, arch and counterbalance. Rechecked neutral contact residuals.
  First collection picker passed on both hosts in both modes, 213–293 ms
  to first visible image. Package tests passed after marking the new
  runtime modules intent-to-add for the tracked-file packer.

### Stage 4 · Local qualification, 2026-12-12

Completed all 112 solos, 40 pairs, 12 arrangements each for three, four,
five and six figures, and 24 partials. The four shortcuts remain separate.
The [per-entry review](2026-12-12-pose-template-review.md) records intent,
supports, renderer comparisons and neutral fit warnings. Reference review
informed the weight shifts, folds, hand shapes and lines of action. The
source books and extracted images stayed outside the checkout and archive.

- Inspected front, side, rear and gallery views. Refined the hip and
  forearm in Curl on one side, wrist placement in low supports, the
  bridge, kneeling poses and group contacts. The side view compresses
  some lines of dancers. Orbit or the gallery angle separates the roles.
  Keep placement can put a low dive below Floor Y. Fit now lifts an
  intersecting airborne role to 5% of its height above the floor and
  leaves existing clearance unchanged.
- All 896 WebGL views passed the CPU comparison. Minimum overlap was
  0.982527 and maximum mean RGB error was 0.001713 rounded up.
  Dancers in a V initially scored 0.9736 at 512 px. To give small figures
  more pixels the comparison uses 768 px for five and six figures and
  512 px otherwise. The V scored 0.98348 at 768 px. No production
  resolution or acceptance threshold changed.
- On the neutral fixture every grounded role's lowest surface was within
  1 cm and all directed hand targets were within 2 cm. Thirty arrangements
  still triggered secondary support or automatic sole warnings, up to
  2.8 cm. Check especially the side lounge, shoulder roll and side plank.
  Review reports gaps and possible overlaps. It cannot certify balance or
  prevent every intersection. Unusual builds can need manual adjustment.
- On ComfyUI 0.28.0 and 0.48.0, Chromium exercised both node renderers,
  light/dark and narrow/wide layouts, keyboard selection and focus return,
  cancellation, mirror, undo/redo, camera links, stale scene rejection,
  queue during preview, clone, reload and extension-disabled output.
  The browser probe saved a solo, a pair, a finger and a mixed selection,
  cancelled the draft, opened a fresh graph, transferred a backup between
  profiles, used a saved pair and deleted it without changing the scene.
- Across the four final picker runs the first image took 204–236 ms,
  the last tile after a jump to the end 991–1628 ms, filtering 12–22 ms
  and pair preview 136–189 ms. The gallery caches 48 small thumbnails and
  reduces tessellation only for tiles. With 224 extra personal entries
  the two coarse Chromium heap readings stayed at 109.0 and 97.4 MB
  respectively. These samples cannot establish a long-term memory bound.
- Passed all 100 frontend Pose Studio checks, Ruff, 685 Python unit
  tests (2 skipped), node validation, packing and 28 package tests
  (1 skipped). Both packed CPU integration runs passed 53 tests each
  (1 skipped each). The 22 packaged studio resources matched source bytes.
  The archive contains no reference material. Release approval and
  publication remain outside this implementation.
