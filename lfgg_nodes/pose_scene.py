"""Pose Studio's applied scene. Transient editor and capture data stay outside."""

import json
import math
import re

DEFAULT_SCENE = json.dumps(
    {
        "version": 1,
        "rig": 1,
        "backdrop": "gray",
        "figures": [
            {
                "id": "person1",
                "name": "Figure 1",
                "position": [0, 0, 0],
                "rotation": [0, 0, 0, 1],
                "height": 1.76,
                "build": 1,
                "shoulders": 1,
                "hips": 1,
                "lengths": {},
                "joints": {},
                "pins": {},
                "overrides": [],
                "face": {"brows": 0, "lids": 0, "mouth": 0, "jaw": 0},
                "gaze": [0, 1.65, 3],
            }
        ],
        "cameras": [
            {
                "id": "front",
                "name": "Front",
                "position": [0, 0.88, 3],
                "rotation": [0, 0, 0, 1],
                "fov": 38,
                "background": {"zoom": 1, "x": 0.5, "y": 0.5},
            }
        ],
    },
    separators=(",", ":"),
)


MAX_SCENE_BYTES = 512 * 1024


def _require(valid, message):
    if not valid:
        raise ValueError(f"LFGG Pose Studio: {message}")


def _unique(pairs):
    obj = dict(pairs)
    _require(len(obj) == len(pairs), "duplicate JSON key")
    return obj


def _number(value):
    number = float(value)
    _require(math.isfinite(number), "expected finite numbers")
    return number


def _read(text):
    _require(isinstance(text, str), "scene must be JSON text")
    try:
        _require(
            len(text) <= MAX_SCENE_BYTES and len(text.encode()) <= MAX_SCENE_BYTES,
            "scene exceeds 512 KiB",
        )
        depth = 0
        for token in re.finditer(r'"(?:[^"\\]|\\.)*"|[{}\[\]]', text):
            char = token[0][0]
            if char != '"':
                depth += 1 if char in "[{" else -1
                _require(depth <= 12, "scene nesting exceeds 12 levels")
        scene = json.loads(
            text,
            object_pairs_hook=_unique,
            parse_float=_number,
            parse_int=_number,
            parse_constant=_number,
        )
        json.dumps(scene, ensure_ascii=False).encode()
        return scene
    except (UnicodeError, json.JSONDecodeError, RecursionError) as exc:
        raise ValueError("LFGG Pose Studio: malformed or deeply nested scene") from exc


SIDES = ("left", "right")
DIGITS = ("Thumb", "Index", "Middle", "Ring", "Little")
LIMBS = ("Shoulder", "Elbow", "Wrist", "Hip", "Knee", "Ankle")
JOINTS = {"spine", "chest", "neck", "head"}
TARGETS = set()
for side in SIDES:
    JOINTS.update(side + joint for joint in LIMBS)
    TARGETS.update((side + "Wrist", side + "Ankle"))
    for digit in DIGITS:
        JOINTS.update(side + digit + str(n) for n in range(1, 4))
        TARGETS.add(side + digit + "Tip")


def _fields(obj, keys, field):
    _require(
        isinstance(obj, dict) and obj.keys() == set(keys.split()),
        f"unexpected or missing fields in {field}",
    )


def _range(value, low, high, field):
    _require(
        type(value) in (int, float) and low <= value <= high,
        f"{field} must be a number from {low} to {high}",
    )


def _vector(value, field, *, rotation=False):
    size = 4 if rotation else 3
    _require(isinstance(value, list) and len(value) == size, f"invalid {field} vector")
    for component in value:
        _range(component, -100, 100, field)
    if rotation:
        _require(
            abs(sum(v * v for v in value) - 1) <= 1e-6,
            f"{field} must be a unit quaternion",
        )


def _transform(obj, seen):
    key = obj["id"]
    _require(
        isinstance(key, str)
        and re.fullmatch("[a-zA-Z][a-zA-Z0-9_-]{0,47}", key)
        and key not in seen,
        "expected unique figure and camera IDs",
    )
    seen.add(key)
    name = obj["name"]
    _require(
        isinstance(name, str)
        and 1 <= len(name) <= 64
        and name.strip()
        and not re.search(r"[\x00-\x1f\x7f]", name),
        "enter a short one-line name",
    )
    _vector(obj["position"], "position")
    _vector(obj["rotation"], "rotation", rotation=True)


ARTICULATED = (
    JOINTS
    | {"pelvis", "upperChest"}
    | {s + part for s in SIDES for part in ("Clavicle", "Hand", "Foot", "Toes")}
)


