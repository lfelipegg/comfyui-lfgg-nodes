"""FK and skinning of pack-authored elliptical sections in millimeters."""

import json
from pathlib import Path

import numpy as np


def rotation(q):
    x, y, z, w = q
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
            [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
            [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
        ]
    )


def _profiles():
    root = Path(__file__).resolve().parents[1]
    path = (root / "web/pose_studio/rig.json").resolve(strict=True)
    if not path.is_relative_to(root) or path.stat().st_size > 65536:
        raise ValueError("LFGG Pose Studio: invalid rig asset")
    return json.loads(path.read_text(encoding="utf-8"))


def _finger(digit, bones):
    points = np.array(bones)[:, 1:]
    radii = {"Thumb": 11, "Index": 9, "Middle": 9, "Ring": 8.5, "Little": 7.5}
    samples = [-0.18, 0, 0.4, 0.87, 1, 1.36, 1.85, 2, 2.5, 2.82, 2.94, 3.04, 3.1, 3.13]
    sizes = [
        0.35,
        1.16,
        1.04,
        1,
        0.99,
        0.89,
        0.87,
        0.88,
        0.8,
        0.78,
        0.72,
        0.59,
        0.39,
        0.04,
    ]
    rows = []
    for t, r in zip(samples, sizes, strict=True):
        index = min(2, max(0, int(t)))
        x, y, z = points[index] + (t - index) * (points[index + 1] - points[index])
        radius = radii[digit] * r
        rows.append([y, x, z, radius, radius * 1.08])
    return rows[::-1]


def _face(person, matrix, translation):
    """Facial details share the final head transform, including the gaze frame."""
    face = person["face"]
    gaze = (
        np.subtract(person["gaze"], person["position"]) * 1760 / person["height"]
        - translation
    ) @ matrix
    angle = np.arange(16) * 2 * np.pi / 16
    lat = np.linspace(-1.56, 1.56, 11)[:, None]
    sphere = np.stack(
        [
            np.cos(lat) * np.cos(angle),
            np.broadcast_to(np.sin(lat), (len(lat), len(angle))),
            np.cos(lat) * np.sin(angle),
        ],
        axis=-1,
    )
    yield sphere * [13, 19, 16] + [0, 1607, 95], 1
    yield sphere * [9, 29, 12] + [0, 1622, 95], 1
    for sign in (-1, 1):
        yield sphere * [13, 26, 15] + [sign * 75, 1618, 0], 1
        yield sphere * [7, 17, 11] + [sign * 82, 1618, 2], 0.8
        center = [sign * 32, 1634, 88]
        opening = 1 - face["lids"]
        eye = sphere * [17, 1 + opening * 7, 6]
        eye[..., 2] -= sign * 0.46 * eye[..., 0]
        yield eye + center, 1.14
        if opening > 0.1:
            aim = gaze - center
            dx, dy = np.clip(aim[:2] / max(1, np.linalg.norm(aim)), -1, 1) * [9, 4]
            pupil = sphere * [5, 5 * opening, 2.6]
            pupil[..., 2] -= sign * 0.46 * pupil[..., 0]
            yield (
                pupil + [center[0] + dx, 1634 + dy * opening, 94 - sign * 0.46 * dx],
                0.29,
            )
        brow = sphere * [20, 3.2, 4]
        brow[..., 2] -= sign * 0.46 * brow[..., 0]
        brow[..., 1] -= sign * 0.1 * brow[..., 0] * face["brows"]
        yield brow + [sign * 33, 1653 + 10 * face["brows"], 85], 0.6
    mouth = sphere * [25, 1.8 + face["jaw"] * 9, 4.5]
    mouth[..., 1] += 8 * face["mouth"] * (mouth[..., 0] / 25) ** 2
    mouth[..., 2] -= 5 * (mouth[..., 0] / 25) ** 2
    yield mouth + [0, 1570 - 7 * face["jaw"], 99], 0.48


def _proportions(person, side, sign, arm):
    """Stretch each rest segment and carry its offset through the distal chain."""
    start, middle, end = (
        ("Shoulder", "Elbow", "Wrist") if arm else ("Hip", "Knee", "Ankle")
    )
    a = np.array([55 * sign, -293, -9] if arm else [16 * sign, -415, 14])
    b = np.array([21 * sign, -267, 61] if arm else [18 * sign, -405, -14])
    tip = np.array(
        [sign * (271 + 195 * (person["shoulders"] - 1)), 805, 47]
        if arm
        else [sign * (126 + 92 * (person["hips"] - 1)), 85, 0]
    )
    lengths = person["lengths"]
    u = a * (lengths.get(side + start, 1) - 1)
    v = b * (lengths.get(side + middle, 1) - 1)

    def shape(point, distal=False):
        point = np.asarray(point)
        y = point[..., 1:2] - tip[1]
        first = np.clip(1 + (y + b[1]) / a[1], 0, 1)
        second = np.clip(1 + y / b[1], 0, 1)
        stretch = (lengths.get(side + end, 1) - 1) * distal
        return point + first * u + second * v + stretch * (point - tip)

    return shape


