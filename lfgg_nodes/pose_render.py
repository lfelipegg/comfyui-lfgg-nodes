"""CPU reference rendering. Camera convention is +Y up, looking along -Z."""

import math

import numpy as np
import torch

from .composition import MAX_BATCH_PIXELS
from .pose_rig import mesh, rotation

NEAR = 0.02


def _clip(view, normals, faces, colors):
    """Keep complete triangles fast. Split only triangles crossing the near plane."""
    inside = view[:, 2] <= -NEAR
    if inside.all():
        return view, normals, faces, colors
    count = inside[faces].sum(axis=1)
    extra = []
    shades = []
    for i in np.flatnonzero((count > 0) & (count < 3)):
        triangle = np.column_stack((view[faces[i]], normals[faces[i]]))
        polygon = []
        for j, b in enumerate(triangle):
            a = triangle[j - 1]
            if (a[2] <= -NEAR) != (b[2] <= -NEAR):
                polygon.append(a + (b - a) * ((-NEAR - a[2]) / (b[2] - a[2])))
            if b[2] <= -NEAR:
                polygon.append(b)
        for j in range(2, len(polygon)):
            extra.extend((polygon[0], polygon[j - 1], polygon[j]))
            shades.append(colors[i])
    faces, colors = faces[count == 3], colors[count == 3]
    if extra:
        indices = np.arange(len(extra)).reshape(-1, 3) + len(view)
        faces = np.concatenate([faces, indices])
        colors = np.concatenate([colors, shades])
        extra = np.array(extra)
        view = np.concatenate([view, extra[:, :3]])
        normals = np.concatenate([normals, extra[:, 3:]])
    return view, normals, faces, colors


def _raster(vertices, faces, normals, colors, camera, width, height):
    inverse = rotation(camera["rotation"])
    view = (vertices - camera["position"]) @ inverse
    focal = 0.5 * height / math.tan(math.radians(camera["fov"]) / 2)
    view, normals, faces, colors = _clip(view, normals, faces, colors)
    depth = np.maximum(NEAR, -view[:, 2])
    screen = view[:, :2] * [focal, -focal] / depth[:, None] + [width / 2, height / 2]
    xy = screen[faces]
    lower = xy.min(axis=1)
    upper = xy.max(axis=1)
    return xy, lower, upper, faces, normals @ inverse, colors, depth


