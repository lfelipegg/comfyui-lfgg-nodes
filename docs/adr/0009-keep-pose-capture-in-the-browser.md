# Keep Pose Studio capture analysis in the browser

Pose Studio uses an optional offline browser toolkit to turn local photos
and camera calibration into an editable scene. Sending the photos to a
server-side estimator would simplify access to inference libraries, but
would also disclose the capture set to the ComfyUI host and make refitting
depend on server files.

Only the applied scene goes to the renderer. The workflow may remember
a relative label for relinking. Refit requires the user to reselect local
files. Rendering a saved pose requires neither the toolkit nor the photos.
The optional background is a separate, explicitly connected workflow image
that the backend can see.

See [Pose Studio design](../plans/2026-12-12-pose-studio-design.md#workflow-and-privacy).
