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


def _skin(person, part, rows, sign, pivots, correctives):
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
    # Match the flexion-dependent cap correction in mesh.mjs.
    for joint, span, gain in correctives.get(part, ()):
        if (q := joints.get(side + joint)) is None:
            continue
        band = np.maximum(0, 1 - ((y - pivots[joint][2]) / span) ** 2)
        swell = gain * band**2 * (q[0] ** 2 + q[2] ** 2)
        rx *= 1 + swell
        rz *= 1 + swell * 0.45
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

    # Rotate the section about each local pivot, distal to proximal.
    # Normalized quaternion interpolation keeps the radius at deep bends.
    points = rest.copy()
    matrix = np.eye(3)
    translation = np.zeros(3)

    def bend(name, weight=1, pivot=None):
        nonlocal points, matrix, translation
        if name not in joints:
            return
        if pivot is None:
            local = name.removeprefix(side)
            _, x, py, z = pivots[local]
            if local == "Clavicle":
                x *= sign * shoulder
            elif local != name:
                x = sign * (
                    x + (92 * (hip - 1) if part == "leg" else 195 * (shoulder - 1))
                )
            pivot = [x, py, z]
        if deform and name.startswith(side) and name != side + "Clavicle":
            pivot = shape(pivot, pivot[1] < (85 if part == "leg" else 805))
        center = np.array(pivot)
        q = np.asarray(joints[name])
        if np.isscalar(weight):
            r = rotation(q)
            points = (points - center) @ r.T + center
            if part == "head":
                translation = r @ (translation - center) + center
                matrix = r @ matrix
            return
        t = np.clip(weight, 0, 1)
        t = (t * t * (3 - 2 * t)).reshape(len(rows), -1, 1)
        if q[3] < 0:
            q = -q
        u = t * q[:3]
        w = 1 + t * (q[3] - 1)
        v = points - center
        cross = 2 * np.cross(u, v)
        points += (w * cross + np.cross(u, cross)) / (
            w * w + np.sum(u * u, axis=-1, keepdims=True)
        )

    if finger:
        for i in (3, 2, 1):
            _, px, py, pz = bones[i - 1]
            bend(
                side + part + str(i),
                (py + 6 - y) / 12,
                [sign * (px + 195 * (shoulder - 1)), py, pz],
            )
    if finger or part == "arm":
        bend(side + "Hand", 1 if finger else (800 - y) / 62)
        bend(side + "Wrist", 1 if finger else (858 - y) / 83)
        bend(side + "Elbow", (1145 - y) / 145)
        bend(side + "Shoulder")
        bend(side + "Clavicle")
    if part == "leg":
        forefoot = (z[:, None] + rz[:, None] * np.sin(angle) - 70) / 58
        bend(side + "Toes", np.where(y[:, None] < 85, forefoot, 0))
        bend(side + "Foot", (90 - y) / 65)
        bend(side + "Ankle", (135 - y) / 95)
        bend(side + "Knee", (568 - y) / 156)
        bend(side + "Hip")
    if part in ("torso", "head"):
        bend("head", 1 if part == "head" else (1480 - y) * (-1 / 40))
        bend("neck", 1 if part == "head" else (y - 1400) / 90)
    if part != "leg":
        torso = part == "torso"
        if torso:
            band = np.clip((y - 1250) / 110, 0, 1) * np.clip((1470 - y) / 60, 0, 1)
            for direction, prefix in ((1, "left"), (-1, "right")):
                # Clavicles move the outer shoulder, leaving the neck anchored.
                mask = band[:, None] * np.clip(
                    (direction * rest[..., 0] / shoulder - 45) / 135, 0, 1
                )
                bend(prefix + "Clavicle", mask, [direction * 40 * shoulder, 1380, 12])
        bend("upperChest", (y - 1200) / 190 if torso else 1)
        bend("chest", (y - 1050) / 220 if torso else 1)
        bend("spine", (y - 870) / 215 if torso else 1)
    bend("pelvis")
    root = rotation(person["rotation"])
    points = points @ root.T
    matrix = root @ matrix
    translation = root @ translation
    scale = person["height"] / 1760
    yield points * scale + person["position"], 1
    if part == "head":
        for detail, color in _face(person, matrix, translation):
            yield (detail @ matrix.T + translation) * scale + person["position"], color


def mesh(scene):
    profiles = _profiles()
    pivots = profiles.pop("pivots")
    correctives = profiles.pop("correctives")
    vertices = []
    faces = []
    colors = []
    count = 0
    for person in scene["figures"]:
        for part, rows in profiles.items():
            for sign in (1,) if part in ("torso", "head") else (1, -1):
                for points, color in _skin(
                    person, part, rows, sign, pivots, correctives
                ):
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
