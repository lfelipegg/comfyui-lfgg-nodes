import json

import torch

from lfgg_nodes.pose_render import render_scene
from lfgg_nodes.pose_scene import DEFAULT_SCENE


def test_headless_standing_figure_has_separate_legs_and_shaded_body():
    (image,) = render_scene(json.loads(DEFAULT_SCENE), 256, 256)
    assert image.shape == (1, 256, 256, 3)
    assert image.dtype == torch.float32 and image.is_contiguous()
    assert 0 <= image.min() < image.max() <= 1
    background = image[0, 0, 0]
    assert torch.equal(image[0, 200, 128], background)
    for x in (112, 144):
        assert not torch.equal(image[0, 200, x], background)
    assert image[0, 78:98, 115:141].std() > 0.025


def test_elbow_flexion_lifts_only_the_left_forearm_and_hand():
    scene = json.loads(DEFAULT_SCENE)
    (straight,) = render_scene(scene, 256, 256)
    scene["figures"][0]["joints"]["leftElbow"] = [0, 0, 2**-0.5, 2**-0.5]
    (bent,) = render_scene(scene, 256, 256)
    assert torch.equal(straight[:, :, :128], bent[:, :, :128])
    assert not torch.equal(straight[0, 140, 162], bent[0, 140, 162])
    assert not torch.equal(straight[0, 100, 188], bent[0, 100, 188])


def test_individual_index_curl_changes_the_open_hand_silhouette():
    scene = json.loads(DEFAULT_SCENE)
    scene["cameras"][0].update(position=[0.275, 0.71, 0.5], fov=30)
    (hand,) = render_scene(scene, 256, 256)
    mask = hand[0, 168, :, 0] != hand[0, 0, -1, 0]
    assert torch.sum(mask[1:] & ~mask[:-1]) == 4
    scene["figures"][0]["joints"]["leftIndex1"] = [2**-0.5, 0, 0, 2**-0.5]
    (curled,) = render_scene(scene, 256, 256)
    assert not torch.equal(hand, curled)


def test_expression_and_gaze_are_visible_without_head_motion():
    scene = json.loads(DEFAULT_SCENE)
    scene["cameras"][0].update(position=[0, 1.64, 0.55], fov=34)
    (head,) = render_scene(scene, 256, 256)
    person = scene["figures"][0]
    person["gaze"] = [3, 1.65, 0.2]
    (looking,) = render_scene(scene, 256, 256)
    assert (head != looking).sum() > 100
    assert torch.equal(head[:, 170:], looking[:, 170:])
    for key in ("lids", "brows", "mouth", "jaw"):
        person["face"][key] = 1
        (changed,) = render_scene(scene, 256, 256)
        assert (changed != looking).sum() > 100
        person["face"][key] = 0


def test_an_empty_camera_is_reported_and_near_plane_crops_stay_finite():
    import pytest

    scene = json.loads(DEFAULT_SCENE)
    scene["cameras"][0]["position"] = [0, 0.88, -3]
    with pytest.raises(ValueError, match="Front"):
        render_scene(scene, 128, 128)
    scene["cameras"][0]["position"] = [0.17, 1.4, 0.10]
    (image,) = render_scene(scene, 128, 128)
    assert torch.isfinite(image).all() and image.std() > 0


def test_asymmetric_background_crops_preserve_source_and_output_dtype():
    scene = json.loads(DEFAULT_SCENE)
    front = scene["cameras"][0]
    front["background"]["x"] = 0
    scene["cameras"].append(
        dict(front, id="other", background={"x": 1, "y": 0.5, "zoom": 1})
    )
    source = torch.zeros((1, 128, 256, 3), dtype=torch.float16)
    source[:, :, :128, 0] = 1
    source[:, :, 128:, 2] = 1
    saved = source.clone()
    left, right = render_scene(scene, 128, 128, source)
    assert left.dtype == right.dtype == source.dtype
    assert left.device == right.device == source.device
    assert torch.equal(saved, source)
    assert torch.equal(left[0, 0, 0], source[0, 0, 0])
    assert torch.equal(right[0, 0, 0], source[0, 0, -1])
    assert torch.equal(left[0, 48, 64], right[0, 48, 64])
    assert ((left[..., 2] - right[..., 2]).abs() == 0.5).any()


