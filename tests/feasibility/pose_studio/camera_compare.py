"""Compare cameras.mjs output pixels, ignoring differing workflow PNG metadata."""

import sys
from pathlib import Path

import numpy as np
from PIL import Image


def compare(prefix):
    def load(name):
        return Image.open(Path(prefix + name + ".png")).convert("RGB")

    front = load("portrait-front")
    assert front.size == (672, 1008)
    np.testing.assert_array_equal(front, load("reference-front"))
    for label in ("portrait", "square", "landscape"):
        cpu = load(label + "-cpu")
        for source in ("editor", "node"):
            preview = load(label + "-" + source)
            expected = (
                np.asarray(cpu.resize(preview.size, Image.Resampling.LANCZOS)) / 255
            )
            actual = np.asarray(preview) / 255
            a, b = [abs(image[..., 0] - 0.24) > 0.08 for image in (expected, actual)]
            iou = np.logical_and(a, b).sum() / np.logical_or(a, b).sum()
            mae = np.abs(actual - expected).mean()
            print(prefix, label, source, preview.size, iou, mae)
            assert iou > 0.975 and mae < 0.01
    bg = np.asarray(load("composite-cpu")).astype(float)
    plain = np.asarray(load("landscape-cpu")).astype(float)
    mask = plain[..., 0] > 110
    assert np.abs(bg[mask] - plain[mask]).mean() < 1
    assert np.abs(bg[0, 0] - [32, 112, 189]).max() <= 1


for port in sys.argv[1:]:
    for mode in ("false", "true"):
        compare(f"shots-{int(port)}-{mode}")
