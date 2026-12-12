# Keep pose templates independent of workflows

Pose Studio will keep **My poses** in the browser and exchange templates
as versioned JSON files. A shared server library would make the same
collection available on multiple devices but would require server storage
and decisions about who can read and change it.

Using a template copies the resulting figures and their solved poses into
the draft. Apply saves the normal pose scene. A workflow remains renderable
after the library changes, on a different host or with the editor disabled.
The library and its file format can evolve independently of the scene.

The collection is local to the browser profile and ComfyUI origin.
Changing origins or clearing site data can make saved templates unavailable.
Offer explicit export and import for backup and transfer.

See the [template library plan](../plans/2026-12-12-pose-template-library.md)
and [capture privacy decision](0009-keep-pose-capture-in-the-browser.md).
