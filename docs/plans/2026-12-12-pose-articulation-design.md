# Pose Studio articulation

Extend the [original design](2026-12-12-pose-studio-design.md) at 62143bd.
Keep the executable V1 node, camera order guard, six figures, eight cameras,
offline analysis and saved solved rotations. See ADRs 0009 and 0010.

## Interaction decisions

Select visible skin or a nearby joint. Reveal the active chain, side, name
and constraints. Show the bend control separately from elbow and knee
rotation. Offer skeleton, X-ray, size and clean-view controls. Body, Hand and
Face narrow selection. A wrist or ankle drag moves an endpoint. A palm or
foot drag positions the distal part. Drag rotation rings in local or world
axes or translate along an axis. Alt changes depth. Keyboard actions stay
inside the editor. Orbit, focus and zoom should preserve output framing.

Use automatic whole-body assistance. Solve the limb first, then recruit
clavicle, spine and pelvis progressively. Keep segment lengths invariant.
Maintain bend continuity near straight limbs. Use joint-specific bounds with
a deliberate override. Offer bilateral editing and one-shot mirroring.
Keep finger dragging local by default. Head rotation leaves gaze independent.

A world pin fixes a point. A planted foot also controls orientation. Detect
feet near the floor and allow heel lift around the forefoot. Explicit surface
contacts follow another body part, including on another figure. Warn about
other likely overlaps. Report unreachable goals in scene units.

The six first-round choices are user decisions. The following are defaults
from the second round, adopted when implementation was requested. Keep
placement fixed during reach. Release automatic foot plants on deliberate
lift and recapture on landing. Start with an adjustable shared floor at zero.
Preserve explicit pins before contacts, automatic plants and the drag.
Use directional contacts. Prefer a temporary inspection view.

## Rig and portability

Migrate old scenes automatically in memory, preserving joint frames, placement,
world pins, expression, gaze, camera identity and crops. Never solve or clamp
on load. New pivots start neutral. Save upgraded data on Apply. Cancel and
failed edits leave the original untouched. Headless execution reads either
revision and uses exactly the solved pose. Small silhouette changes are allowed.

The old mesh uses independent sections, with a shared palm/forearm and foot/shin.
Keep pack-authored sections and use shared rest pivots, smooth deformation and
joint correctives. A separately authored external mesh would require new asset
provenance, shape targets and distribution costs. Compare actual deformed
vertices and images before relying on this approach. Separate lower spine,
thoracic spine, upper chest, pelvis, clavicles, hand, foot and toe bases.
Preserve independent finger joints. Distinguish orientation pivots from
contact sites and from the placement transform.

Use supported nose, ear, hand, heel and forefoot observations for fitting.
A measured landmark is evidence for a position only. Inferred angles and
unobserved joints remain estimated. Track edits without persisting detections.
Keep the original two accuracy metrics and their pending qualification.

## Interaction references

[Magic Poser](https://magicposer.com/) demonstrates direct point dragging.
[DesignDoll](https://terawell.net/en/page-tutorials-PoseTag.php) links
shoulders to reaching. [Blender](https://docs.blender.org/manual/en/5.4/animation/armatures/posing/tool_settings.html)
offers chain adjustment and local mirroring.
[Cascadeur](https://cascadeur.com/help/rig/rig_structure/rig_elements/point_controllers)
combines point and rotation controls. [DAZ Studio](https://docs.daz3d.com/public/software/dazstudio/4/userguide/chapters/posing/start)
shows limits and gaps to unreachable pins.
