import ctypes
import io
import os
import sys
from pathlib import Path, PureWindowsPath
from types import SimpleNamespace

import pytest
import torch
from PIL import Image

import lfgg_nodes.load_and_crop_image as load_and_crop_image_module
from lfgg_nodes.load_and_crop_image import LoadAndCropImage, resolve_crop


def install_folder_paths(monkeypatch, input_root, *, resolve_name=None):
    module = SimpleNamespace(
        get_input_directory=lambda: str(input_root),
        get_annotated_filepath=lambda name: str(
            input_root / name if resolve_name is None else resolve_name(name)
        ),
    )
    monkeypatch.setitem(sys.modules, "folder_paths", module)
    monkeypatch.setitem(sys.modules, "nodes", SimpleNamespace(MAX_RESOLUTION=16_384))


def load_default_crop(image="source.png"):
    return LoadAndCropImage().load_and_crop(
        image=image,
        ratio_width=1,
        ratio_height=1,
        crop_x=0,
        crop_y=0,
        crop_width=0,
        crop_height=0,
    )


def test_loads_and_crops_rgba_image(monkeypatch, tmp_path):
    pixels = Image.new("RGBA", (4, 3), (10, 20, 30, 255))
    pixels.putpixel((0, 0), (100, 110, 120, 0))
    pixels.save(tmp_path / "source.png")
    install_folder_paths(monkeypatch, tmp_path)

    result = load_default_crop()

    image, mask = result["result"]
    assert image.shape == (1, 3, 3, 3)
    assert mask.shape == (1, 3, 3)
    assert image.dtype == torch.float32
    assert mask.dtype == torch.float32
    assert torch.allclose(image[0, 0, 0], torch.tensor([100, 110, 120]) / 255)
    assert mask[0, 0, 0].item() == pytest.approx(1.0)
    assert result["ui"]["crop"] == [
        {
            "ratio_width": 1,
            "ratio_height": 1,
            "x": 0,
            "y": 0,
            "width": 3,
            "height": 3,
        }
    ]


def test_rgb_image_has_a_zero_mask(monkeypatch, tmp_path):
    Image.new("RGB", (4, 3), (10, 20, 30)).save(tmp_path / "source.png")
    install_folder_paths(monkeypatch, tmp_path)

    image, mask = load_default_crop()["result"]

    assert image.shape == (1, 3, 3, 3)
    assert mask.shape == (1, 3, 3)
    assert torch.equal(mask, torch.zeros((1, 3, 3), dtype=torch.float32))


@pytest.mark.parametrize("mode", ["RGB", "RGBA"])
def test_small_offset_crop_owns_only_selected_pixel_storage(
    monkeypatch, tmp_path, mode
):
    pixels = Image.new(mode, (64, 48))
    pixels.putpixel((17, 11), (10, 20, 30, 64) if mode == "RGBA" else (10, 20, 30))
    pixels.save(tmp_path / "source.png")
    install_folder_paths(monkeypatch, tmp_path)

    image, mask = LoadAndCropImage().load_and_crop(
        image="source.png",
        ratio_width=1,
        ratio_height=1,
        crop_x=17,
        crop_y=11,
        crop_width=4,
        crop_height=4,
    )["result"]

    assert torch.equal(image[0, 0, 0], torch.tensor([10, 20, 30]) / 255)
    expected_alpha = 1 - 64 / 255 if mode == "RGBA" else 0
    assert mask[0, 0, 0].item() == pytest.approx(expected_alpha)
    for tensor in (image, mask):
        assert tensor.is_contiguous()
        assert (
            tensor.untyped_storage().nbytes() == tensor.numel() * tensor.element_size()
        )


def test_applies_exif_orientation_before_interpreting_crop_coordinates(
    monkeypatch, tmp_path
):
    pixels = Image.new("RGB", (4, 2), (10, 20, 30))
    exif = Image.Exif()
    exif[274] = 6
    pixels.save(tmp_path / "source.jpg", exif=exif)
    install_folder_paths(monkeypatch, tmp_path)

    image, mask = LoadAndCropImage().load_and_crop(
        image="source.jpg",
        ratio_width=1,
        ratio_height=1,
        crop_x=0,
        crop_y=2,
        crop_width=2,
        crop_height=2,
    )["result"]

    assert image.shape == (1, 2, 2, 3)
    assert mask.shape == (1, 2, 2)


