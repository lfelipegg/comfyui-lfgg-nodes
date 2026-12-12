# LFGG Nodes

This context defines the language used while replacing the retired LFGG
custom-node pack.

## Language

**Legacy node**:
A node from the retired `lfgg_nodes` pack, used as reference evidence rather
than as a compatibility contract.
_Avoid_: Old node, original node

**Successor node**:
A newly designed node that replaces useful legacy behavior under a corrected,
explicit public contract.
_Avoid_: Remade node, rewritten node

**Sizing successor**:
A successor node that computes pixel width and height under a sizing policy
without resizing an image or creating a latent.
_Avoid_: Latent sizing node

**Megapixel budget**:
A hard ceiling on image area expressed in units of 1,048,576 pixels, so a
budget of one accommodates a 1024 × 1024 square. This pack-specific convention
is distinct from decimal megapixels and does not imply resizing an image.
_Avoid_: Target resolution, decimal megapixels

**Resize successor**:
A successor node that resamples an image to dimensions selected by a sizing
policy without enlarging either source axis.
_Avoid_: Upscaler, sizing successor

**Ratio preview**:
A visual representation of the requested width-to-height proportion, independent
of the aligned dimensions produced during execution.
_Avoid_: Dimension preview, output preview

**Crop frame**:
A movable, resizable region over a source image whose fixed aspect ratio defines
the pixels retained in the cropped image.
_Avoid_: Ratio box, selection box

**Crop ratio**:
The width-to-height proportion enforced by a crop frame, expressed as two
positive components and independent of the cropped image's pixel dimensions.
_Avoid_: Output size, crop dimensions

**Cropped image**:
The contiguous whole-pixel region retained from a source image by a crop frame,
without resizing or resampling.
_Avoid_: Resized image, fitted image

**Source video**:
A standard ComfyUI `VIDEO` value supplied to a node for temporal selection.
_Avoid_: Input file, video path

**Video cutter**:
A successor node that visually selects and returns one video segment from a
standard ComfyUI source video. Stable ID: `LFGG_VideoCutter`.
_Avoid_: Video editor, file trimmer

**Video segment**:
A standard ComfyUI `VIDEO` value restricted to one contiguous interval of a
source video, with source audio restricted to the same interval when present.
_Avoid_: Cut file, saved clip

**Selection mode**:
The active representation, either time or frames, of one video segment's
boundaries; changing it does not change the selected interval.
_Avoid_: Cut type, trim method

**Frame index**:
The zero-based position of a frame in a source video; the first frame has index
`0`.
_Avoid_: Frame number

**Frame range**:
A contiguous, inclusive pair of first and last frame indexes that defines a
video segment.
_Avoid_: Frame slice, frame count

**Time range**:
A start-inclusive, end-exclusive interval, measured in seconds, that defines a
video segment.
_Avoid_: Duration range, timestamp pair

**Frame-aligned time**:
A time value snapped to the nearest interval of `1 ÷ reported FPS`, keeping
time and frame selections on the same nominal frame boundaries.
_Avoid_: Millisecond precision, arbitrary timestamp

**Timecode**:
The `HH:MM:SS.mmm` display form used to read and edit a frame-aligned time.
_Avoid_: Timestamp, duration string

**Nominal frame boundary**:
A boundary derived from reported FPS; it identifies an exact frame boundary for
constant-frame-rate video but only an approximation for variable-frame-rate video.
_Avoid_: Exact timestamp

**Source end**:
The open-ended boundary that resolves to a source video's final time or final
frame; persisted manual values represent it as `-1`.
_Avoid_: Unlimited duration, maximum timestamp

**Connected boundary**:
A segment boundary supplied by another workflow node rather than edited locally;
its selector handle is read-only once connected.
_Avoid_: Dynamic range, locked value

**Valid selection**:
A selection within video bounds that contains at least one frame.
_Avoid_: Empty segment, clamped range

