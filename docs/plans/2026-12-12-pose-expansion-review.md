# Pose Studio expansion review · 2026-12-12

The [authoring record](2026-12-12-pose-expansion.md) tracks counts and
revisions. The [shortlist](2026-12-12-pose-expansion-shortlist.md) lists each
action and support. The [original review](2026-12-12-pose-template-review.md)
is the historical baseline for the first 224 entries.

## Mesh inspection and renderer checks

Used the [production probes](../../tests/feasibility/pose_studio/README.md#template-library)
on the standing fixture. Inspected the new skinned mannequins from front,
side, rear and gallery angles, with tighter framing on selected joints and
finger shapes. Reviewed altered originals again. Looked for limbs disappearing
into the torso, the wrong end of a foot bearing weight, shoulders collapsing
under an inversion, hands missing a target and faces hidden by a partner.
For example, lowered a tucked leg in the inverted stag, moved a trailing
hand clear of a seat and separated the supporting arm and pelvis in the
seated side bend. A final adjustment to the teacher in Guide a drawing hand
distributed the lean between spine and chest to stay inside joint limits.

The 448 final scenes produced 1,792 WebGL views including 896 new ones.
Compared every view with the production CPU renderer. All vertex checks
passed at 0.0000003 m absolute tolerance with no relative allowance.

| Set | Views | Lowest silhouette IoU | Highest normalized mean RGB error |
| --- | ---: | ---: | ---: |
| Original, with revisions | 896 | 0.982527 | 0.001711 |
| New | 896 | 0.985473 | 0.001719 |
| Required per view | | > 0.975 | < 0.01 |

Kept the original resolution rule throughout. Five and six figures use
768 px square frames and all others use 512 px. Small outlines are more
sensitive to pixel rounding. The original Dancers in a V measured 0.9736
at 512 px in the earlier study. There was no per-entry resolution override.
Inverted bookends had the lowest new overlap. Family around a rocker had
the largest new color difference.

## Body profiles and contacts

Ran 400 full arrangements on five profiles using Fit to floor. A mixed
cast alternates Slim and Broad starting with Slim, so a mixed solo is Slim.
Dimensions below give height in meters followed by build, shoulder and hip
multipliers. Custom uses Neutral with leftShoulder 0.84, rightElbow 1.17,
leftHip 1.20 and rightKnee 0.85. The extreme height regression also checks
that 0.8 m and 2.6 m partners can report a missed hold. Partials retain
placement and were tested separately on both sides.

- Neutral uses 1.76, 1, 1, 1.
- Slim uses 1.68, 0.82, 0.9, 0.95.
- Broad uses 1.86, 1.16, 1.15, 1.

Each row covers 200 arrangements. Warning counts include small automatic
plant and hand residuals above 0.5 cm. Support misses count arrangements
with a declared surface or automatic sole residual over 1 cm. Hand misses
use the distance from the solved hand to the declared joint plus its local
offset. The last three columns can overlap. Classifications use the raw
sole and hold distances before display rounding.

| Set | Profile | Warned | Max sole cm | Max hand cm | Support misses | Hand over 2 cm | Possible overlap |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | Neutral | 6 | 0.915 | 0.237 | 3 | 0 | 0 |
| Original | Slim | 15 | 1.785 | 1.536 | 8 | 0 | 1 |
| Original | Broad | 36 | 1.225 | 1.775 | 17 | 0 | 0 |
| Original | Mixed | 25 | 1.785 | 5.392 | 12 | 2 | 3 |
| Original | Custom | 45 | 1.683 | 6.526 | 37 | 3 | 1 |
| New | Neutral | 5 | 0.721 | 0.659 | 0 | 0 | 0 |
| New | Slim | 2 | 0.537 | 0.718 | 0 | 0 | 0 |
| New | Broad | 59 | 0.924 | 0.526 | 0 | 0 | 0 |
| New | Mixed | 35 | 0.873 | 1.850 | 0 | 0 | 0 |
| New | Custom | 55 | 1.701 | 10.987 | 40 | 8 | 3 |

There are 79 directed holds across 53 new arrangements and 40 holds
in the first collection. None missed the standard-build target. Changing
depth, reach and torso inclination reduced the largest new alternating-height
miss from 11.49 cm to 1.85 cm. Adjusting turnout and ankle roll reduced the
Broad automatic sole distance in Goddess with an eagle wrap from 1.00994 to
0.584 cm. All five remaining new Neutral warnings stay below 1 cm.

The custom fixture deliberately changes left and right limb lengths
independently. Forty-nine new arrangements need review for support,
reach or overlap in this fixture. The largest examples are an 11.7 cm
palm gap in Push up to a pike and a 10.99 cm missed hold in Assist a rise
from a bench. Floor fitting translates a figure as a unit. It cannot
lengthen a shorter limb to meet another support. Inspect these poses in
the draft and adjust the stance, reach or role assignment. Chairs, walls
and objects are implied. A joint target can be met even when fingers or
clothing would intersect. Some side views obscure faces or a far limb.
The mesh and overlap checks do not simulate balance, force or collisions.

## Similarity review

Checked exact and reflected signatures, local angle bounds, and the
existing 3.5 cm solo landmark test. The new comparison sorts corresponding
landmark distances within a cast and compares sorted pelvis separations.
It discounts global heading, translation and role order. Tested each new
full pose against both orientations of every earlier full pose of the same
size. The regression floor is 5 cm RMS. Visually reviewed close cases
below 7.5 cm, including poses supported on different surfaces.

Reworked Hands cupped to call against Frame the face with both hands
(3.49 cm initially), Ballroom closed frame against Reunion with arms
around shoulders (4.75 cm), and Standing knee cradle against Supine with
one knee drawn in (4.94 cm). Changed the stance, leg opening, arm span or
partner relationship. Also separated the jar and towel gestures and the
box lift and sweater reach. The remaining nearest pairs have different
weight paths, goals or contact points.

| Closest comparisons after revision | RMS cm |
| --- | ---: |
| Standing knee cradle and Supine with one knee drawn in | 5.19 |
| Reassuring squeeze from the aisle and Kiss on the crown | 5.78 |
| Heel lead in a soft shoe and Backward step through a sleeve | 6.40 |
| Reassuring squeeze from the aisle and Guide a drawing hand | 7.10 |
| Open a stubborn jar and Adjust a cuff mid-stride | 7.30 |

## Browser and package qualification

Ran the studio, fallback and library probes on loopback CPU hosts with
the inspected archive and fresh Chromium profiles. The two configurations
were legacy nodes with dark controls at 1440 × 920 and Vue nodes with
light controls, including a 640 × 840 preview layout check. Both kept the
dialog inside its viewport. Exercised keyboard selection and focus return,
mirror, placement, undo and redo, cancellation, preview during queueing,
clone, reload, camera wires and fan-out. With the extension disabled the
saved workflow reproduced the CPU output digests. Saved and transferred a
solo, pair, finger and noncontiguous selection between profiles, restored a
pair in a fresh graph and deleted the personal copy without changing the
scene. Backup version 1, rig 2 and the workflow format are unchanged.

Times are milliseconds from a single run per host and mode. Open measures
the Browse poses click. First image includes that click. Jump times the
last tile after scrolling to the end. Search revisits that tile by tag and
name and verifies its image data. Filter narrows the list to dip. Preview
waits for Use pose on Dance dip.

| Host | Mode | Open | First image | Jump | Search | Filter | Preview |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.28.0 | Legacy | 56 | 330 | 365 | 51 | 23 | 182 |
| 0.28.0 | Vue | 35 | 270 | 1669 | 43 | 20 | 172 |
| 0.48.0 | Legacy | 41 | 265 | 1091 | 40 | 14 | 177 |
| 0.48.0 | Vue | 33 | 233 | 1905 | 53 | 31 | 230 |

The [first study](2026-12-12-pose-template-library.md#implementation-record)
reported 204–236 ms for the first image, 991–1628 ms for the jump,
12–22 ms for filtering and 136–189 ms for preview. Cold images generally
took longer in this run. The slowest jump took 1.905 s. That measures
image availability after a jump, not frame rate. Timings include automation
and vary with machine load. No change to the 48-entry cache, visible tile
queue or production tessellation. Equal image data on the filtered tile
checks consistency without counting internal cache hits.

After importing another 448 personal copies in each legacy profile, the
last entry was searchable. Three open, search, preview and close cycles
took 199, 210 and 185 ms to the first image on 0.28.0 and 179, 165 and
174 ms on 0.48.0. Chromium reported the same coarse JS heap bucket before
and after on each host, 76.6 MB and 68.0 MB respectively. The earlier
224-copy run reported 109.0 MB and 97.4 MB. These snapshots cannot show
peak allocation, prove a memory improvement or rule out a slow leak.

- Passed all 107 Pose Studio tests and the full run of 16 frontend files.
- Ruff passed. Python unit tests had 685 passes and two skips.
- Node validation and packing passed. Package tests had 28 passes and one skip.
- Both exact ComfyUI tags passed 53 packed CPU integration tests with one
  skip each. GPU execution was outside this qualification.
- Inspected all 92 archive entries. All 23 Pose Studio resources matched
  source bytes. The only packaged image was the existing public
  `workflows/load_and_crop_image.png`. No books, extracted pages, private
  paths, review renders or temporary indices were included.
- Matched the final fitted figures and contact references against all 448
  rendered scenes, normalizing the fresh figure IDs by role. No release
  or publication took place.

## Entry records

Each row passed all four comparisons. Overlap is the minimum across views
and RGB the maximum. Roles follow assignment order starting at 1. Holds
give the source hand and target joint. Hand cm is the largest measured
error on the three standard builds. A dash indicates no such hold or no
warning. The neutral warnings use the editor's rounding. The mixed and
custom results are separate below.

### Original corrections

Compared IDs and supports in order against `86a78ce`. The following table
includes all 29 edited arrangements plus unchanged entries that still warn.
The original 30 neutral warnings fell to six. The remaining over-target
surfaces are the shoulders in Reclining spinal twist and the bearing palms
in Low landing on one hand and Side plank with lifted leg. The editor still
reports these. No change to contact rules, solver thresholds or supports.

| ID | Category | Roles and supports | Holds | Overlap | RGB | Hand cm | Neutral warnings |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| `tie-a-shoelace` | Everyday | Knee | — | 0.996067 | 0.001171 | — | — |
| `reclining-spinal-twist` | Floor | Back | — | 0.992164 | 0.001027 | — | F1 shoulders gap 1.1 cm |
| `help-a-friend-walk` | Everyday | Walker · Feet, Left helper · Feet, Right helper · Feet | 1.leftHand → 2.leftShoulder, 1.rightHand → 3.rightShoulder | 0.993789 | 0.001711 | 0.035 | — |
| `fan-of-five` | Portrait | Center · Feet, Wing 1 · Feet, Wing -1 · Feet, Wing 2 · Feet, Wing -2 · Feet | — | 0.989320 | 0.001317 | — | — |
| `team-hands-in` | Everyday | Role 1 · Feet, Role 2 · Feet, Role 3 · Feet, Role 4 · Feet, Role 5 · Feet, Role 6 · Feet | 2.leftHand → 1.leftHand, 3.leftHand → 2.leftHand, 4.leftHand → 3.leftHand, 5.leftHand → 4.leftHand, 6.leftHand → 5.leftHand | 0.996696 | 0.001360 | 0.042 | — |
| `seated-forward-lean` | Portrait | Chair | — | 0.995071 | 0.001177 | — | F1 left sole gap 0.9 cm |
| `asymmetric-hip-shift` | Fashion | Feet | — | 0.993919 | 0.001102 | — | — |
| `low-landing-on-one-hand` | Action | Palm | — | 0.995107 | 0.001145 | — | F1 left palm gap 1.3 cm |
| `open-chest-arch` | Dance | Feet | — | 0.993148 | 0.001121 | — | — |
| `twisted-low-lunge` | Yoga | Knee | — | 0.994539 | 0.001255 | — | — |
| `bridge` | Yoga | Shoulders | — | 0.995861 | 0.001112 | — | — |
| `side-lounge-on-one-elbow` | Floor | Side | — | 0.994309 | 0.001147 | — | — |
| `seated-knees-to-chest` | Floor | Seat | — | 0.996765 | 0.001201 | — | — |
| `low-central-crouch-and-two-reaches` | Action | Role 1 · Feet, Role 2 · Feet, Role 3 · Feet | — | 0.991796 | 0.001519 | — | — |
| `running-start-in-staggered-lanes` | Action | Role 1 · Feet, Role 2 · Feet, Role 3 · Feet, Role 4 · Feet | — | 0.987693 | 0.001381 | — | — |
| `staggered-jumping-sequence` | Action | Role 1 · Feet, Role 2 · Feet, Role 3 · Airborne, Role 4 · Airborne, Role 5 · Feet | — | 0.988285 | 0.001163 | — | — |
| `floor-to-standing-wave` | Dance | Role 1 · Seat, Role 2 · Knees, Role 3 · Feet, Role 4 · Feet, Role 5 · Feet, Role 6 · Feet | — | 0.989108 | 0.001296 | — | — |
| `crouch-to-pick-up-keys` | Everyday | Feet | — | 0.996139 | 0.001200 | — | — |
| `deep-second-position-plie` | Dance | Feet | — | 0.993801 | 0.001142 | — | — |
| `side-plank-with-lifted-leg` | Yoga | Palm | — | 0.992634 | 0.001203 | — | F1 left palm gap 1.4 cm |
| `half-roll-onto-a-shoulder` | Floor | Shoulders | — | 0.993768 | 0.001125 | — | — |
| `walk-under-one-umbrella` | Everyday | Lead · Feet, Partner · Feet | — | 0.991662 | 0.001459 | — | — |
| `seated-back-to-back` | Portrait | Lead · Seat, Partner · Seat | — | 0.994482 | 0.001256 | — | F2 left sole gap 0.7 cm |
| `wheelbarrow-balance` | Action | Lead · Palms, Partner · Feet | 2.leftHand → 1.leftAnkle, 2.rightHand → 1.rightAnkle | 0.992516 | 0.001159 | 0.021 | — |
| `tandem-rowing` | Action | Lead · Seat, Partner · Seat | — | 0.992351 | 0.001278 | — | F2 left sole gap 0.7 cm, F2 right sole gap 0.7 cm |
| `three-way-high-five` | Everyday | Role 1 · Feet, Role 2 · Feet, Role 3 · Feet | 2.leftHand → 1.leftHand, 3.leftHand → 2.leftHand | 0.993294 | 0.001373 | 1.775 | — |
| `circular-seated-stretch` | Yoga | Role 1 · Seat, Role 2 · Seat, Role 3 · Seat | — | 0.991012 | 0.001305 | — | — |
| `crouched-group-selfie` | Portrait | Role 1 · Feet, Role 2 · Knees, Role 3 · Feet, Role 4 · Feet | — | 0.993957 | 0.001529 | — | — |
| `falling-domino-dance` | Dance | Role 1 · Foot, Role 2 · Foot, Role 3 · Foot, Role 4 · Foot | — | 0.984323 | 0.001412 | — | — |
| `standing-arch-over-a-seated-pair` | Dance | Role 1 · Feet, Role 2 · Feet, Role 3 · Seat, Role 4 · Seat | — | 0.990251 | 0.001406 | — | — |
| `three-levels-of-a-cast-portrait` | Portrait | Role 1 · Seat, Role 2 · Seat, Role 3 · Chair, Role 4 · Feet, Role 5 · Feet, Role 6 · Feet | — | 0.994595 | 0.001421 | — | — |

### New solo poses

| ID | Category | Roles and supports | Holds | Overlap | RGB | Hand cm | Neutral warnings |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| `stork-with-a-square-arm-frame` | Fashion | Foot | — | 0.994156 | 0.001094 | — | — |
| `surrender-with-open-palms` | Portrait | Knees | — | 0.994840 | 0.001157 | — | — |
| `thread-a-trouser-leg` | Everyday | Foot | — | 0.993733 | 0.001098 | — | — |
| `straddle-a-chair-backwards` | Seated | Chair | — | 0.994537 | 0.001084 | — | — |
| `corkscrew-vault-release` | Action | Airborne | — | 0.991939 | 0.001089 | — | — |
| `tilted-attitude-turn` | Dance | Foot | — | 0.991394 | 0.001095 | — | — |
| `stag-handstand` | Yoga | Palms | — | 0.993663 | 0.001104 | — | — |
| `rock-to-a-diagonal-tuck` | Floor | Back | — | 0.993236 | 0.001093 | — | — |
| `lapels-in-a-crosswind` | Fashion | Feet | — | 0.993386 | 0.001106 | — | — |
| `coat-flung-over-one-shoulder` | Fashion | Foot | — | 0.992635 | 0.001126 | — | — |
| `catwalk-kneel-with-a-long-train` | Fashion | Knee | — | 0.991605 | 0.001132 | — | — |
| `hooked-heel-and-visor` | Fashion | Foot | — | 0.993136 | 0.001110 | — | — |
| `wide-hinge-with-elbows-back` | Fashion | Feet | — | 0.993987 | 0.001151 | — | — |
| `backward-step-through-a-sleeve` | Fashion | Foot | — | 0.993571 | 0.001093 | — | — |
| `perch-on-the-chair-back` | Fashion | Chair | — | 0.992701 | 0.001072 | — | — |
| `low-diamond-with-hands-inside` | Fashion | Feet | — | 0.995337 | 0.001177 | — | F1 left sole gap 0.7 cm, F1 right sole gap 0.7 cm |
| `corset-twist-on-one-leg` | Fashion | Foot | — | 0.993006 | 0.001095 | — | — |
| `profile-with-forearms-on-glass` | Fashion | Wall | — | 0.993280 | 0.001093 | — | — |
| `kneeling-crescent-frame` | Fashion | Knees | — | 0.993414 | 0.001129 | — | — |
| `toe-flick-with-trailing-wrists` | Fashion | Foot | — | 0.992965 | 0.001116 | — | — |
| `floor-runway-with-a-long-slit` | Fashion | Seat | — | 0.994359 | 0.001105 | — | — |
| `shield-from-a-sudden-flash` | Portrait | Feet | — | 0.993146 | 0.001089 | — | — |
| `gasp-and-recoil` | Portrait | Foot | — | 0.993573 | 0.001124 | — | — |
| `slump-over-a-desk` | Portrait | Chair | — | 0.994736 | 0.001258 | — | — |
| `suspicious-sideways-glance` | Portrait | Feet | — | 0.993752 | 0.001098 | — | — |
| `plead-on-one-knee` | Portrait | Knee | — | 0.994730 | 0.001126 | — | — |
| `stifle-a-sneeze` | Portrait | Foot | — | 0.994530 | 0.001090 | — | — |
| `hands-cupped-to-call` | Portrait | Feet | — | 0.993403 | 0.001112 | — | — |
| `wipe-a-tear-on-a-sleeve` | Portrait | Seat | — | 0.995727 | 0.001210 | — | — |
| `defiant-chin-and-low-fists` | Portrait | Feet | — | 0.993511 | 0.001157 | — | — |
| `stage-fright-on-a-stool` | Portrait | Chair | — | 0.995943 | 0.001140 | — | — |
| `startled-by-a-tap-behind` | Portrait | Foot | — | 0.992632 | 0.001071 | — | — |
| `bow-with-hands-over-ears` | Portrait | Knees | — | 0.995930 | 0.001107 | — | — |
| `proud-hand-over-heart` | Portrait | Feet | — | 0.993407 | 0.001141 | — | — |
| `drag-a-loaded-suitcase` | Everyday | Feet | — | 0.992602 | 0.001086 | — | — |
| `search-under-a-cabinet` | Everyday | Knee | — | 0.994150 | 0.001302 | — | — |
| `catch-a-slipping-tray` | Everyday | Foot | — | 0.993843 | 0.001116 | — | — |
| `twist-for-a-seat-belt` | Everyday | Chair | — | 0.995243 | 0.001120 | — | — |
| `pull-a-sweater-over-the-crown` | Everyday | Feet | — | 0.992174 | 0.001077 | — | — |
| `step-into-a-tall-boot` | Everyday | Foot | — | 0.993641 | 0.001097 | — | — |
| `lower-a-washing-basket` | Everyday | Feet | — | 0.992817 | 0.001149 | — | — |
| `hang-a-picture-from-below` | Everyday | Knees | — | 0.993573 | 0.001115 | — | — |
| `brake-with-a-hot-mug` | Everyday | Foot | — | 0.994033 | 0.001097 | — | — |
| `reach-behind-the-sofa` | Everyday | Chair | — | 0.993589 | 0.001186 | — | — |
| `lift-a-box-to-the-top-shelf` | Everyday | Feet | — | 0.991964 | 0.001099 | — | — |
| `shake-water-off-a-shoe` | Everyday | Foot | — | 0.992839 | 0.001112 | — | — |
| `open-a-stubborn-jar` | Everyday | Feet | — | 0.993639 | 0.001095 | — | — |
| `knees-over-an-armrest` | Seated | Chair | — | 0.995293 | 0.001183 | — | — |
| `start-to-rise-from-a-low-chair` | Seated | Chair | — | 0.994545 | 0.001206 | — | F1 left sole gap 0.5 cm |
| `one-foot-on-the-desk` | Seated | Chair | — | 0.993613 | 0.001139 | — | — |
| `lean-back-between-bent-knees` | Seated | Seat | — | 0.995897 | 0.001225 | — | — |
| `sit-sideways-on-a-saddle` | Seated | Chair | — | 0.994387 | 0.001115 | — | — |
| `dangle-from-a-high-counter` | Seated | Chair | — | 0.993362 | 0.001153 | — | — |
| `mermaid-sit-with-a-raised-elbow` | Seated | Seat | — | 0.995195 | 0.001182 | — | — |
| `read-across-a-chaise` | Seated | Chair | — | 0.993985 | 0.001117 | — | — |
| `scoot-to-the-edge` | Seated | Chair | — | 0.993848 | 0.001183 | — | F1 right sole gap 0.5 cm |
| `slide-down-a-wall` | Seated | Wall | — | 0.994635 | 0.001133 | — | — |
| `fold-over-one-raised-thigh` | Seated | Chair | — | 0.996078 | 0.001153 | — | — |
| `prop-on-a-cushion-with-ankles-stacked` | Seated | Seat | — | 0.993887 | 0.001135 | — | — |
| `twist-to-leave-a-booth` | Seated | Chair | — | 0.994802 | 0.001152 | — | F1 right sole gap 0.5 cm |
| `pitcher-windup` | Action | Foot | — | 0.993817 | 0.001112 | — | — |
| `one-arm-cartwheel-split` | Action | Palm | — | 0.991515 | 0.001099 | — | — |
| `pike-dive` | Action | Airborne | — | 0.995332 | 0.001177 | — | — |
| `inside-edge-hockey-turn` | Action | Foot | — | 0.994104 | 0.001153 | — | — |
| `long-jump-heel-lead` | Action | Airborne | — | 0.995711 | 0.001153 | — | — |
| `climb-with-a-high-flag` | Action | Wall | — | 0.993700 | 0.001146 | — | — |
| `sidearm-discus-release` | Action | Foot | — | 0.992422 | 0.001110 | — | — |
| `bicycle-kick` | Action | Airborne | — | 0.993182 | 0.001116 | — | — |
| `catch-low-on-the-sideline` | Action | Knee | — | 0.994314 | 0.001178 | — | — |
| `hurdle-trail-leg-recovery` | Action | Foot | — | 0.993864 | 0.001112 | — | — |
| `back-layout-with-open-arms` | Action | Airborne | — | 0.992817 | 0.001138 | — | — |
| `volleyball-forearm-pass` | Action | Feet | — | 0.992767 | 0.001136 | — | — |
| `straddle-jump-toe-touch` | Action | Airborne | — | 0.990547 | 0.001130 | — | — |
| `knee-slide-with-a-chest-pop` | Dance | Knees | — | 0.995069 | 0.001153 | — | — |
| `grand-jete-with-folded-back-leg` | Dance | Airborne | — | 0.993325 | 0.001114 | — | — |
| `locking-with-a-raised-heel` | Dance | Foot | — | 0.992463 | 0.001131 | — | — |
| `flamenco-skirt-and-high-fan` | Dance | Feet | — | 0.993506 | 0.001139 | — | — |
| `sweep-through-a-coffee-grinder` | Dance | Palm | — | 0.992180 | 0.001087 | — | — |
| `low-curtsy-with-an-offering` | Dance | Foot | — | 0.992882 | 0.001086 | — | — |
| `tucked-barrel-turn` | Dance | Airborne | — | 0.995874 | 0.001191 | — | — |
| `floor-contraction-with-curved-arms` | Dance | Seat | — | 0.996096 | 0.001194 | — | — |
| `heel-lead-in-a-soft-shoe` | Dance | Foot | — | 0.992421 | 0.001083 | — | — |
| `lateral-kneeling-developpe` | Dance | Knee | — | 0.992687 | 0.001129 | — | — |
| `tango-check-with-broken-wrists` | Dance | Feet | — | 0.992015 | 0.001121 | — | — |
| `pendulum-leg-and-low-wings` | Dance | Foot | — | 0.993015 | 0.001180 | — | — |
| `suspended-stag-arch` | Dance | Airborne | — | 0.993657 | 0.001077 | — | — |
| `warrior-three-with-cactus-arms` | Yoga | Foot | — | 0.994012 | 0.001097 | — | — |
| `shoulder-stand-with-split-legs` | Yoga | Shoulders | — | 0.994403 | 0.001065 | — | — |
| `compass-preparation` | Yoga | Seat | — | 0.993951 | 0.001114 | — | — |
| `gate-with-a-side-arch` | Yoga | Knees | — | 0.992869 | 0.001129 | — | — |
| `standing-knee-cradle` | Yoga | Foot | — | 0.994391 | 0.001083 | — | — |
| `happy-baby-variation` | Yoga | Back | — | 0.993727 | 0.001165 | — | — |
| `goddess-with-an-eagle-wrap` | Yoga | Feet | — | 0.994490 | 0.001111 | — | — |
| `straight-leg-l-balance` | Yoga | Palms | — | 0.996321 | 0.001107 | — | — |
| `wide-angle-side-bind` | Yoga | Seat | — | 0.993021 | 0.001104 | — | — |
| `sugarcane-preparation` | Yoga | Foot | — | 0.994137 | 0.001123 | — | — |
| `bow-lift` | Yoga | Belly | — | 0.996130 | 0.001110 | — | — |
| `half-split-with-prayer-twist` | Yoga | Knee | — | 0.995623 | 0.001148 | — | — |
| `plough-with-one-knee-bent` | Yoga | Shoulders | — | 0.994973 | 0.001136 | — | — |
| `crawl-through-a-low-gap` | Floor | Knee | — | 0.993769 | 0.001122 | — | — |
| `pivot-on-one-hip` | Floor | Seat | — | 0.994256 | 0.001136 | — | — |
| `push-up-to-a-pike` | Floor | Palms | — | 0.994513 | 0.001189 | — | — |
| `prone-crocodile-rest` | Floor | Belly | — | 0.993798 | 0.001031 | — | — |
| `walk-up-from-kneeling` | Floor | Knees | — | 0.995209 | 0.001178 | — | — |
| `supine-heel-slide` | Floor | Back | — | 0.992808 | 0.001027 | — | — |
| `roll-back-from-a-hurdle-sit` | Floor | Seat | — | 0.993122 | 0.001127 | — | — |
| `catch-a-sideways-fall` | Floor | Palm | — | 0.993786 | 0.001133 | — | — |
| `sprinter-kneeling-to-rise` | Floor | Knee | — | 0.995886 | 0.001168 | — | — |
| `roll-over-with-legs-apart` | Floor | Shoulders | — | 0.992315 | 0.001063 | — | — |
| `low-shin-sweep` | Floor | Seat | — | 0.994298 | 0.001091 | — | — |
| `fallen-star-with-twisted-wrists` | Floor | Back | — | 0.991792 | 0.001021 | — | — |
| `prone-reach-for-a-heel` | Floor | Belly | — | 0.993173 | 0.001114 | — | — |

### New pairs

| ID | Category | Roles and supports | Holds | Overlap | RGB | Hand cm | Neutral warnings |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| `kneel-to-comfort-a-seated-friend` | Affection | Friend · Chair, Comforter · Knee | 2.rightHand → 1.leftShoulder | 0.995611 | 0.001462 | 0.018 | — |
| `coach-a-half-kneeling-twist` | Athletic | Coach · Feet, Athlete · Knee | 1.leftHand → 2.rightShoulder | 0.992647 | 0.001364 | 0.046 | — |
| `reunion-with-arms-around-shoulders` | Affection | Homecoming · Feet, Welcome · Feet | 1.leftHand → 2.rightShoulder, 2.leftHand → 1.leftShoulder | 0.993984 | 0.001241 | 0.046 | — |
| `rest-against-a-bent-knee` | Affection | Resting · Seat, Guardian · Seat | 2.rightHand → 1.leftShoulder | 0.995334 | 0.001400 | 0.024 | — |
| `kiss-on-the-crown` | Affection | Visitor · Feet, Reader · Chair | 1.leftHand → 2.rightShoulder | 0.994240 | 0.001349 | 0.028 | — |
| `hold-each-other-after-a-loss` | Affection | Mourner · Knees, Confidant · Knees | 1.leftHand → 2.rightShoulder, 2.rightHand → 1.leftShoulder | 0.994466 | 0.001278 | 0.718 | F1 leftHand contact gap 0.7 cm |
| `steady-a-tailor-at-work` | Cooperation | Model · Feet, Tailor · Knee | 2.rightHand → 1.leftHip | 0.992628 | 0.001404 | 0.045 | — |
| `guide-a-drawing-hand` | Cooperation | Student · Chair, Teacher · Feet | 2.rightHand → 1.leftWrist | 0.994114 | 0.001412 | 0.035 | — |
| `share-headphones-on-the-floor` | Cooperation | Listener · Seat, Selector · Seat | — | 0.996150 | 0.001296 | — | — |
| `buckle-a-backpack-strap` | Cooperation | Hiker · Feet, Partner · Feet | 2.rightHand → 1.leftShoulder, 2.leftHand → 1.upperChest | 0.994280 | 0.001259 | 0.039 | — |
| `measure-a-hem` | Cooperation | Fitter · Knees, Client · Chair | 1.leftHand → 2.rightKnee | 0.995257 | 0.001360 | 0.021 | — |
| `steady-a-tilted-arabesque` | Duet | Base · Feet, Flyer · Foot | 1.leftHand → 2.rightHand | 0.990939 | 0.001240 | 0.046 | — |
| `curtsy-under-a-raised-wrist` | Duet | Bowing dancer · Knee, Leader · Feet | 2.rightHand → 1.leftWrist | 0.991661 | 0.001310 | 0.034 | — |
| `swing-out-in-opposite-steps` | Duet | Pull · Foot, Swing · Foot | 1.leftHand → 2.rightHand | 0.991823 | 0.001264 | 0.045 | — |
| `seated-spiral-with-a-guiding-palm` | Duet | Pivot · Seat, Guide · Knees | 2.rightHand → 1.leftShoulder | 0.994363 | 0.001298 | 0.047 | — |
| `ballroom-closed-frame` | Duet | Lead · Feet, Follow · Feet | 1.leftHand → 2.upperChest, 2.leftHand → 1.upperChest | 0.993891 | 0.001191 | 0.031 | — |
| `assisted-hamstring-stretch` | Athletic | Stretch · Back, Assistant · Knee | 2.rightHand → 1.leftKnee | 0.992432 | 0.001219 | 0.043 | — |
| `brace-a-forward-lean` | Athletic | Receiver · Feet, Falling · Feet | 1.leftHand → 2.rightShoulder, 1.rightHand → 2.leftShoulder | 0.993269 | 0.001263 | 0.039 | — |
| `resistance-row-with-a-standing-coach` | Athletic | Rower · Seat, Coach · Feet | 2.rightHand → 1.leftHand | 0.994591 | 0.001394 | 0.013 | — |
| `assist-a-seated-side-bend` | Athletic | Assistant · Knees, Stretch · Seat | 1.leftHand → 2.rightShoulder | 0.993583 | 0.001382 | 0.048 | — |
| `last-touch-before-leaving` | Affection | Staying · Feet, Leaving · Foot | 1.leftHand → 2.rightHand | 0.992105 | 0.001431 | 0.039 | — |
| `brush-hair-away-from-a-cheek` | Affection | Childhood friend · Seat, Confidant · Knee | 2.rightHand → 1.head | 0.995369 | 0.001403 | 0.041 | — |
| `reassuring-squeeze-from-the-aisle` | Affection | Passenger · Chair, Companion · Feet | 2.rightHand → 1.leftElbow | 0.994475 | 0.001432 | 0.010 | — |
| `pull-on-a-heavy-coat-together` | Cooperation | Hurrying · Foot, Holding coat · Feet | 2.leftHand → 1.rightShoulder | 0.993110 | 0.001299 | 0.012 | — |
| `exchange-a-note-under-the-table` | Cooperation | Sender · Chair, Recipient · Chair | 1.leftHand → 2.rightHand | 0.995463 | 0.001408 | 0.020 | — |
| `pass-down-a-paint-roller` | Cooperation | Painter · Feet, Helper · Knees | 1.leftHand → 2.rightHand | 0.993837 | 0.001287 | 0.012 | — |
| `leap-past-a-reaching-partner` | Duet | Reach · Feet, Leap · Airborne | 1.leftHand → 2.rightHand | 0.990115 | 0.001228 | 0.016 | — |
| `trace-a-circle-around-a-kneeling-dancer` | Duet | Centre · Knees, Orbit · Foot | 2.rightHand → 1.leftWrist | 0.991967 | 0.001268 | 0.014 | — |
| `descend-into-a-jazz-split` | Duet | Support · Feet, Slider · Seat | 1.leftHand → 2.rightElbow | 0.992495 | 0.001288 | 0.025 | — |
| `balance-a-high-side-kick` | Athletic | Kicker · Foot, Spotter · Feet | 2.leftHand → 1.rightShoulder | 0.993196 | 0.001358 | 0.009 | — |
| `low-grapple-at-the-shoulder` | Athletic | Push · Knee, Brace · Knee | 1.leftHand → 2.rightShoulder, 2.rightHand → 1.leftShoulder | 0.994753 | 0.001294 | 0.512 | — |
| `assist-a-rise-from-a-bench` | Athletic | Helper · Feet, Rising · Chair | 1.leftHand → 2.rightElbow | 0.994639 | 0.001294 | 0.043 | — |
| `frame-a-seated-face-from-below` | Editorial | Model · Chair, Frame · Knee | 2.rightHand → 1.neck | 0.995140 | 0.001331 | 0.017 | — |
| `long-coat-and-floor-silhouette` | Editorial | Column · Feet, Hem · Seat | 2.rightHand → 1.leftHip | 0.991410 | 0.001302 | 0.041 | — |
| `shadow-across-a-brow` | Editorial | Shade · Feet, Subject · Feet | 1.leftHand → 2.head | 0.993829 | 0.001351 | 0.016 | — |
| `rival-portraits-across-a-chair-back` | Editorial | Rival · Chair, Challenger · Chair | — | 0.994016 | 0.001370 | — | — |
| `draped-sleeve-over-a-kneeling-model` | Editorial | Seam · Knees, Drape · Feet | 2.rightHand → 1.leftShoulder | 0.993692 | 0.001388 | 0.008 | — |
| `pull-a-partner-into-the-spotlight` | Editorial | Director · Feet, Star · Foot | 1.leftHand → 2.rightHand | 0.992193 | 0.001285 | 0.011 | — |
| `intersecting-legs-on-the-studio-floor` | Editorial | Recline · Seat, Counterline · Seat | — | 0.993677 | 0.001308 | — | — |
| `lean-across-the-directors-chair` | Editorial | Director · Chair, Actor · Feet | 2.leftHand → 1.rightShoulder | 0.993504 | 0.001378 | 0.022 | — |

### New trios

| ID | Category | Roles and supports | Holds | Overlap | RGB | Hand cm | Neutral warnings |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| `dress-rehearsal-fitting` | Everyday | Performer · Chair, Tailor · Knee, Dresser · Feet | 3.rightHand → 1.leftShoulder | 0.993333 | 0.001551 | 0.013 | — |
| `three-at-the-starting-tape` | Action | Starter · Feet, Sprinter · Feet, Waiting · Knee | — | 0.990420 | 0.001404 | — | — |
| `campfire-storytellers` | Everyday | Narrator · Seat, Skeptic · Seat, Listener · Seat | — | 0.991191 | 0.001422 | — | — |
| `two-wings-on-a-steady-base` | Dance | Axis · Feet, Right wing · Foot, Left wing · Foot | 1.rightHand → 2.leftShoulder, 1.leftHand → 3.rightShoulder | 0.989226 | 0.001390 | 0.045 | — |
| `coronation-on-a-low-stool` | Portrait | Attendant · Knees, Sovereign · Chair, Herald · Knees | 1.leftHand → 2.rightShoulder, 3.rightHand → 2.leftShoulder | 0.993456 | 0.001419 | 0.034 | — |
| `guide-through-a-crowd` | Everyday | Guide · Feet, Visitor · Feet, Escort · Feet | 2.rightHand → 1.leftShoulder, 3.rightHand → 2.leftShoulder | 0.991735 | 0.001524 | 0.047 | — |
| `rising-spiral-trio` | Dance | Root · Seat, Middle · Knee, Peak · Foot | — | 0.990072 | 0.001431 | — | — |
| `clear-a-fallen-hurdle` | Action | Chase · Foot, Clear · Airborne, Recover · Knee | — | 0.987694 | 0.001286 | — | — |
| `lean-over-a-shared-sketch` | Everyday | Illustrator · Feet, Critic · Chair, Client · Chair | — | 0.994090 | 0.001659 | — | — |
| `acrobat-and-two-spotters` | Action | Acrobat · Palms, Low spot · Knee, High spot · Feet | 2.leftHand → 1.rightHip, 3.rightHand → 1.leftHip | 0.992789 | 0.001482 | 0.047 | — |
| `split-focus-album-cover` | Fashion | Profile · Knees, Lead · Feet, Silhouette · Seat | — | 0.991571 | 0.001356 | — | — |
| `victory-arm-lift` | Portrait | Judge · Feet, Winner · Foot, Coach · Feet | 1.leftHand → 2.rightWrist, 3.rightHand → 2.leftWrist | 0.991419 | 0.001594 | 0.032 | — |

### New quartets

| ID | Category | Roles and supports | Holds | Overlap | RGB | Hand cm | Neutral warnings |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| `family-around-a-rocker` | Portrait | Parent · Chair, Eldest · Feet, Reader · Seat, Listener · Knee | 2.leftHand → 1.rightShoulder | 0.992398 | 0.001719 | 0.013 | — |
| `shoulder-train-around-a-corner` | Everyday | Scout · Feet, Guide · Feet, Companion · Feet, Rear guard · Feet | 2.leftHand → 1.rightShoulder, 3.leftHand → 2.rightShoulder, 4.leftHand → 3.rightShoulder | 0.993494 | 0.001608 | 0.046 | — |
| `dice-on-a-rug` | Everyday | Roll · Knees, Count · Knees, Watch · Seat, Call · Seat | — | 0.990537 | 0.001353 | — | — |
| `compass-turns` | Dance | North · Foot, West · Foot, South · Foot, East · Foot | — | 0.986480 | 0.001331 | — | — |
| `two-staggered-starting-blocks` | Action | Coach · Feet, Starter · Knee, Official · Feet, Runner · Knee | — | 0.987068 | 0.001480 | — | — |
| `editorial-zigzag` | Fashion | Low · Seat, High · Feet, Perch · Chair, Turn · Feet | — | 0.991388 | 0.001596 | — | — |
| `jump-through-a-moving-gate` | Action | Left post · Feet, Right post · Feet, Caller · Feet, Jumper · Airborne | — | 0.987221 | 0.001491 | — | — |
| `backstage-bench-gossip` | Everyday | Whisper · Chair, Listen · Chair, React · Chair, Ignore · Chair | 3.rightHand → 2.leftShoulder | 0.991980 | 0.001507 | 0.035 | — |
| `four-beats-of-a-solo` | Dance | Drop · Knee, Fold · Seat, Unwind · Feet, Extend · Foot | — | 0.986325 | 0.001313 | — | — |
| `curtain-call-bow` | Dance | Left end · Feet, Deep bow · Feet, Rise · Feet, Right end · Feet | 1.leftHand → 2.rightHand, 2.leftHand → 3.rightHand, 3.leftHand → 4.rightHand | 0.989290 | 0.001466 | 0.043 | — |
| `inverted-bookends` | Dance | Inversion · Palms, Echo · Knees, Reverse · Knees, Return · Palms | — | 0.985473 | 0.001350 | — | — |
| `picnic-interrupted` | Everyday | Look out · Seat, Spill · Seat, Turn · Seat, Arrive · Feet | — | 0.990250 | 0.001579 | — | — |

### New quintets

| ID | Category | Roles and supports | Holds | Overlap | RGB | Hand cm | Neutral warnings |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| `receiving-a-medal` | Everyday | Winner · Feet, Presenter · Feet, Judge · Chair, Teammate · Feet, Official · Feet | 2.leftHand → 1.rightShoulder | 0.993788 | 0.001360 | 0.010 | — |
| `quilt-circle` | Everyday | Cut · Seat, Pin · Seat, Smooth · Knees, Sew · Seat, Fold · Seat | — | 0.993423 | 0.001235 | — | — |
| `flying-soloist-in-a-canyon` | Dance | Watch · Knee, Reach · Feet, Flight · Airborne, Echo · Feet, Catch · Knee | — | 0.990185 | 0.001226 | — | — |
| `magazine-cover-in-two-clusters` | Fashion | Cover · Chair, Profile · Feet, Kick · Foot, Recline · Seat, Turn · Feet | — | 0.991246 | 0.001305 | — | — |
| `shoulder-chain-in-a-shallow-arc` | Portrait | Captain · Feet, Inside left · Feet, Outside left · Feet, Inside right · Feet, Outside right · Feet | 2.rightHand → 1.leftShoulder, 3.rightHand → 2.leftShoulder, 4.leftHand → 1.rightShoulder, 5.leftHand → 4.rightShoulder | 0.991926 | 0.001377 | 0.022 | — |
| `low-choir-around-a-score` | Portrait | Tenor · Knees, Alto · Knee, Score · Seat, Bass · Knee, Soprano · Knees | — | 0.992026 | 0.001246 | — | — |
| `skating-slalom` | Action | Cut · Foot, Set · Feet, Push · Foot, Check · Feet, Drive · Foot | — | 0.987826 | 0.001133 | — | — |
| `watching-the-final-point` | Everyday | Shout · Feet, Hope · Chair, Watch · Chair, Pray · Knees, Gasp · Seat | — | 0.994111 | 0.001305 | — | — |
| `circus-pinwheel` | Dance | Handstand · Palms, Juggler · Feet, Clown · Knee, Tumbler · Airborne, Watch · Seat | — | 0.991467 | 0.001186 | — | — |
| `congratulate-the-captain` | Action | Captain · Feet, Teammate · Feet, Manager · Feet, Dance · Foot, Wave · Feet | 2.leftHand → 1.rightShoulder, 3.rightHand → 1.leftShoulder | 0.990397 | 0.001287 | 0.041 | — |
| `garden-party-triangle` | Portrait | Listener · Seat, Pour · Feet, Toast · Seat, Serve · Feet, Read · Seat | — | 0.993222 | 0.001270 | — | — |
| `five-dancers-in-a-spiral` | Dance | Kneel · Knee, Turn · Foot, Drop · Knees, Sweep · Foot, Resolve · Knee | — | 0.992604 | 0.001256 | — | — |

### New sextets

| ID | Category | Roles and supports | Holds | Overlap | RGB | Hand cm | Neutral warnings |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| `two-households-meet` | Portrait | Host · Chair, Relative · Feet, Storyteller · Knee, Visitor · Chair, Guest · Feet, Listener · Knee | 2.leftHand → 1.rightShoulder, 5.rightHand → 4.leftShoulder | 0.991959 | 0.001315 | 0.019 | — |
| `shoulder-chain-in-an-s` | Everyday | Leader · Feet, Turn · Feet, Cross · Feet, Bend · Feet, Pivot · Feet, Tail · Feet | 2.leftHand → 1.rightShoulder, 3.leftHand → 2.rightShoulder, 4.leftHand → 3.rightShoulder, 5.leftHand → 4.rightShoulder, 6.rightHand → 5.leftShoulder | 0.993462 | 0.001369 | 0.042 | — |
| `reading-circle-with-an-opening` | Portrait | Reader · Seat, First · Seat, Second · Seat, Third · Seat, Fourth · Seat, Fifth · Seat | — | 0.992420 | 0.001360 | — | — |
| `six-phases-of-a-tumble` | Action | Set · Feet, Drive · Foot, Spin · Airborne, Land · Knee, Slide · Seat, Rise · Knees | — | 0.986439 | 0.001176 | — | — |
| `bench-with-rival-supporters` | Everyday | Cheer · Feet, Chant · Feet, Wait · Chair, Wince · Chair, Point · Feet, Celebrate · Feet | — | 0.989158 | 0.001255 | — | — |
| `procession-with-a-central-aisle` | Everyday | First · Knees, Second · Knees, Lead · Feet, Companion · Feet, Third · Knees, Fourth · Knees | — | 0.992388 | 0.001280 | — | — |
| `radial-speed-skaters` | Action | Exit · Foot, Accelerate · Foot, Overtake · Foot, Brake · Foot, Recover · Foot, Corner · Foot | — | 0.990369 | 0.001184 | — | — |
| `film-poster-on-a-slope` | Fashion | Lead · Chair, Confidant · Seat, Rival · Feet, Ally · Knee, Observer · Feet, Outsider · Seat | — | 0.989949 | 0.001265 | — | — |
| `twin-acrobat-teams` | Action | Stag · Palms, Catch · Knee, Spot · Feet, Brace · Feet, Guide · Knee, Split · Palms | 2.rightHand → 1.leftHip, 3.leftHand → 1.rightHip, 5.rightHand → 6.leftHip | 0.989239 | 0.001233 | 0.050 | — |
| `conductor-and-chamber-players` | Portrait | Conductor · Feet, Viola · Seat, Cello · Seat, Violin · Seat, Flute · Seat, Percussion · Knee | — | 0.992546 | 0.001235 | — | — |
| `street-dance-face-off` | Dance | Caller · Feet, Pop · Airborne, Floor · Knee, Lock · Foot, Beat · Feet, Jump · Airborne | — | 0.989055 | 0.001199 | — | — |
| `gather-around-the-prize` | Everyday | Presenter · Feet, Point · Feet, Look · Feet, Clap · Feet, Judge · Chair, Winner · Knee | — | 0.994182 | 0.001383 | — | — |

### New partial selections

| ID | Category | Roles and supports | Holds | Overlap | RGB | Hand cm | Neutral warnings |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| `two-finger-peace-sign` | Gesture | Partial | — | 0.998348 | 0.001118 | — | — |
| `listen-with-cupped-hand` | Upper | Partial | — | 0.996862 | 0.001282 | — | — |
| `call-me-with-thumb-and-pinky` | Gesture | Partial | — | 0.997684 | 0.001130 | — | — |
| `beckoning-index` | Gesture | Partial | — | 0.998363 | 0.001113 | — | — |
| `three-finger-salute` | Gesture | Partial | — | 0.998102 | 0.001133 | — | — |
| `split-finger-greeting` | Gesture | Partial | — | 0.998175 | 0.001127 | — | — |
| `delicate-trailing-little-finger` | Gesture | Partial | — | 0.998046 | 0.001143 | — | — |
| `hook-around-a-bag-handle` | Grip | Partial | — | 0.998136 | 0.001127 | — | — |
| `camera-shutter-grip` | Grip | Partial | — | 0.998321 | 0.001105 | — | — |
| `hold-a-narrow-paintbrush` | Grip | Partial | — | 0.998499 | 0.001161 | — | — |
| `cup-a-round-fruit` | Grip | Partial | — | 0.998004 | 0.001140 | — | — |
| `pin-a-card-between-two-fingers` | Grip | Partial | — | 0.998136 | 0.001143 | — | — |
| `piano-chord-over-black-keys` | Grip | Partial | — | 0.998045 | 0.001138 | — | — |
| `turn-and-point-behind` | Upper | Partial | — | 0.995935 | 0.001184 | — | — |
| `hunched-collar-and-wary-glance` | Upper | Partial | — | 0.997535 | 0.001222 | — | — |
| `conduct-with-asymmetric-elbows` | Upper | Partial | — | 0.995465 | 0.001135 | — | — |
| `chin-up-with-fingers-at-sternum` | Upper | Partial | — | 0.997625 | 0.001227 | — | — |
| `shield-eyes-and-extend-opposite-hand` | Upper | Partial | — | 0.996282 | 0.001107 | — | — |
| `deep-skater-push` | Lower | Partial | — | 0.994948 | 0.001155 | — | — |
| `high-folded-hurdle-knee` | Lower | Partial | — | 0.996444 | 0.001247 | — | — |
| `pivot-on-staggered-toes` | Lower | Partial | — | 0.994164 | 0.001142 | — | — |
| `crossed-thigh-chair-legs` | Lower | Partial | — | 0.995982 | 0.001212 | — | — |
| `open-hip-and-opposite-heel-lift` | Lower | Partial | — | 0.994653 | 0.001142 | — | — |
| `uneven-kneeling-base` | Lower | Partial | — | 0.996941 | 0.001271 | — | — |

## Exceptions by build

These are the cases over either target or flagged for possible overlap.
The table above also includes smaller neutral warnings. All profiles
retain the same review behavior. F denotes the role number.

### Original arrangements

| ID | Profile | Reported concerns |
| --- | --- | --- |
| `chin-in-palm` | Custom | F1 leftHand may overlap F1 head |
| `sprint-start` | Custom | F1 left foot gap 3.7 cm |
| `crow-balance` | Custom | F1 left palm gap 7.8 cm |
| `reclining-spinal-twist` | Neutral | F1 shoulders gap 1.1 cm |
| `reclining-spinal-twist` | Slim | F1 shoulders gap 2.7 cm |
| `reclining-spinal-twist` | Mixed | F1 shoulders gap 2.7 cm |
| `reclining-spinal-twist` | Custom | F1 shoulders gap 1.2 cm |
| `dance-dip` | Mixed | F1 leftKnee may overlap F2 rightKnee, F2 rightKnee may overlap F1 leftKnee |
| `help-a-friend-walk` | Mixed | F1 leftHand contact gap 5.4 cm |
| `seated-forward-lean` | Broad | F1 left sole gap 1.1 cm |
| `low-landing-on-one-hand` | Neutral | F1 left palm gap 1.3 cm |
| `low-landing-on-one-hand` | Broad | F1 left palm gap 2.2 cm |
| `low-landing-on-one-hand` | Custom | F1 left palm gap 7.3 cm |
| `half-moon-balance` | Slim | F1 left sole gap 1.8 cm |
| `half-moon-balance` | Mixed | F1 left sole gap 1.8 cm |
| `twisted-low-lunge` | Slim | F1 rightElbow may overlap F1 leftKnee |
| `twisted-low-lunge` | Broad | F1 left sole gap 1.1 cm |
| `twisted-low-lunge` | Mixed | F1 rightElbow may overlap F1 leftKnee |
| `three-legged-downward-dog` | Broad | F1 left palm gap 1.1 cm, F1 right palm gap 1.1 cm |
| `three-legged-downward-dog` | Custom | F1 left palm gap 11.4 cm, F1 right palm gap 5.1 cm |
| `bridge` | Broad | F1 left sole gap 1.2 cm, F1 right sole gap 1.2 cm |
| `bridge` | Custom | F1 left sole gap 1.7 cm |
| `cross-legged-forward-fold` | Broad | F1 seat gap 1.2 cm |
| `cross-legged-forward-fold` | Custom | F1 seat gap 2.0 cm |
| `side-lounge-on-one-elbow` | Broad | F1 seat gap 2.3 cm |
| `kneeling-reach-behind` | Custom | F1 right knee gap 8.2 cm |
| `opposite-arm-and-leg-balance` | Slim | F1 left knee gap 1.3 cm |
| `opposite-arm-and-leg-balance` | Mixed | F1 left knee gap 1.3 cm |
| `handshake` | Mixed | F2 rightHand contact gap 4.0 cm |
| `one-up-and-one-kneeling` | Custom | F1 right knee gap 8.2 cm |
| `help-someone-up` | Custom | F1 right knee gap 8.2 cm |
| `relay-pass` | Custom | F2 rightHand contact gap 3.6 cm |
| `floor-duet` | Broad | F1 seat gap 1.2 cm |
| `floor-duet` | Custom | F1 seat gap 2.0 cm, F2 right knee gap 8.2 cm |
| `seated-triangle` | Broad | F1 seat gap 1.2 cm, F2 seat gap 1.2 cm, F3 seat gap 1.2 cm |
| `seated-triangle` | Mixed | F2 seat gap 1.2 cm |
| `seated-triangle` | Custom | F1 seat gap 2.0 cm, F2 seat gap 2.0 cm, F3 seat gap 2.0 cm |
| `staggered-band-portrait` | Custom | F2 right knee gap 8.2 cm |
| `two-staggered-rows` | Broad | F5 seat gap 1.2 cm |
| `two-staggered-rows` | Custom | F1 right knee gap 8.2 cm, F5 seat gap 2.0 cm |
| `floor-to-standing-wave` | Broad | F1 seat gap 1.2 cm |
| `floor-to-standing-wave` | Custom | F1 seat gap 2.0 cm, F2 right knee gap 8.2 cm |
| `kneeling-profile-with-clasped-hands` | Custom | F1 right knee gap 8.2 cm |
| `vault-with-both-hands` | Custom | F1 left palm gap 9.2 cm |
| `slide-onto-one-hip` | Broad | F1 seat gap 1.6 cm |
| `slide-onto-one-hip` | Custom | F1 seat gap 1.5 cm |
| `kneeling-spiral` | Custom | F1 right knee gap 8.2 cm |
| `forearm-stand` | Slim | F1 left forearm gap 1.3 cm, F1 right forearm gap 1.3 cm |
| `forearm-stand` | Mixed | F1 left forearm gap 1.3 cm, F1 right forearm gap 1.3 cm |
| `forearm-stand` | Custom | F1 left forearm gap 5.3 cm |
| `reverse-warrior` | Slim | F1 right sole gap 1.2 cm |
| `reverse-warrior` | Mixed | F1 right sole gap 1.2 cm |
| `camel` | Custom | F1 right knee gap 8.1 cm |
| `seated-half-spinal-twist` | Broad | F1 seat gap 1.2 cm |
| `side-plank-with-lifted-leg` | Neutral | F1 left palm gap 1.4 cm |
| `side-plank-with-lifted-leg` | Slim | F1 left palm gap 2.6 cm |
| `side-plank-with-lifted-leg` | Mixed | F1 left palm gap 2.6 cm |
| `side-plank-with-lifted-leg` | Custom | F1 left palm gap 10.6 cm |
| `curl-on-one-side` | Broad | F1 seat gap 2.2 cm |
| `shin-box-sit` | Custom | F1 seat gap 2.1 cm |
| `kneel-with-forehead-down` | Slim | F1 left knee gap 1.3 cm, F1 right knee gap 1.3 cm |
| `kneel-with-forehead-down` | Mixed | F1 left knee gap 1.3 cm, F1 right knee gap 1.3 cm |
| `kneel-with-forehead-down` | Custom | F1 right knee gap 5.9 cm |
| `half-roll-onto-a-shoulder` | Slim | F1 shoulders gap 1.1 cm |
| `half-roll-onto-a-shoulder` | Mixed | F1 shoulders gap 1.1 cm |
| `adjust-a-partner-s-collar` | Custom | F2 leftHand contact gap 3.2 cm |
| `seated-back-to-back` | Broad | F1 seat gap 1.2 cm, F2 left sole gap 1.2 cm |
| `seated-back-to-back` | Mixed | F2 left sole gap 1.2 cm |
| `seated-back-to-back` | Custom | F1 seat gap 2.0 cm |
| `wheelbarrow-balance` | Custom | F1 left palm gap 9.1 cm |
| `spot-a-handstand` | Custom | F1 left palm gap 9.8 cm |
| `three-way-high-five` | Custom | F2 leftHand contact gap 6.5 cm |
| `whisper-down-the-line` | Mixed | F2 rightElbow may overlap F1 upperChest |
| `two-kneeling-and-one-airborne` | Custom | F2 right knee gap 8.2 cm, F3 right knee gap 8.2 cm |
| `circular-seated-stretch` | Custom | F1 seat gap 4.1 cm, F2 seat gap 2.9 cm, F3 seat gap 1.4 cm |
| `tandem-balance-pairs` | Custom | F3 right knee gap 8.2 cm |
| `crouched-group-selfie` | Custom | F2 right knee gap 8.2 cm |
| `standing-arch-over-a-seated-pair` | Broad | F3 seat gap 1.2 cm, F4 seat gap 1.2 cm |
| `standing-arch-over-a-seated-pair` | Mixed | F4 seat gap 1.2 cm |
| `standing-arch-over-a-seated-pair` | Custom | F3 seat gap 2.0 cm, F4 seat gap 2.0 cm |
| `cheering-a-finish` | Custom | F2 right knee gap 8.2 cm |
| `three-levels-of-a-cast-portrait` | Broad | F1 seat gap 1.2 cm, F2 seat gap 1.2 cm |
| `three-levels-of-a-cast-portrait` | Mixed | F2 seat gap 1.2 cm |
| `three-levels-of-a-cast-portrait` | Custom | F1 seat gap 2.0 cm, F2 seat gap 2.0 cm |
| `two-intersecting-dance-lines` | Custom | F5 right knee gap 8.2 cm, F6 right knee gap 8.2 cm |
| `staggered-yoga-balances` | Custom | F2 left palm gap 9.8 cm, F5 left palm gap 9.8 cm |
| `three-dancers-framed-by-three-kneeling-partners` | Custom | F1 right knee gap 8.2 cm, F3 right knee gap 8.2 cm, F5 right knee gap 8.2 cm |

### New arrangements

| ID | Profile | Reported concerns |
| --- | --- | --- |
| `surrender-with-open-palms` | Custom | F1 right knee gap 8.2 cm |
| `stag-handstand` | Custom | F1 left palm gap 9.1 cm |
| `coach-a-half-kneeling-twist` | Custom | F1 leftHand contact gap 4.3 cm |
| `family-around-a-rocker` | Custom | F2 leftHand contact gap 2.6 cm |
| `two-households-meet` | Custom | F2 leftHand contact gap 2.6 cm |
| `kneeling-crescent-frame` | Custom | F1 right knee gap 8.2 cm |
| `wipe-a-tear-on-a-sleeve` | Custom | F1 seat gap 2.0 cm |
| `bow-with-hands-over-ears` | Custom | F1 right knee gap 8.2 cm |
| `hang-a-picture-from-below` | Custom | F1 right knee gap 8.2 cm |
| `reach-behind-the-sofa` | Custom | F1 left sole gap 1.2 cm |
| `lean-back-between-bent-knees` | Custom | F1 seat gap 3.6 cm |
| `mermaid-sit-with-a-raised-elbow` | Custom | F1 seat gap 1.8 cm |
| `hold-each-other-after-a-loss` | Custom | F1 leftHand contact gap 0.6 cm, F1 right knee gap 8.2 cm, F2 right knee gap 8.2 cm |
| `share-headphones-on-the-floor` | Custom | F2 rightFoot may overlap F1 leftKnee |
| `measure-a-hem` | Custom | F1 right knee gap 8.2 cm |
| `steady-a-tilted-arabesque` | Custom | F1 leftHand contact gap 6.3 cm |
| `seated-spiral-with-a-guiding-palm` | Custom | F2 right knee gap 8.2 cm |
| `assist-a-seated-side-bend` | Custom | F1 right knee gap 8.2 cm |
| `coronation-on-a-low-stool` | Custom | F1 right knee gap 8.2 cm, F3 right knee gap 8.2 cm |
| `dice-on-a-rug` | Custom | F1 right knee gap 8.2 cm, F2 right knee gap 8.2 cm |
| `quilt-circle` | Custom | F3 right knee gap 8.2 cm |
| `six-phases-of-a-tumble` | Custom | F6 right knee gap 8.2 cm |
| `knee-slide-with-a-chest-pop` | Custom | F1 right knee gap 8.2 cm |
| `sweep-through-a-coffee-grinder` | Custom | F1 left palm gap 5.7 cm |
| `heel-lead-in-a-soft-shoe` | Custom | F1 right sole gap 1.7 cm |
| `gate-with-a-side-arch` | Custom | F1 right knee gap 8.2 cm |
| `straight-leg-l-balance` | Custom | F1 left palm gap 9.3 cm |
| `half-split-with-prayer-twist` | Custom | F1 right knee gap 4.0 cm |
| `plough-with-one-knee-bent` | Custom | F1 shoulders gap 2.4 cm |
| `pivot-on-one-hip` | Custom | F1 seat gap 1.3 cm |
| `push-up-to-a-pike` | Custom | F1 left palm gap 11.7 cm, F1 right palm gap 4.7 cm |
| `walk-up-from-kneeling` | Custom | F1 right knee gap 8.2 cm |
| `low-shin-sweep` | Custom | F1 seat gap 1.3 cm |
| `pull-on-a-heavy-coat-together` | Custom | F2 leftHand contact gap 3.4 cm |
| `exchange-a-note-under-the-table` | Custom | F1 leftHand contact gap 5.7 cm |
| `pass-down-a-paint-roller` | Custom | F2 right knee gap 8.2 cm |
| `trace-a-circle-around-a-kneeling-dancer` | Custom | F1 right knee gap 8.2 cm |
| `assist-a-rise-from-a-bench` | Custom | F1 leftHand contact gap 11.0 cm |
| `draped-sleeve-over-a-kneeling-model` | Custom | F1 right knee gap 8.2 cm |
| `acrobat-and-two-spotters` | Custom | F1 left palm gap 9.1 cm |
| `split-focus-album-cover` | Custom | F1 right knee gap 8.2 cm |
| `inverted-bookends` | Custom | F1 left palm gap 9.1 cm, F2 right knee gap 8.2 cm, F3 right knee gap 8.2 cm, F4 left palm gap 9.1 cm |
| `low-choir-around-a-score` | Custom | F1 right knee gap 8.2 cm, F5 right knee gap 8.2 cm |
| `watching-the-final-point` | Custom | F4 right knee gap 8.2 cm, F5 leftHand may overlap F5 head |
| `circus-pinwheel` | Custom | F1 left palm gap 9.1 cm |
| `five-dancers-in-a-spiral` | Custom | F3 right knee gap 8.2 cm |
| `procession-with-a-central-aisle` | Custom | F1 right knee gap 8.2 cm, F2 right knee gap 8.2 cm, F5 right knee gap 8.2 cm, F6 right knee gap 8.2 cm |
| `twin-acrobat-teams` | Custom | F1 left palm gap 9.1 cm, F3 leftHand contact gap 3.6 cm, F6 left palm gap 9.1 cm |
| `conductor-and-chamber-players` | Custom | F5 leftHand may overlap F5 head |