def test_rejects_animated_images(monkeypatch, tmp_path):
    first = Image.new("RGB", (2, 2), (10, 20, 30))
    first.save(
        tmp_path / "source.gif",
        save_all=True,
        append_images=[Image.new("RGB", (2, 2), (40, 50, 60))],
    )
    install_folder_paths(monkeypatch, tmp_path)

    with pytest.raises(ValueError, match="single still image"):
        LoadAndCropImage().load_and_crop(
            image="source.gif",
            ratio_width=1,
            ratio_height=1,
            crop_x=0,
            crop_y=0,
            crop_width=0,
            crop_height=0,
        )


def test_rejects_images_above_the_axis_limit_before_tensor_conversion(
    monkeypatch, tmp_path
):
    Image.new("RGB", (4, 1)).save(tmp_path / "source.png")
    install_folder_paths(monkeypatch, tmp_path)
    monkeypatch.setitem(sys.modules, "nodes", SimpleNamespace(MAX_RESOLUTION=3))
    monkeypatch.setattr(
        torch,
        "from_numpy",
        lambda _pixels: pytest.fail("tensor conversion must not be reached"),
    )

    with pytest.raises(ValueError, match="maximum supported resolution"):
        load_default_crop()


def test_rejects_images_above_the_pixel_limit_before_tensor_conversion(
    monkeypatch, tmp_path
):
    Image.new("RGB", (3, 3)).save(tmp_path / "source.png")
    install_folder_paths(monkeypatch, tmp_path)
    monkeypatch.setattr("lfgg_nodes.load_and_crop_image.MAX_IMAGE_PIXELS", 8)
    monkeypatch.setattr(
        torch,
        "from_numpy",
        lambda _pixels: pytest.fail("tensor conversion must not be reached"),
    )

    with pytest.raises(ValueError, match="pixel limit"):
        load_default_crop()


def test_rejects_corrupt_images_with_an_actionable_error(monkeypatch, tmp_path):
    (tmp_path / "source.png").write_bytes(b"not an image")
    install_folder_paths(monkeypatch, tmp_path)

    with pytest.raises(ValueError, match="could not be opened"):
        load_default_crop()


def test_rejects_paths_outside_the_input_directory(monkeypatch, tmp_path):
    outside = tmp_path.parent / "outside.png"
    Image.new("RGB", (1, 1)).save(outside)
    install_folder_paths(monkeypatch, tmp_path, resolve_name=lambda _: outside)

    with pytest.raises(ValueError, match="ComfyUI input directory"):
        load_default_crop()


def test_rejects_symlink_escapes_from_the_input_directory(monkeypatch, tmp_path):
    outside = tmp_path.parent / "outside.png"
    Image.new("RGB", (1, 1)).save(outside)
    link = tmp_path / "source.png"
    try:
        link.symlink_to(outside)
    except OSError:
        pytest.skip("symlinks are unavailable on this platform")
    install_folder_paths(monkeypatch, tmp_path)

    with pytest.raises(ValueError, match="ComfyUI input directory"):
        load_default_crop()


@pytest.mark.parametrize("operation", ["load", "hash"])
def test_rejects_file_replaced_by_external_symlink_before_open(
    monkeypatch, tmp_path, operation
):
    source = tmp_path / "source.png"
    outside = tmp_path.parent / "outside.png"
    Image.new("RGB", (1, 1), (10, 20, 30)).save(source)
    Image.new("RGB", (1, 1), (40, 50, 60)).save(outside)
    install_folder_paths(monkeypatch, tmp_path)
    original_input_path = load_and_crop_image_module._input_path

    def replace_after_validation(image):
        validated = original_input_path(image)
        source.unlink()
        try:
            source.symlink_to(outside)
        except OSError:
            pytest.skip("symlinks are unavailable on this platform")
        return validated

    monkeypatch.setattr(
        load_and_crop_image_module,
        "_input_path",
        replace_after_validation,
    )

    with pytest.raises(ValueError, match="ComfyUI input directory"):
        if operation == "load":
            load_default_crop()
        else:
            LoadAndCropImage.IS_CHANGED("source.png")