**Video bounds**:
The duration, reported FPS, and nominal frame count that constrain a source
video's selectable range.
_Avoid_: Video properties, file metadata

**Playhead**:
The current position in a source-video preview, used to inspect the video and
set either boundary of a video segment.
_Avoid_: Cursor, slider handle

**Thumbnail filmstrip**:
A bounded set of sampled source-video frames shown across the selector to give
visual context for its timeline.
_Avoid_: Contact sheet, extracted frames

**Preview source**:
A browser-playable representation of a source video used only by the visual
editor; it is not the video segment returned to the workflow, and its absence
does not invalidate that segment.
_Avoid_: Output video, saved segment

**Selection playback**:
Preview playback constrained to the selected interval, looping by default while
leaving unrestricted source scrubbing available.
_Avoid_: Segment output, render preview

**Latent initializer**:
A ComfyUI node that creates an empty latent in the format required by a model
family. Sizing successors leave this job to native ComfyUI nodes.
_Avoid_: Generic latent output

**Composition seed image**:
An abstract image of geometric forms or tonal regions intended to influence
the spatial structure or color of a generated image.
_Avoid_: Noise image, empty latent

**Composition family**:
A class of abstract arrangements that shares a spatial organizing principle
while allowing variation in individual forms.
_Avoid_: Shape type, fixed template

**Successor pack**:
The MIT-licensed public Comfy Registry package `lfgg-nodes`, published by
`lfelipegg` and displayed as `LFGG Nodes`, that contains accepted successor
nodes. Only newly written or provenance-cleared code belongs in it.
_Avoid_: New pack, modernized legacy pack

### Posing

**Pose Studio**:
The LFGG editor for arranging figures and generating a pose reference
image for each output camera.
_Avoid_: Pose detector, pose sampler

**Figure**:
One poseable human mannequin in a scene. Each figure has its own pose,
position, and orientation.
_Avoid_: Character, model

**Pose**:
The arrangement of a figure's body parts relative to one another, independent
of the figure's placement and the camera angle.
_Avoid_: Shot, placement

**Pose template**:
A reusable pose for all or part of one figure, or an arrangement of
several figures. Each figure keeps its proportions and remains editable.
_Avoid_: Body shape, saved scene

**Partial pose**:
A pose template for selected parts of one figure, from a single finger
joint to a combination of body regions.
_Avoid_: Partial reconstruction

**Group template**:
A pose template for two to six figures that describes how they stand,
sit or move in relation to one another, including where they touch.

**Template role**:
One named part in a group template, such as the dancer leading a turn.
An existing figure or a new figure can fill the role.

**Anchor figure**:
The figure whose position and facing guide the placement of a group
template.
_Avoid_: Pin, camera target

**Pose library**:
The collection of built-in pose templates and those the user has saved
for reuse in Pose Studio.

**My poses**:
The personal part of the pose library that an artist can use across
workflows, back up and share.

**Pose scene**:
One or more figures arranged together in three dimensions, with one or
more output cameras framing the same group.
_Avoid_: Pose batch, pose sequence

**Pose reference image**:
A single shaded view of a pose scene used to guide body positions and
composition in image-to-image workflows.
_Avoid_: Composition seed image, source photo, pose map

**Estimated pose**:
An editable starting pose inferred from a person in a source photo.
_Avoid_: Captured motion, ground truth

**Pin**:
A fixed point in the pose scene where a hand, foot or fingertip should
stay as the rest of the figure moves. Two hands can share the same point.
_Avoid_: Joint lock, parent constraint

**Bend handle**:
A separate control for steering the direction an elbow or knee bends while
the wrist or ankle keeps its target.

**Planted foot**:
A foot held against the scene floor with a flat sole or a lifted heel.
An ankle pin alone leaves foot orientation free.

**Surface contact**:
An attachment that makes one hand follow a chosen spot on a body part of
the same figure or another figure.

**Shared reconstruction**:
An arrangement inferred from one or more views in which every figure has a
position and scale relative to the others in the same three-dimensional space.
_Avoid_: Set of estimated poses

