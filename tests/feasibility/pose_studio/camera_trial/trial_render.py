"""Original ellipsoid proxy rig for a projection experiment, not production art."""

import json
import resource
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image


def figure(index, x, z):
    parts = []

    def add(a, b, radius):
        direction = np.subtract(b, a)
        length = np.linalg.norm(direction)
        axis = direction / length
        center = np.add(a, b) / 2 + [x, 0, z]
        inverse = np.eye(3) / radius + np.outer(axis, axis) * (
            1 / (length / 2 + radius * 0.55) - 1 / radius
        )
        parts.append([center.tolist(), inverse.tolist(), index])

    add((0, 1.54, 0), (0, 1.68, 0), 0.101)
    add((0, 1.40, 0), (0, 1.56, 0), 0.064)
    add((0, 1.16, 0), (0, 1.34, 0), 0.19)
    add((0, 0.89, 0), (0, 1.14, 0), 0.152)
    for sign in (-1, 1):
        hip = (0.091 * sign, 0.92, 0)
        knee = (0.117 * sign, 0.50, 0.029)
        ankle = (0.13 * sign, 0.09, 0)
        add(hip, knee, 0.09)
        add(knee, ankle, 0.063)
        add(ankle, (0.13 * sign, 0.047, 0.135), 0.058)
        shoulder = (0.183 * sign, 1.36, 0)
        elbow = (0.25 * sign, 1.08, 0.06)
        wrist = (0.28 * sign, 0.83, 0.13)
        tip = (0.28 * sign, 0.68, 0.16)
        if sign == 1 and index == 1:
            elbow, wrist, tip = (
                (0.29, 1.25, 0.27),
                (0.24, 1.33, 0.52),
                (0.22, 1.38, 0.66),
            )
        add(shoulder, elbow, 0.065)
        add(elbow, wrist, 0.051)
        add(wrist, tip, 0.043)
    return parts


def scene(width, height, focal, eye, near, parts):
    return dict(
        width=width, height=height, focal=focal, eye=eye, near=near, parts=parts
    )


def cases():
    pair = figure(1, -0.12, 0) + figure(2, 0.16, -0.42)
    group = sum((figure(i + 1, (i - 2.5) * 0.55, -0.3 * (i % 2)) for i in range(6)), [])
    return {
        "portrait": scene(384, 576, 770, [0, 0.9, 2.6], 0.05, pair),
        "landscape": scene(640, 360, 500, [0.08, 1, 2.6], 0.05, pair),
        "hand": scene(512, 384, 490, [0.095, 1.36, 0.88], 0.05, pair),
        "clip": scene(512, 384, 490, [0.095, 1.36, 0.88], 0.25, pair),
        "group": scene(1024, 1024, 910, [0, 0.9, 3.3], 0.05, group),
    }


def render(scene):
    width, height, focal = scene["width"], scene["height"], scene["focal"]
    eye, near, parts = scene["eye"], scene["near"], scene["parts"]
    depth = np.full((height, width), np.inf)
    xs = np.arange(width) + 0.5 - width / 2
    ys = height / 2 - np.arange(height) - 0.5
    # Asymmetric 800 x 600 coordinate ramp. Cover, 1.25x, pan (0.2, 0.8).
    scale = max(width / 800, height / 600) * 1.25
    rgb = np.zeros((height, width, 3), np.uint8)
    rgb[..., 1] = (xs + width / 2 + 0.2 * (800 * scale - width)) / (800 * scale) * 255
    rgb[..., 2] = (
        (height / 2 - ys[:, None] + 0.8 * (600 * scale - height)) / (600 * scale) * 255
    )
    points = []
    for origin, inverse, owner in parts:
        cx, cy, cz = c = np.subtract(origin, eye)
        points.append([width / 2 - focal * cx / cz, height / 2 + focal * cy / cz])
        matrix = np.array(inverse)
        radius = 1 / np.linalg.eigvalsh(matrix).min()
        if -cz + radius <= near:
            continue

        def bounds(center, size, r=radius, z=-cz):
            values = [
                focal * a / b
                for a in (center - r, center + r)
                for b in (max(near, z - r), z + r)
            ]
            return slice(
                max(0, int(size / 2 + min(values))),
                max(0, min(size, int(size / 2 + max(values)) + 1)),
            )

        ix, iy = bounds(cx, width), bounds(-cy, height)
        dx, dy = xs[None, ix] / focal, ys[iy, None] / focal
        rays = [a * dx + b * dy - d for a, b, d in matrix]
        center = matrix @ c
        aa = sum(v * v for v in rays)
        bb = sum(v * k for v, k in zip(rays, center, strict=True))
        delta = bb * bb - aa * (center @ center - 1)
        t = (bb - np.sqrt(np.maximum(delta, 0))) / aa
        tile = depth[iy, ix]
        visible = (delta >= 0) & (t >= near) & (t < tile)
        tile[visible] = t[visible]
        normal = np.stack([v[visible] for v in rays], axis=1) * t[visible, None]
        normal = (normal - center) @ matrix
        normal /= np.linalg.norm(normal, axis=1, keepdims=True)
        shade = 105 + 140 * np.maximum(0, normal @ [-0.48, 0.64, 0.6])
        rgb[iy, ix, 0][visible] = 120 + owner * 20
        rgb[iy, ix, 1:][visible] = shade[:, None]
    return rgb, points


if __name__ == "__main__":
    scenes = cases()
    if len(sys.argv) == 1:
        Path("cases.json").write_text(json.dumps(scenes))
        for name, scene in scenes.items():
            pixels, _ = render(scene)
            mask = pixels[:, :, 0] > 100
            pixels[mask, 0] = pixels[mask, 1]
            Image.fromarray(pixels).save(name + "-cpu.png")
    else:
        count = int(sys.argv[1])
        assert count in (1, 8)
        start = time.perf_counter()
        images = []
        for i in range(count):
            scenes["group"]["eye"][0] = 0.035 * i
            rgb, _ = render(scenes["group"])
            images.append(rgb.astype(np.float32) / 255)
        print(
            count,
            time.perf_counter() - start,
            "seconds",
            resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
            "KiB RSS",
        )