def _skin(person, part, rows, sign):
    """Blend adjacent bone transforms over a band on either side of each joint."""
    side = "left" if sign > 0 else "right"
    shoulder = person["shoulders"]
    hip = person["hips"]
    build = person["build"]
    joints = person["joints"]
    finger = part[0].isupper()
    if finger:
        bones = rows
        rows = _finger(part, bones)
    widths = np.array(rows, dtype=float)
    y, x, z, rx, rz = widths.T
    if part == "torso":
        rx *= np.interp(y, [900, 1100, 1400, 1460], [hip, 1, shoulder, 1])
    if part == "leg":
        x += 92 * (hip - 1)
    if finger or part == "arm":
        x += 195 * (shoulder - 1)
    if part in ("arm", "leg", "torso"):
        rx *= 1 + 0.65 * (build - 1)
        rz *= 1 + 0.8 * (build - 1)
    segments = 24 if part in ("torso", "head") else 16
    angle = np.arange(segments) * 2 * np.pi / segments
    rest = np.stack(
        [
            sign * x[:, None] + rx[:, None] * np.cos(angle),
            np.broadcast_to(y[:, None], (len(rows), segments)),
            z[:, None] + rz[:, None] * np.sin(angle),
        ],
        axis=-1,
    )
    if part == "head":
        rest[..., 1] -= (
            np.clip((1580 - y[:, None]) / 60, 0, 1) * person["face"]["jaw"] * 17
        )

    deform = person["lengths"] and part not in ("torso", "head")
    if deform:
        shape = _proportions(person, side, sign, part != "leg")
        rest = shape(
            rest, finger or (y[:, None, None] < (85 if part == "leg" else 805))
        )

    matrix = rotation(person["rotation"])
    translation = np.zeros(3)

    def bend(name, pivot, weight):
        nonlocal matrix, translation, points
        if name not in joints:
            return
        if deform and name.startswith(side):
            pivot = shape(pivot, name[-1].isdigit())
        center = matrix @ pivot + translation
        matrix = matrix @ rotation(joints[name])
        translation = center - matrix @ pivot
        posed = rest @ matrix.T + translation
        points += (posed - points) * np.clip(weight, 0, 1)[:, None, None]

    points = rest @ matrix.T
    if finger or part in ("torso", "head", "arm"):
        bend(
            "spine",
            [0, 985, 0],
            (y - 870) / 215 if part == "torso" else np.ones_like(y),
        )
        bend(
            "chest",
            [0, 1180, 0],
            (y - 1050) / 220 if part == "torso" else np.ones_like(y),
        )
    if part in ("torso", "head"):
        bend("neck", [0, 1450, -10], (y - 1400) / 90)
        bend("head", [0, 1540, 0], (y - 1480) / 40)
    if part == "leg":
        bend(side + "Hip", [sign * 92 * hip, 905, 0], (970 - y) / 125)
        bend(side + "Knee", [sign * (108 + 92 * (hip - 1)), 490, 14], (553 - y) / 126)
        bend(
            side + "Ankle",
            [sign * (126 + 92 * (hip - 1)), 85, 0],
            (130 - y) / 70,
        )
    if finger or part == "arm":
        bend(side + "Shoulder", [sign * 195 * shoulder, 1365, -5], (1460 - y) / 125)
        bend(
            side + "Elbow",
            [sign * (250 + 195 * (shoulder - 1)), 1072, -14],
            (1125 - y) / 106,
        )
        bend(
            side + "Wrist",
            [sign * (271 + 195 * (shoulder - 1)), 805, 47],
            np.ones_like(y) if finger else (850 - y) / 65,
        )
    if finger:
        for i, (_, px, py, pz) in enumerate(bones[:3], 1):
            bend(
                side + part + str(i),
                [sign * (px + 195 * (shoulder - 1)), py, pz],
                (py + 6 - y) / 12,
            )
    scale = person["height"] / 1760
    yield points * scale + person["position"], 1
    if part == "head":
        for detail, color in _face(person, matrix, translation):
            yield (detail @ matrix.T + translation) * scale + person["position"], color


def mesh(scene):
    profiles = _profiles()
    vertices = []
    faces = []
    colors = []
    count = 0
    for person in scene["figures"]:
        for part, rows in profiles.items():
            for sign in (1,) if part in ("torso", "head") else (1, -1):
                for points, color in _skin(person, part, rows, sign):
                    segments = points.shape[1]
                    vertices.append(points.reshape(-1, 3))
                    index = np.arange((len(points) - 1) * segments)
                    following = (index // segments) * segments + (index + 1) % segments
                    faces.extend(
                        [
                            np.stack([index, index + segments, following], axis=1)
                            + count,
                            np.stack(
                                [following, index + segments, following + segments],
                                axis=1,
                            )
                            + count,
                        ]
                    )
                    colors.append(np.full(2 * len(index), color))
                    count += len(points) * segments
    vertices = np.concatenate(vertices)
    faces = np.concatenate(faces)
    a, b, c = vertices[faces].transpose(1, 0, 2)
    normals = np.zeros_like(vertices)
    cross = np.cross(b - a, c - a)
    for slot in faces.T:
        np.add.at(normals, slot, cross)
    normals /= np.maximum(1e-10, np.linalg.norm(normals, axis=1, keepdims=True))
    return vertices, faces, normals, np.concatenate(colors)
