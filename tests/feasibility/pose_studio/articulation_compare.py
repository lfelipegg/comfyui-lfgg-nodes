"""Compare each isolated editor canvas with the same headless render."""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

from lfgg_nodes.pose_render import render_scene
from lfgg_nodes.pose_rig import mesh
from lfgg_nodes.pose_scene import load_scene

names = (
    "cross hips face raised crouch kneel sit walk run look twist tiptoe shake grasp six"
).split()
if "--templates" in sys.argv:
    names = sorted(p.stem for p in Path(".").glob("*.vertices"))
    assert names
for name in names:
    scene = load_scene(Path(name + ".json").read_text(), "c0,c1,c2,c3")
    vertices = np.fromfile(name + ".vertices", dtype=np.float32).reshape(-1, 3)
    np.testing.assert_allclose(vertices, mesh(scene)[0], atol=3e-7, rtol=0)
    views = [
        np.asarray(Image.open(f"{name}-c{i}.png").convert("RGB")) / 255
        for i in range(4)
    ]
    height, width = views[0].shape[:2]
    overlaps, errors = [], []
    for gpu, tensor in zip(views, render_scene(scene, width, height), strict=True):
        cpu = tensor[0].numpy()
        a, b = [abs(image[..., 0] - 0.24) > 0.08 for image in (gpu, cpu)]
        overlaps.append(np.logical_and(a, b).sum() / np.logical_or(a, b).sum())
        errors.append(np.abs(gpu - cpu).mean())
    print(name, width, height, min(overlaps), max(errors), flush=True)
    assert min(overlaps) > 0.975 and max(errors) < 0.01