def test_rejects_absolute_image_identifier_inside_input_directory(
    monkeypatch, tmp_path
):
    source = tmp_path / "source.png"
    Image.new("RGB", (1, 1)).save(source)
    install_folder_paths(monkeypatch, tmp_path)

    with pytest.raises(ValueError, match="relative"):
        load_default_crop(str(source))
    assert "relative" in LoadAndCropImage.VALIDATE_INPUTS(str(source))


def test_fails_actionably_without_secure_descriptor_opening(monkeypatch, tmp_path):
    Image.new("RGB", (1, 1)).save(tmp_path / "source.png")
    install_folder_paths(monkeypatch, tmp_path)
    monkeypatch.delattr(os, "O_NOFOLLOW")

    with pytest.raises(ValueError, match="secure selected-image access"):
        load_default_crop()


class FakeNativeCall:
    def __init__(self, function):
        self.function = function

    def __call__(self, *args):
        return self.function(*args)


def install_fake_windows_boundary(
    monkeypatch,
    *,
    create_result=73,
    attributes_ok=True,
    final_length=None,
    final_path=r"\\?\C:\Comfy\input\source.png",
    descriptor_result=41,
    fdopen_result=None,
):
    closed_handles = []
    closed_descriptors = []

    def get_final_path(_handle, buffer, _size, _flags):
        if final_length is not None:
            return final_length
        buffer.value = final_path
        return len(final_path)

    kernel32 = SimpleNamespace(
        CreateFileW=FakeNativeCall(lambda *_args: create_result),
        GetFileInformationByHandleEx=FakeNativeCall(lambda *_args: attributes_ok),
        GetFileType=FakeNativeCall(lambda _handle: 1),
        GetFinalPathNameByHandleW=FakeNativeCall(get_final_path),
        CloseHandle=FakeNativeCall(
            lambda handle: closed_handles.append(handle) or True
        ),
    )

    def open_osfhandle(_handle, _flags):
        if isinstance(descriptor_result, Exception):
            raise descriptor_result
        return descriptor_result

    def fdopen(_descriptor, _mode):
        if isinstance(fdopen_result, Exception):
            raise fdopen_result
        return fdopen_result or io.BytesIO(b"image")

    monkeypatch.setattr(
        ctypes,
        "WinDLL",
        lambda *_args, **_kwargs: kernel32,
        raising=False,
    )
    monkeypatch.setattr(ctypes, "get_last_error", lambda: 5, raising=False)
    monkeypatch.setattr(
        ctypes,
        "WinError",
        lambda code: OSError(f"native Windows error {code}"),
        raising=False,
    )
    monkeypatch.setitem(
        sys.modules,
        "msvcrt",
        SimpleNamespace(open_osfhandle=open_osfhandle),
    )
    monkeypatch.setattr(os, "O_BINARY", 0, raising=False)
    monkeypatch.setattr(os, "O_NOINHERIT", 0, raising=False)
    monkeypatch.setattr(os, "fdopen", fdopen)
    monkeypatch.setattr(os, "close", closed_descriptors.append)
    return SimpleNamespace(
        closed_handles=closed_handles,
        closed_descriptors=closed_descriptors,
        final_path=final_path,
    )


def test_native_windows_open_failure_does_not_close_an_invalid_handle(monkeypatch):
    boundary = install_fake_windows_boundary(
        monkeypatch,
        create_result=ctypes.c_void_p(-1).value,
    )

    with pytest.raises(OSError, match="native Windows error"):
        load_and_crop_image_module._open_windows_handle(
            PureWindowsPath(r"C:\Comfy\input\source.png")
        )

    assert boundary.closed_handles == []


def test_native_windows_metadata_failure_closes_the_handle(monkeypatch):
    boundary = install_fake_windows_boundary(monkeypatch, attributes_ok=False)

    with pytest.raises(OSError, match="native Windows error"):
        load_and_crop_image_module._open_windows_handle(
            PureWindowsPath(r"C:\Comfy\input\source.png")
        )

    assert boundary.closed_handles == [73]