def _constraints(obj, ids):
    for name in ("poles", "plants", "contacts"):
        _require(isinstance(obj[name], dict), "invalid constraints")
    for name, direction in obj["poles"].items():
        _require(name in TARGETS and not name.endswith("Tip"), "unknown bend target")
        _vector(direction, "bend")
        _require(math.hypot(*direction) > 1e-6, "zero bend direction")
    for side, plant in obj["plants"].items():
        _fields(plant, "mode point rotation", "plant")
        _require(
            side in SIDES and plant["mode"] in ("flat", "toe", "auto"),
            "invalid foot plant",
        )
        _vector(plant["point"], "plant")
        _vector(plant["rotation"], "plant", rotation=True)
    for hand, c in obj["contacts"].items():
        _fields(c, "id joint offset", "contact")
        _require(
            hand in ("leftHand", "rightHand")
            and isinstance(c["id"], str)
            and c["id"] in ids
            and isinstance(c["joint"], str)
            and c["joint"] in ARTICULATED
            and (c["id"] != obj["id"] or c["joint"] != hand),
            "unknown contact",
        )
        _vector(c["offset"], "contact")


def _figure(obj, seen, enhanced):
    allowed_joints = ARTICULATED if enhanced else JOINTS
    _fields(
        obj,
        "id name position rotation height build shoulders hips lengths "
        "joints pins overrides face gaze"
        + (" poles plants contacts" if enhanced else ""),
        "figure",
    )
    _transform(obj, seen)
    _range(obj["height"], 0.8, 2.6, "height")
    for key in ("build", "shoulders", "hips"):
        _range(obj[key], 0.55, 1.6, key)
    for key, allowed in (
        ("joints", allowed_joints),
        ("pins", TARGETS),
        ("lengths", {s + j for s in SIDES for j in LIMBS}),
    ):
        entries = obj[key]
        _require(
            isinstance(entries, dict) and entries.keys() <= allowed,
            f"unknown {key} reference",
        )
        for joint, value in entries.items():
            if key == "lengths":
                _range(value, 0.6, 1.4, joint)
            else:
                _vector(value, joint, rotation=key == "joints")
    overrides = obj["overrides"]
    _require(
        isinstance(overrides, list)
        and len(overrides) <= len(allowed_joints)
        and all(isinstance(j, str) and j in allowed_joints for j in overrides)
        and len(set(overrides)) == len(overrides),
        "invalid joint overrides",
    )
    _vector(obj["gaze"], "gaze target")
    face = obj["face"]
    _fields(face, "brows lids mouth jaw", "face")
    for key, value in face.items():
        _range(value, -1 if key in ("brows", "mouth") else 0, 1, key)


def _camera(obj, seen, enhanced):
    _fields(obj, "id name position rotation fov background", "camera")
    _transform(obj, seen)
    _range(obj["fov"], 5, 120, "vertical field of view")
    crop = obj["background"]
    _fields(crop, "zoom x y", "background")
    _range(crop["zoom"], 1, 16, "zoom")
    for key in ("x", "y"):
        _range(crop[key], 0, 1, key)


def parse_scene(text, camera_layout):
    scene = _read(text)
    enhanced = isinstance(scene, dict) and scene.get("version") == 2
    extra = " floor autoPlant" if enhanced else ""
    _fields(scene, "version rig figures cameras backdrop" + extra, "scene")
    if enhanced:
        _range(scene["floor"], -100, 100, "floor")
        _require(type(scene["autoPlant"]) is bool, "invalid automatic planting")
    revision = 2 if enhanced else 1
    for key in ("version", "rig"):
        _range(scene[key], revision, revision, key)
    _require(scene["backdrop"] in ("light", "gray", "dark"), "invalid backdrop")
    seen = set()
    for key, limit, validate in (("figures", 6, _figure), ("cameras", 8, _camera)):
        items = scene[key]
        _require(
            isinstance(items, list) and 1 <= len(items) <= limit,
            f"expected 1 to {limit} {key}",
        )
        for item in items:
            validate(item, seen, enhanced)
    if enhanced:
        ids = {f["id"] for f in scene["figures"]}
        for f in scene["figures"]:
            _constraints(f, ids)
    _require(
        camera_layout == ",".join(c["id"] for c in scene["cameras"]),
        "camera_layout must match ordered camera IDs",
    )
    return scene


def load_scene(text, camera_layout):
    scene = parse_scene(text, camera_layout)
    if scene["version"] == 1:
        scene.update(version=2, rig=2, floor=0, autoPlant=True)
        for figure in scene["figures"]:
            figure.update(poles={}, plants={}, contacts={})
    return scene
