"""Compare browser and CPU artifacts. Use an empty disposable working directory."""

import json
from pathlib import Path

import numpy as np
from camera_trial.trial_render import cases, render
from PIL import Image

for name, scene in cases().items():
    pixels, points = render(scene)
    browser = np.asarray(Image.open(name + ".png"))[:, :, :3]
    projected = np.array(json.loads(Path(name + ".json").read_text()))
    error = np.linalg.norm(projected - points, axis=1).max()
    mask = pixels[:, :, 0] > 100
    other = browser[:, :, 0] > 100
    iou = np.sum(mask & other) / np.sum(mask | other)
    # Red encodes the figure number in the diagnostic pass.
    wrong = np.sum((pixels[:, :, 0] != browser[:, :, 0]) & mask & other)
    crop = np.abs(pixels.astype(int) - browser)[~(mask | other)].max()
    print(name, "max px", error, "IoU", iou, "wrong owner", wrong, "crop", crop)
    assert error <= 1 and iou > 0.999 and wrong <= 5 and crop <= 1