**Capture view**:
One source photo of a pose and the camera information associated with it.
Several capture views can describe the same instant from different angles.
_Avoid_: Output camera

**Capture set**:
The source views of a single pose used together for reconstruction. A
calibrated set locates all its cameras in one frame with known physical units.
_Avoid_: Image batch

**Measured joint**:
A joint located in physical units from matching observations in at least two
calibrated capture views that pass geometric checks. Its actual error is
known only when an independent reference is available.
_Avoid_: Guaranteed joint, ground truth

**Partial reconstruction**:
A pose scene that includes measured joints and identifies the parts that
remain estimated.
_Avoid_: Failed import

**Output camera**:
A saved viewpoint and framing for a pose reference image. A pose scene can
have several output cameras.
_Avoid_: Capture view

**Camera mode**:
The editing mode for composing a pose reference image by adjusting one
output camera while the figures stay in place.
_Avoid_: Inspection view

**Framing target**:
The group, figure or body part chosen as the subject of a view. The
camera orbits around this subject even when it sits off center.
_Avoid_: Gaze target, pin

**Camera follow**:
An optional link that moves an output camera with its framing target as
the pose scene changes. It can follow position alone or both position
and rotation.
_Avoid_: Pin, surface contact

**Camera preset**:
A reusable composition for an output camera, including its angle, field
of view, framing and background crop.
_Avoid_: Pose template, output camera

**Subject-relative preset**:
A camera preset that recreates a composition around the chosen framing
target, adapting to its size and the output aspect ratio. It carries the
artist's choice of camera follow.

**Exact preset**:
A camera preset that restores the same viewpoint in scene coordinates
with camera follow off.

**My cameras**:
The personal collection of camera presets an artist can reuse across
workflows, back up and share.

**Inspection view**:
A temporary viewpoint for examining and editing the scene without changing
any output camera.
_Avoid_: Output camera

**Background image**:
The optional photo behind the figures in a rendered pose reference image.
The user supplies it separately from the capture set.
_Avoid_: Capture view, source photo

**Gaze target**:
The point in a pose scene that a figure's eyes are directed toward.
_Avoid_: Head direction

### Workflow organization

**Value inspector**:
A terminal successor node that displays a bounded diagnostic representation of
one connected workflow value. Stable ID: `LFGG_ValueInspector`.
_Avoid_: Output viewer, debug output

**Routing organizer**:
A workflow-only successor node containing labeled, independent routing channels
that keep related connections aligned without combining or transforming them.
Stable ID: `LFGG_RoutingOrganizer`.
_Avoid_: Multi reroute, bus node, pipe node

**Routing channel**:
A labeled path through a routing organizer, with one input socket and one output
socket carrying the same workflow value and wire type; the output may fan out.
_Avoid_: Lane, row, port pair

**Switch branch**:
One selectable workflow-value input on an executable switch node.
_Avoid_: Option, routing channel

**Boolean switch**:
An executable successor node that selects between two switch branches using a
boolean value. Stable ID: `LFGG_BooleanSwitch`.
_Avoid_: Simple switch, two-way router

**Index switch**:
An executable successor node that selects one of several switch branches using
its zero-based index. Stable ID: `LFGG_IndexSwitch`.
_Avoid_: Big switch, multi-router

### Prompt composition

**Prompt composer**:
A successor node that resolves one prompt template into an ordered positive
prompt and the negative fragments contributed by its prompt styles. Stable ID:
`LFGG_PromptComposer`.
_Avoid_: Special text node, wildcard node

**Prompt template**:
User-authored text whose literal content and references are resolved into a
positive prompt while preserving their authored order.
_Avoid_: Prompt input, wildcard text

**Wildcard library**:
A recursively organized collection of named text files whose non-empty lines
are alternative prompt fragments.
_Avoid_: Prompt library, wildcard path

