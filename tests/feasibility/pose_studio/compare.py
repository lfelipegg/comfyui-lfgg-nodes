"""Compare preview.mjs output in a disposable directory with repo on PYTHONPATH."""

import json
import resource
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

from lfgg_nodes.pose_render import render_scene
from lfgg_nodes.pose_scene import DEFAULT_SCENE


def benchmark(n):
    scene = json.loads(DEFAULT_SCENE)
    scene["figures"] = [
        dict(scene["figures"][0], id=f"f{i}", position=[(i - 2.5) * 0.61, 0, 0])
        for i in range(6)
    ]
    scene["cameras"] = [
        dict(scene["cameras"][0], id=f"c{i}", position=[0.03 * i, 0.88, 6])
        for i in range(n)
    ]
    start = time.perf_counter()
    images = render_scene(scene, 1024, 1024)
    print(
        len(images),
        "views",
        time.perf_counter() - start,
        "s",
        resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
        "KiB",
    )


def compare():
    for name in ("standing", "overlap", "fingers", "stretched"):
        scene = json.loads(Path(name + "-scene.json").read_text())
        browser = np.asarray(Image.open(name + "-webgl.png").convert("RGB")) / 255
        height, width = browser.shape[:2]
        cpu = render_scene(scene, width, height)[0].numpy()[0]
        masks = [abs(image[..., 0] - 0.24) > 0.08 for image in (cpu, browser)]
        overlap = np.logical_and(*masks).sum() / np.logical_or(*masks).sum()
        mae = np.abs(cpu - browser).mean()
        print(name, "IoU", overlap, "MAE", mae)
        assert overlap > 0.975 and mae < 0.01
        if name == "overlap":
            singles = [
                render_scene(dict(scene, figures=[f]), width, height)[0].numpy()[0]
                for f in scene["figures"]
            ]
            a, b = (s[..., 0] for s in singles)
            both = (a > 0.4) & (b > 0.4) & (abs(a - b) > 0.1)
            assert both.sum() > 100
            owner = [abs(im[..., 0] - a) < abs(im[..., 0] - b) for im in (cpu, browser)]
            assert np.mean((owner[0] != owner[1])[both]) < 0.03


if __name__ == "__main__":
    if len(sys.argv) > 1:
        benchmark(int(sys.argv[1]))
    else:
        compare()