def test_native_windows_oversized_final_path_closes_the_handle(monkeypatch):
    boundary = install_fake_windows_boundary(monkeypatch, final_length=32_768)

    with pytest.raises(OSError, match="Windows path limit"):
        load_and_crop_image_module._open_windows_handle(
            PureWindowsPath(r"C:\Comfy\input\source.png")
        )

    assert boundary.closed_handles == [73]


def test_native_windows_zero_length_final_path_closes_the_handle(monkeypatch):
    boundary = install_fake_windows_boundary(monkeypatch, final_length=0)

    with pytest.raises(OSError, match="native Windows error"):
        load_and_crop_image_module._open_windows_handle(
            PureWindowsPath(r"C:\Comfy\input\source.png")
        )

    assert boundary.closed_handles == [73]


@pytest.mark.parametrize("stage", ["descriptor", "file-object"])
def test_native_windows_descriptor_failures_release_the_owned_resource(
    monkeypatch, stage
):
    boundary = install_fake_windows_boundary(
        monkeypatch,
        descriptor_result=(
            OSError("descriptor conversion failed") if stage == "descriptor" else 41
        ),
        fdopen_result=(
            OSError("file object failed") if stage == "file-object" else None
        ),
    )

    with pytest.raises(OSError, match="failed"):
        load_and_crop_image_module._open_windows_handle(
            PureWindowsPath(r"C:\Comfy\input\source.png")
        )

    assert boundary.closed_handles == ([73] if stage == "descriptor" else [])
    assert boundary.closed_descriptors == ([41] if stage == "file-object" else [])


def test_native_windows_success_transfers_handle_ownership_to_the_file(monkeypatch):
    source = io.BytesIO(b"image")
    boundary = install_fake_windows_boundary(monkeypatch, fdopen_result=source)

    opened, final_path, attributes, file_type = (
        load_and_crop_image_module._open_windows_handle(
            PureWindowsPath(r"C:\Comfy\input\source.png")
        )
    )

    assert opened is source
    assert final_path == boundary.final_path
    assert attributes == 0
    assert file_type == 1
    assert boundary.closed_handles == []
    assert boundary.closed_descriptors == []


def test_windows_open_accepts_regular_file_beneath_input_root(monkeypatch):
    source = io.BytesIO(b"image")
    monkeypatch.setattr(
        load_and_crop_image_module,
        "_open_windows_handle",
        lambda _path: (
            source,
            r"\\?\C:\Comfy\input\source.png",
            0,
            1,
        ),
        raising=False,
    )

    opened = load_and_crop_image_module._open_windows_input_file(
        PureWindowsPath(r"C:\Comfy\input"),
        PureWindowsPath(r"C:\Comfy\input\source.png"),
    )

    assert opened.read() == b"image"


def test_native_windows_open_accepts_unc_path_beneath_input_root(monkeypatch):
    source = io.BytesIO(b"image")
    boundary = install_fake_windows_boundary(
        monkeypatch,
        final_path=r"\\?\UNC\server\share\input\source.png",
        fdopen_result=source,
    )

    opened = load_and_crop_image_module._open_windows_input_file(
        PureWindowsPath(r"\\server\share\input"),
        PureWindowsPath(r"\\server\share\input\source.png"),
    )

    assert opened.read() == b"image"
    assert boundary.closed_handles == []
    assert boundary.closed_descriptors == []


@pytest.mark.parametrize(
    ("final_path", "attributes", "file_type"),
    [
        (r"\\?\C:\Comfy\input-escape\source.png", 0, 1),
        (r"\\?\C:\Comfy\input\source.png", 0x400, 1),
        (r"\\?\C:\Comfy\input\source.png", 0x10, 1),
        (r"\\?\C:\Comfy\input\source.png", 0, 2),
    ],
)
def test_windows_open_rejects_unsafe_handle_results(
    monkeypatch, final_path, attributes, file_type
):
    source = io.BytesIO(b"image")
    monkeypatch.setattr(
        load_and_crop_image_module,
        "_open_windows_handle",
        lambda _path: (source, final_path, attributes, file_type),
        raising=False,
    )

    with pytest.raises(ValueError, match="securely inside"):
        load_and_crop_image_module._open_windows_input_file(
            PureWindowsPath(r"C:\Comfy\input"),
            PureWindowsPath(r"C:\Comfy\input\source.png"),
        )

    assert source.closed


