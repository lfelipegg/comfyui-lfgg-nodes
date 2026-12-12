# Preserve Pose Studio camera links across scene edits

Pose Studio places width and height first and reserves the next eight
backend positions for camera images. The enhanced node shows one image
socket per created camera. Each camera has a persistent identity independent
of its name, display order and preview selection.

Workflow links refer to output positions. Removing an unwired camera can
therefore redirect a later camera's wire even when its label looks right.
Refuse removal of a wired camera. Apply other edits only when links can be
preserved for every surviving camera, otherwise keep the original scene and
explain the conflict. This costs more than exposing eight permanent sockets
but keeps a single-camera graph compact and protects the views sent to
downstream samplers.

The declared `camera_layout` string holds the expected camera IDs in output
order. Apply updates it with the scene and sockets in one edit. The backend
rejects a mismatch before rendering, including API prompts. Native edits
that change IDs or their order must update both inputs. A linked scene must
match the local layout. Names and preview selection are irrelevant.

This check became necessary during the 2026-12-12 trial. With only a linked
scene string, both tested backends sent C to A's preview when the upstream
order changed from A,C to C,A. The numeric wire had not changed. The
previous layout cannot be recovered from the incoming scene alone.

See the [wiring prototype](../plans/2026-12-12-pose-studio-implementation.md#camera-wiring).