def _tile(projection, x0, y0, width, height):
    xy, lower, upper, faces, normals, colors, depth = projection
    keep = (
        (lower[:, 0] < x0 + width)
        & (lower[:, 1] < y0 + height)
        & (upper[:, 0] > x0)
        & (upper[:, 1] > y0)
    )
    xy = xy[keep] - [x0, y0]
    faces = faces[keep]
    colors = colors[keep]
    lower = np.maximum(0, np.floor(xy.min(axis=1))).astype(int)
    upper = np.minimum([width, height], np.ceil(xy.max(axis=1))).astype(int)
    extent = np.maximum(upper - lower, 0)
    areas = extent[:, 0] * extent[:, 1]
    zbuffer = np.full(width * height, np.inf)
    pixels = np.zeros(width * height, dtype=np.float32)
    ends = np.cumsum(areas)
    for start in range(0, int(areas.sum()), 32768):
        sample = np.arange(start, min(start + 32768, ends[-1]))
        indexes = np.searchsorted(ends, sample, side="right")
        offset = sample - (ends[indexes] - areas[indexes])
        x = lower[indexes, 0] + offset % extent[indexes, 0]
        y = lower[indexes, 1] + offset // extent[indexes, 0]
        a, b, c = xy[indexes].transpose(1, 0, 2)
        u, v = (b - a).T
        s, t = (c - a).T
        det = u * t - v * s
        det[abs(det) < 1e-10] = np.nan
        dx, dy = x + 0.5 - a[:, 0], y + 0.5 - a[:, 1]
        j, k = (dx * t - dy * s) / det, (dy * u - dx * v) / det
        weights = np.stack([1 - j - k, j, k], axis=1)
        inside = (weights >= 0).all(axis=1)
        ids = (y * width + x)[inside]
        triangles = faces[indexes[inside]]
        bary = weights[inside] / depth[triangles]
        distances = 1 / bary.sum(axis=1)
        np.minimum.at(zbuffer, ids, distances)
        front = distances == zbuffer[ids]
        n = np.einsum("ij,ijk->ik", bary[front], normals[triangles[front]])
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        shade = 0.44 + 0.48 * np.maximum(0, n @ [-0.48, 0.64, 0.6])
        pixels[ids[front]] = np.minimum(1, shade * colors[indexes[inside][front]])
    cover = np.isfinite(zbuffer).reshape(height // 2, 2, width // 2, 2)
    tone = pixels.reshape(height // 2, 2, width // 2, 2)
    return tone.mean(axis=(1, 3)), cover.mean(axis=(1, 3), dtype=np.float32)


def _crop(source, crop, width, height, x, y, w, h):
    _, _, sh, sw = source.shape
    scale = max(width / sw, height / sh) * crop["zoom"]
    u = (
        torch.arange(x, x + w, dtype=torch.float32)
        + 0.5
        + crop["x"] * (sw * scale - width)
    )
    v = (
        torch.arange(y, y + h, dtype=torch.float32)
        + 0.5
        + crop["y"] * (sh * scale - height)
    )
    grid = torch.stack(
        torch.meshgrid(
            2 * u / (sw * scale) - 1, 2 * v / (sh * scale) - 1, indexing="xy"
        ),
        dim=-1,
    )
    return torch.nn.functional.grid_sample(
        source, grid[None], align_corners=False, padding_mode="border"
    )[0].permute(1, 2, 0)


def _check_background(source):
    if (
        not isinstance(source, torch.Tensor)
        or source.ndim != 4
        or source.shape[0] != 1
        or source.shape[3] != 3
        or not 0 < source.shape[1] * source.shape[2] <= MAX_BATCH_PIXELS
        or source.layout != torch.strided
        or source.dtype
        not in (torch.float16, torch.float32, torch.float64, torch.bfloat16)
    ):
        raise ValueError(
            "LFGG Pose Studio: background must be one floating RGB image "
            "up to 16,777,216 pixels"
        )
    low, high = torch.aminmax(source.detach())
    if not (low.item() >= 0 and high.item() <= 1):
        raise ValueError("LFGG Pose Studio: background must be finite and in [0,1]")


def render_scene(scene, width, height, background=None, *, interrupt=None):
    if not (
        width > 0
        and height > 0
        and width * height * len(scene["cameras"]) <= MAX_BATCH_PIXELS
    ):
        raise ValueError(
            "LFGG Pose Studio: reduce the long side or remove cameras "
            "to fit 16,777,216 total pixels"
        )
    if background is not None:
        _check_background(background)
    geometry = mesh(scene)
    source = None
    device, dtype = "cpu", torch.float32
    if background is not None:
        device, dtype = background.device, background.dtype
        source = (
            background.detach()
            .to(device="cpu", dtype=torch.float32)
            .permute(0, 3, 1, 2)
        )
    outputs = []
    for camera in scene["cameras"]:
        projection = _raster(*geometry, camera, 2 * width, 2 * height)
        image = torch.empty((1, height, width, 3), device=device, dtype=dtype)
        visible = False
        for y in range(0, height, 256):
            for x in range(0, width, 256):
                if interrupt:
                    interrupt()
                h, w = min(256, height - y), min(256, width - x)
                tone, alpha = _tile(projection, 2 * x, 2 * y, 2 * w, 2 * h)
                visible |= bool(alpha.any())
                if source is None:
                    base = {"gray": 0.24, "light": 0.94, "dark": 0.065}[
                        scene["backdrop"]
                    ]
                else:
                    base = _crop(
                        source, camera["background"], width, height, x, y, w, h
                    )
                color = (
                    torch.from_numpy(tone)[..., None]
                    + base * torch.from_numpy(1 - alpha)[..., None]
                )
                image[0, y : y + h, x : x + w].copy_(color)
        if not visible:
            raise ValueError(
                f"LFGG Pose Studio: camera {camera['name']} misses every figure"
            )
        outputs.append(image)
    return tuple(outputs)