def test_windows_open_reports_native_boundary_failures(monkeypatch):
    def fail_to_open(_path):
        raise OSError("native failure")

    monkeypatch.setattr(
        load_and_crop_image_module,
        "_open_windows_handle",
        fail_to_open,
        raising=False,
    )

    with pytest.raises(ValueError, match="securely inside"):
        load_and_crop_image_module._open_windows_input_file(
            PureWindowsPath(r"C:\Comfy\input"),
            PureWindowsPath(r"C:\Comfy\input\source.png"),
        )


def test_input_open_dispatches_to_windows_handle_path(monkeypatch):
    root = PureWindowsPath(r"C:\Comfy\input")
    path = root / "source.png"
    source = io.BytesIO(b"image")
    monkeypatch.setattr(os, "name", "nt")
    monkeypatch.setattr(
        load_and_crop_image_module,
        "_input_path",
        lambda _image: (root, path),
    )
    monkeypatch.setattr(
        load_and_crop_image_module,
        "_open_windows_input_file",
        lambda opened_root, opened_path: (
            source if (opened_root, opened_path) == (root, path) else None
        ),
    )

    assert load_and_crop_image_module._open_input_file("source.png") is source


@pytest.mark.parametrize("image", [None, b"source.png", Path("source.png")])
def test_requires_image_identifier_to_be_a_string(monkeypatch, tmp_path, image):
    Image.new("RGB", (1, 1)).save(tmp_path / "source.png")
    install_folder_paths(monkeypatch, tmp_path)

    with pytest.raises(ValueError, match="string"):
        load_default_crop(image)
    assert "string" in LoadAndCropImage.VALIDATE_INPUTS(image)


def test_change_fingerprint_tracks_file_content(monkeypatch, tmp_path):
    source = tmp_path / "source.png"
    source.write_bytes(b"first")
    install_folder_paths(monkeypatch, tmp_path)

    first = LoadAndCropImage.IS_CHANGED("source.png")
    source.write_bytes(b"second")

    assert LoadAndCropImage.IS_CHANGED("source.png") != first


def test_validates_the_selected_input_path(monkeypatch, tmp_path):
    Image.new("RGB", (1, 1)).save(tmp_path / "source.png")
    install_folder_paths(monkeypatch, tmp_path)

    assert LoadAndCropImage.VALIDATE_INPUTS("source.png") is True
    assert "selected image" in LoadAndCropImage.VALIDATE_INPUTS("../bad.png")


def test_secure_input_opener_accepts_a_video_error_label(monkeypatch, tmp_path):
    install_folder_paths(monkeypatch, tmp_path)

    with pytest.raises(ValueError, match="selected video"):
        load_and_crop_image_module._open_input_file("../bad.mp4", label="video")


def test_initializes_the_largest_centered_exact_ratio_crop():
    assert resolve_crop(
        source_width=1920,
        source_height=1080,
        ratio_width=4,
        ratio_height=5,
        crop_x=0,
        crop_y=0,
        crop_width=0,
        crop_height=0,
        max_resolution=16_384,
    ) == (528, 0, 864, 1080, 4, 5)


def test_reduces_ratio_components_before_fitting():
    assert resolve_crop(
        source_width=1920,
        source_height=1080,
        ratio_width=1920,
        ratio_height=1080,
        crop_x=160,
        crop_y=90,
        crop_width=1600,
        crop_height=900,
        max_resolution=16_384,
    ) == (160, 90, 1600, 900, 16, 9)


def test_changed_ratio_resets_instead_of_reusing_stale_geometry():
    assert resolve_crop(
        source_width=1920,
        source_height=1080,
        ratio_width=4,
        ratio_height=3,
        crop_x=160,
        crop_y=90,
        crop_width=1600,
        crop_height=900,
        max_resolution=16_384,
    ) == (240, 0, 1440, 1080, 4, 3)