**File wildcard**:
A named set of alternatives from the wildcard library that contributes one
prompt fragment when a prompt template is resolved.
_Avoid_: Wildcard file, text file

**Style catalog**:
A collection of named prompt styles loaded from one CSV source.
_Avoid_: Styles file, style library

**Prompt style**:
A selectable, named pair consisting of a positive prompt fragment and an
optional negative prompt fragment from the style catalog.
_Avoid_: Preset, CSV style

**Style heading**:
A visible, non-selectable style-catalog label whose positive and negative
prompt fragments are both empty.
_Avoid_: Empty style, separator style

### Prompt assistance

**Prompt assistant**:
A successor node that asks a user-run local language model server to write one
generated prompt from a master prompt, attached skills, a request, and optional
images. Stable ID: `LFGG_PromptAssistant`.
_Avoid_: LLM node, llama node, chat node

**Master prompt**:
Reusable standing instructions that shape every generated prompt and are sent
as the model's system instructions.
_Avoid_: System prompt, instructions box

**Request**:
The per-run text describing what the prompt assistant should write now.
_Avoid_: User prompt, second box, task prompt

**Generated prompt**:
The model's reply, returned by the prompt assistant as its prompt output.
_Avoid_: Response, completion, answer

**Skill**:
A directory containing a `SKILL.md` whose body teaches a prompt-writing method
and that the prompt assistant can attach to the master prompt.
_Avoid_: Plugin, preset, template

**Skill reference**:
A Markdown file inside a skill, other than `SKILL.md`, that can be attached
individually alongside the skill.
_Avoid_: Reference doc, attachment file

**Linked reference**:
A skill reference whose path `SKILL.md` or another linked reference mentions,
attached automatically whenever its skill is selected.
_Avoid_: Auto reference, required reference

**Skill allowlist**:
The configured set of skill names the prompt assistant may show and attach.
_Avoid_: Enabled skills, skill filter

**Attached context**:
The ordered set of `SKILL.md` bodies and skill references included in one
request to the model.
_Avoid_: Context files, injected docs

**VRAM policy**:
The prompt assistant's choice of whether ComfyUI's loaded models are moved to
RAM before the model runs and whether the language model is released from the
GPU afterwards.
_Avoid_: Offload mode, memory mode, VRAM optimization

### Output review

**Output gallery**:
A successor node that lists the latest generated images, videos, and audio
under one subfolder of the ComfyUI output root and shows them in the graph
without running the workflow. Stable ID: `LFGG_OutputGallery`.
_Avoid_: Output browser, file explorer node, media viewer, recent outputs

**Gallery item**:
One file the output gallery lists, identified by its subfolder and filename
relative to the output root and served only through ComfyUI's `/view` route.
_Avoid_: Asset, entry, thumbnail

**Media filter**:
The single output gallery choice that limits items to all media, one kind
(images, videos, audio), or one file extension.
_Avoid_: Kind filter, type filter, extension filter

**Selected preview**:
The one gallery item shown large with native media controls above the tile
grid. Session state only; never serialized.
_Avoid_: Active item, focused item, player

**Gallery refresh**:
A new listing request triggered by the refresh button, a widget change, or a
finished queue run. Never an interval.
_Avoid_: Poll, auto-update, sync

**Scan cap**:
The fixed maximum number of directory entries one gallery refresh visits
before it stops and reports the list as truncated.
_Avoid_: File limit, page size, max results

### Text replacement

**String join**:
A successor node that combines ordered input strings by placing one separator
between each adjacent pair. Stable ID: `LFGG_StringJoin`.
_Avoid_: String concatenate, text combiner, special text node

**String replace**:
A successor node that replaces every exact occurrence of search text in source
text. Stable ID: `LFGG_StringReplace`.
_Avoid_: Literal replace, simple string replace

**Regex string replace**:
A successor node that replaces every source-text match using either literal or
regular-expression matching. Stable ID: `LFGG_StringReplaceRegex`.
_Avoid_: Advanced string replace, special string replace