def test_invalid_backgrounds_and_over_budget_fail_before_render():
    import pytest

    scene = json.loads(DEFAULT_SCENE)
    for source in (
        torch.zeros(2, 8, 8, 3),
        torch.zeros(1, 8, 8, 4),
        torch.zeros(1, 0, 0, 3),
        torch.ones(1, 1, 1, 3) * float("nan"),
        torch.ones(1, 1, 1, 3) * 1.1,
        torch.zeros(1, 1, 1, 3, dtype=torch.uint8),
        torch.zeros(1, 1, 1, 3).expand(1, 5000, 5000, 3),
        "image",
    ):
        with pytest.raises(ValueError, match="background"):
            render_scene(scene, 64, 64, source)
    with pytest.raises(ValueError, match="long side"):
        render_scene(scene, 4097, 4096)


def test_cancellation_between_tiles_aborts_the_render():
    import pytest

    checks = []

    def interrupt():
        checks.append(1)
        if len(checks) == 2:
            raise InterruptedError()

    with pytest.raises(InterruptedError):
        render_scene(json.loads(DEFAULT_SCENE), 512, 256, interrupt=interrupt)


def test_proportions_affect_only_the_corresponding_side():
    scene = json.loads(DEFAULT_SCENE)
    (base,) = render_scene(scene, 160, 160)
    for joint in ("Shoulder", "Elbow", "Wrist", "Hip", "Knee", "Ankle"):
        scene["figures"][0]["lengths"] = {"left" + joint: 1.25}
        (changed,) = render_scene(scene, 160, 160)
        assert torch.equal(base[:, :, :80], changed[:, :, :80])
        assert (changed != base).sum() > 10, joint


def test_close_wrist_has_continuous_shading_where_the_palm_joins_the_arm():
    scene = json.loads(DEFAULT_SCENE)
    scene["cameras"][0].update(position=[0.271, 0.805, 0.45], fov=20)
    (image,) = render_scene(scene, 256, 256)
    patch = image[0, 87:166, 117:141, 0]
    assert patch.min() > 0.4
    assert (patch[1:] - patch[:-1]).abs().max() < 0.04


def test_exact_output_budget_reaches_cancellation_before_sampling_tiles():
    import pytest

    def stop():
        raise InterruptedError()

    with pytest.raises(InterruptedError):
        render_scene(json.loads(DEFAULT_SCENE), 4096, 4096, interrupt=stop)


def test_new_bones_deform_the_clay_surface():
    import numpy as np

    from lfgg_nodes.pose_rig import mesh

    scene = json.loads(DEFAULT_SCENE)
    base = mesh(scene)[0]
    for key in (
        "pelvis",
        "upperChest",
        "leftClavicle",
        "leftHand",
        "leftFoot",
        "leftToes",
    ):
        scene["figures"][0]["joints"] = {key: [0.5, 0, 0, 3**0.5 / 2]}
        moved = np.linalg.norm(mesh(scene)[0] - base, axis=1)
        assert np.sum(moved > 0.001) >= 12, key
        if key.startswith("left"):
            assert moved[base[:, 0] < 0].max() < 1e-6


def test_sole_has_no_hole_when_seen_from_below():
    scene = json.loads(DEFAULT_SCENE)
    scene["cameras"][0].update(
        position=[0.127, -0.5, 0.05], rotation=[2**-0.5, 0, 0, 2**-0.5], fov=31
    )
    (image,) = render_scene(scene, 160, 160)
    assert image[0, 68:92, 72:88, 0].min() > 0.62


def test_toe_curl_never_deforms_the_thigh_or_knee():
    import numpy as np

    from lfgg_nodes.pose_rig import mesh

    scene = json.loads(DEFAULT_SCENE)
    base = mesh(scene)[0]
    scene["figures"][0]["joints"]["leftToes"] = [-0.5, 0, 0, 3**0.5 / 2]
    moved = mesh(scene)[0]
    above = base[:, 1] > 0.09
    np.testing.assert_allclose(moved[above], base[above])


def test_deep_flexion_broadens_joint_caps_without_inflating_the_whole_limb():
    import numpy as np

    from lfgg_nodes.pose_rig import mesh

    scene = json.loads(DEFAULT_SCENE)
    rest = mesh(scene)[0]
    for joint, y, x in (
        ("Elbow", 1.072, 0.250),
        ("Shoulder", 1.36, 0.2),
        ("Knee", 0.49, 0.108),
        ("Hip", 0.89, 0.078),
    ):
        ring = (np.abs(rest[:, 1] - y) < 1e-6) & (np.abs(rest[:, 0] - x) < 0.08)
        assert ring.sum() == 16
        scene["figures"][0]["joints"] = {"left" + joint: [3**0.5 / 2, 0, 0, 0.5]}
        bent = mesh(scene)[0]
        ratio = np.ptp(bent[ring, 0]) / np.ptp(rest[ring, 0])
        assert 1.04 < ratio < 1.16, joint
        np.testing.assert_allclose(bent[rest[:, 0] < 0], rest[rest[:, 0] < 0])