def test_matching_ratio_rejects_out_of_bounds_geometry():
    with pytest.raises(ValueError, match="inside the source image"):
        resolve_crop(
            source_width=100,
            source_height=100,
            ratio_width=1,
            ratio_height=1,
            crop_x=50,
            crop_y=50,
            crop_width=60,
            crop_height=60,
            max_resolution=16_384,
        )


def test_centers_odd_remaining_pixels_by_rounding_down():
    assert resolve_crop(
        source_width=101,
        source_height=100,
        ratio_width=3,
        ratio_height=2,
        crop_x=0,
        crop_y=0,
        crop_width=0,
        crop_height=0,
        max_resolution=16_384,
    ) == (1, 17, 99, 66, 3, 2)


@pytest.mark.parametrize(
    ("arguments", "message"),
    [
        ({"source_width": 0}, "source_width"),
        ({"ratio_width": 0}, "ratio_width"),
        ({"ratio_width": True}, "ratio_width"),
        ({"crop_x": -1}, "crop_x"),
        ({"crop_y": 1.5}, "crop_y"),
        ({"source_height": 16_385}, "source_height"),
        ({"crop_width": 0, "crop_height": 1}, "crop dimensions"),
        ({"ratio_width": 101, "ratio_height": 1}, "does not fit"),
    ],
)
def test_rejects_invalid_or_impossible_geometry(arguments, message):
    values = {
        "source_width": 100,
        "source_height": 100,
        "ratio_width": 1,
        "ratio_height": 1,
        "crop_x": 0,
        "crop_y": 0,
        "crop_width": 100,
        "crop_height": 100,
        "max_resolution": 16_384,
    }
    values.update(arguments)

    with pytest.raises(ValueError, match=message):
        resolve_crop(**values)


@pytest.mark.parametrize(
    "mode, opacity", [("P", 0), ("P", 128), ("RGB", 0), ("RGBA", 0)]
)
def test_oriented_png_transparency_at_offset(monkeypatch, tmp_path, mode, opacity):
    pixels = Image.new(mode, (1, 3))
    options = {}
    if mode == "P":
        pixels.putpalette([10, 20, 30, 40, 50, 60])
        pixels.putdata([1, 0, 1])
        options["transparency"] = bytes([opacity, 255])
    elif mode == "RGB":
        pixels.putpixel((0, 1), (10, 20, 30))
        options["transparency"] = (10, 20, 30)
    else:
        pixels.putpixel((0, 1), (10, 20, 30, 0))
        pixels.putpixel((0, 0), (0, 0, 0, 255))
    orientation = Image.Exif()
    orientation[274] = 6
    pixels.save(tmp_path / "source.png", exif=orientation, **options)
    install_folder_paths(monkeypatch, tmp_path)
    image, mask = LoadAndCropImage().load_and_crop(
        "source.png", 2, 1, 1, 0, 2, 1
    )["result"]
    assert image.shape == (1, 1, 2, 3)
    assert torch.equal(image[0, 0, 0], torch.tensor([10, 20, 30]) / 255)
    assert mask.shape == (1, 1, 2)
    assert mask.flatten().tolist() == pytest.approx([1 - opacity / 255, 0])


def test_full_cache_inputs(monkeypatch, tmp_path):
    install_folder_paths(monkeypatch, tmp_path)
    Image.new("RGB", (5, 4)).save(tmp_path / "source.png")
    key = LoadAndCropImage.IS_CHANGED(
        image="source.png", ratio_width=1, ratio_height=1,
        crop_x=1, crop_y=0, crop_width=4, crop_height=4,
    )
    assert key == LoadAndCropImage.IS_CHANGED("source.png")


def test_picker_only_lists_host_image_extensions(monkeypatch, tmp_path):
    install_folder_paths(monkeypatch, tmp_path)
    (tmp_path / "nested").mkdir()
    (tmp_path / "nested/spoof.PNG").write_bytes(b"bad")
    (tmp_path / "clip.mp4").touch()
    sys.modules["folder_paths"].filter_files_content_types = (
        lambda files, kinds: [f for f in files if f.lower().endswith(".png")]
    )
    options = LoadAndCropImage.INPUT_TYPES()["required"]["image"][1]["options"]
    assert options == ["nested/spoof.PNG"]
    with pytest.raises(ValueError):
        load_default_crop("nested/spoof.PNG")
