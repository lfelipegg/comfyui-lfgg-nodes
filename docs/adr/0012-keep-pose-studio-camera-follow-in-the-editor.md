# Keep Pose Studio camera follow in the editor

An artist can lock a camera to a hand, change the pose, save the workflow
and resume editing later. Pose Studio will remember the target and follow
mode per camera in workflow editor metadata. **Apply** saves the resulting
position, rotation, vertical field of view and background crop in the
ordinary output camera.

Resolving the lock in the renderer would let an API client move a figure
and have the camera follow automatically. It would also make the rendered
view depend on target resolution, rig conventions and a new scene contract.
Instead, the editor resolves follow while editing. A queued workflow
renders the last applied view even with the extension disabled, the preset
deleted or the editor metadata absent. API clients moving figures must
supply any desired camera changes themselves.

Restoring a lock never moves a camera on load. A missing or invalid target
leaves the applied view intact and follow off. Keep camera identity and
wires under [ADR 0010](0010-preserve-pose-studio-camera-links.md). See
the [camera plan](../plans/2026-12-12-pose-studio-cameras.md) for editing
and recovery behavior.
