# LFGG Pose Studio

Open **Edit scene** to pose one to six figures. Choose a figure in the list
even if another figure hides it. Start with a pose or drag a wrist or ankle.
Hold Alt while dragging to change depth. Drag empty space to orbit, Shift-drag
to pan and scroll to change field of view. Use **Inspect freely** to explore
without moving an output camera. **Copy view to camera** saves that framing.

The **Edit** menu switches between body, joint, hand, face, camera and
background controls. World pins hold a wrist, ankle or fingertip in place.
A gap means the target is out of reach. Move the pin or release it. The
numeric fields provide keyboard alternatives. Use **Undo** and **Redo** in
the draft. **Apply** updates the workflow once. **Cancel** discards the draft.

Each saved camera has its own IMAGE output after width and height. The
preview selector never reroutes a wire. Disconnect a camera before deleting it.
Connect an output to Preview Image or VAE Encode. The background accepts
one RGB image. Adjust its cover crop independently for each camera.

The editable scene travels with the workflow. In native widgets or API
mode, keep camera_layout equal to the comma-separated camera IDs in scene
order. An upstream scene must match this layout. A reserved output for
a missing camera blocks its consumer. Combined output area is limited to
16,777,216 pixels. Lower the long side or remove a view to stay within it.

## Align a background

Choose **Background** to pan or zoom the cover crop. A local preview guide
stays in the open editor. Only the connected IMAGE reaches the renderer.
Run the graph to check the actual composite in Preview Image.

## Optional offline photo toolkit

Manual editing and rendering work without these files. To prepare photo
import, obtain these seven files once on a connected machine and keep
them together outside the pack. The total size is 41,439,050 bytes.
Keep the upstream licenses and notices with your copies.

- Use the three dist files listed below from
  [ONNX Runtime Web 1.31.1](https://www.npmjs.com/package/onnxruntime-web/v/1.31.1)
  (MIT). Select the WASM runtime, with SIMD support.
- Use the full precision models for
  [person detection](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/person_detection_mediapipe),
  [body](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/pose_estimation_mediapipe) and
  [hands](https://github.com/opencv/opencv_zoo/tree/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/handpose_estimation_mediapipe)
  from OpenCV Zoo (Apache-2.0). Download the actual Git LFS objects.
- Use the 478-point [Face Landmarker ONNX conversion](https://github.com/yakhyo/mediapipe-face-mesh-onnx/releases/tag/weights)
  from [Yakhyokhuja Valikhujaev](https://github.com/yakhyo/mediapipe-face-mesh-onnx#license-and-attribution)
  (Apache-2.0).

The worker verifies SHA-256 before loading any code or weights. Use
localhost or HTTPS with WebGL 2, Web Crypto, module workers, blob modules,
OffscreenCanvas and WebAssembly SIMD enabled. Tested in Chromium 151.
There is no runtime download, pack upload, server analysis or capture cache.

| File | SHA-256 |
| --- | --- |
| `handpose_estimation_mediapipe_2023feb.onnx` | `db0898ae717b76b075d9bf563af315b29562e11f8df5027a1ef07b02bef6d81c` |
| `face_landmarker_Nx3x256x256.onnx` | `111795f8703cdeb6d0c68a9f3cc966a0f23f8786bb00f4577a11f461fc4276ac` |
| `ort.wasm.min.mjs` | `c21d9c326d453a4a61398270c804d5979e118540597cb0c07f7b3d64e6098234` |
| `ort-wasm-simd-threaded.mjs` | `30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3` |
| `ort-wasm-simd-threaded.wasm` | `4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d` |
| `person_detection_mediapipe_2023mar.onnx` | `47fd5599d6fa17608f03e0eb0ae230baa6e597d7e8a2c8199fe00abea55a701f` |
| `pose_estimation_mediapipe_2023mar.onnx` | `9d89c599319a18fb7d2e28451a883476164543182bafca5f09eb2cf767ed2f3f` |

### Import and relink

1. Choose **Import photos**, select the toolkit files together, and choose
   one to eight local JPEG or PNG stills. Each view is limited to 32 MiB
   and 24 megapixels, with 128 MiB total. Use only authorized captures.
2. For two or more views, confirm synchronization or a motionless pose.
   Include a UTF-8 capture.json of at most 256 KiB. Use version 1, units
   **m** or **mm**, and an array named **views**. Each view needs a unique
   **id**, **image** (exact selected filename), oriented **width** and
   **height**, **K**, **distortion**, **R** and **t**. Use row-major
   3×3 matrices, a three-element translation, and the five
   [OpenCV coefficients](https://docs.opencv.org/4.x/d9/d0c/group__calib3d.html)
   k1, k2, p1, p2, k3. Use five zeros for a pinhole. The camera frame
   is right, down, forward. World coordinates use Y up. Apply R then
   add t to convert world to camera. Calibrate the actual oriented pixels.
3. Choose **Analyze locally**. Compare source markers and the front and
   side views. Drag markers to correct them. Check matches before accepting
   a partial group. A single view is **Estimated**. An experimental
   **Measured** joint passed geometric checks in two or more views.
   Residuals are pixel discrepancies after fitting. **The 5 cm accuracy
   targets remain unverified.** Treat missing hands, small faces, gaze
   and overlapping people with care. Missed people may need manual posing.
4. Choose **Add**, **Skip** or a named **Replace / Refit** target for each
   person. Review the listed changes before confirming. **Use selected**
   returns to the draft. A single-photo inspection view can be copied to
   an output camera. Adjust pose and depth before **Apply**. Moving fitted
   joints marks them **Edited**. Camera changes preserve their status.
5. To relink, reopen import and reselect the files. The optional 40-character
   label is visible before saving. The workflow remembers it as
   `lfggCaptureLabel` and stores compact joint status in `lfggMeasurements`.
   Neither property grants file access. The applied scene includes the
   derived poses and expressions. Raw observations, images, calibration,
   toolkit files and file handles stay out of the workflow and API prompt.
