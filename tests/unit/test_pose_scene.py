import json
from pathlib import Path

import pytest

from lfgg_nodes.pose_scene import DEFAULT_SCENE, parse_scene

FIXTURES = Path(__file__).parents[1] / "fixtures" / "pose_studio"
STANDING = (FIXTURES / "standing.json").read_text()


def test_default_rest_pose_faces_the_perspective_camera():
    assert parse_scene(DEFAULT_SCENE, "front") == json.loads(STANDING)


def test_linked_scene_must_match_local_camera_ids_in_order():

    scene = json.loads(STANDING)
    scene["cameras"].append(dict(scene["cameras"][0], id="side", name="Side"))
    value = json.dumps(scene)
    assert parse_scene(value, "front,side") == scene
    for layout in ["side,front", "front", "front,other", None]:
        with pytest.raises(ValueError, match="camera_layout"):
            parse_scene(value, layout)


@pytest.mark.parametrize(
    "invalid",
    [
        None,
        b"{}",
        "{",
        " " * (512 * 1024) + STANDING,
        STANDING.replace('"rig": 1', '"rig": 1, "r\\u0069g": 1'),
        STANDING.replace("1.76", "NaN"),
        STANDING.replace("1.76", "1e999"),
        STANDING.replace("Figure 1", "\\ud800"),
        "[" * 2000 + "]" * 2000,
    ],
)
def test_invalid_json_is_rejected_with_a_node_error(invalid):
    with pytest.raises(ValueError, match="LFGG Pose Studio"):
        parse_scene(invalid, "front")


@pytest.mark.parametrize(
    "path,value", json.loads((FIXTURES / "invalid.json").read_text())
)
def test_rejects_invalid_scene_fields(path, value):
    scene = json.loads(STANDING)
    target = scene
    *parents, key = path.split(".")
    for field in parents:
        target = target[int(field) if field.isdigit() else field]
    target[int(key) if key.isdigit() else key] = value
    with pytest.raises(ValueError, match="LFGG Pose Studio"):
        parse_scene(json.dumps(scene), "front")


def test_full_capacity_scene_is_portable_and_bounded():
    scene = json.loads(STANDING)
    joints = ["spine", "neck", "head", "chest"]
    pins = []
    lengths = []
    for side in ("left", "right"):
        lengths.extend(
            side + joint
            for joint in ("Shoulder", "Elbow", "Wrist", "Hip", "Knee", "Ankle")
        )
        pins.extend([side + "Wrist", side + "Ankle"])
        for digit in ("Thumb", "Index", "Middle", "Ring", "Little"):
            joints.extend(f"{side}{digit}{n}" for n in range(1, 4))
            pins.append(f"{side}{digit}Tip")
    joints.extend(lengths)
    scene["figures"] = [
        dict(
            scene["figures"][0],
            id=f"actor{i}",
            name="🎨" * 64,
            joints=dict.fromkeys(joints, [0.5, 0.5, 0.5, 0.5]),
            lengths=dict.fromkeys(lengths, 1.1),
            overrides=joints,
            pins=dict.fromkeys(pins, [0.1, 0.2, 0.3]),
        )
        for i in range(6)
    ]
    scene["cameras"] = [dict(scene["cameras"][0], id=f"view{i}") for i in range(8)]
    layout = ",".join(c["id"] for c in scene["cameras"])
    text = json.dumps(scene)
    assert len(text.encode()) <= 512 * 1024
    assert parse_scene(text, layout) == scene
    for key in ("figures", "cameras"):
        too_many = scene[key] + [dict(scene[key][0], id="extra")]
        with pytest.raises(ValueError, match=key):
            parse_scene(json.dumps({**scene, key: too_many}), layout)


def test_legacy_pose_opens_as_articulated_without_solving():
    from lfgg_nodes.pose_scene import load_scene

    upgraded = load_scene(STANDING, "front")
    assert upgraded["rig"] == upgraded["version"] == 2
    assert upgraded["figures"][0]["plants"] == {}
    assert upgraded["cameras"] == json.loads(STANDING)["cameras"]
    assert load_scene(json.dumps(upgraded), "front") == upgraded


def test_articulation_validates_references_before_render():
    from lfgg_nodes.pose_scene import load_scene

    scene = load_scene(STANDING, "front")
    f = scene["figures"][0]
    f["joints"]["leftToes"] = [0, 0, 0, 1]
    contact = dict(id=f["id"], joint="head", offset=[0, 0, 0.1])
    f["contacts"]["leftHand"] = contact
    assert load_scene(json.dumps(scene), "front") == scene
    for key, invalid in (
        ("plants", {"left": {}}),
        ("poles", {"head": [0, 0, 1]}),
        ("contacts", {"leftHand": dict(contact, id="missing")}),
        ("contacts", {"leftHand": dict(contact, joint=[])}),
    ):
        bad = dict(scene, figures=[dict(f, **{key: invalid})])
        with pytest.raises(ValueError, match="LFGG"):
            parse_scene(json.dumps(bad), "front")


def test_revision_two_joint_allowlist_matches_packaged_rig():
    from lfgg_nodes.pose_rig import _profiles
    from lfgg_nodes.pose_scene import ARTICULATED, SIDES

    model = _profiles()
    keys = set()
    for joint in model["pivots"]:
        if joint[0].islower():
            keys.add(joint)
        elif joint not in ("ToeTip", "Heel"):
            keys.update(side + joint for side in SIDES)
    for digit in (part for part in model if part[0].isupper()):
        for index, *_ in model[digit][:-1]:
            keys.update(side + digit + str(index + 1) for side in SIDES)
    assert keys == ARTICULATED
