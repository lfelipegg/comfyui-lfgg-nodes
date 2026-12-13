import json
import os
import re
import socket
import subprocess
import sys
import time
from ipaddress import ip_address
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener, urlopen

from PIL import Image

from tests.package.archive import inspect_archive

COMFYUI_REPOSITORY = "https://github.com/Comfy-Org/ComfyUI.git"
INSTALLED_COMFYUI_REF = "v0.28.0"
COMMAND_TIMEOUT = 1800
HTTP_TIMEOUT = 15
STARTUP_TIMEOUT = 180
WORKFLOW_TIMEOUT = 180
MAX_REGISTRY_RESPONSE_BYTES = 64 * 1024
MAX_ARCHIVE_BYTES = 10 * 1024 * 1024
SENSITIVE_ENVIRONMENT_VARIABLES = (
    "REGISTRY_ACCESS_TOKEN",
    "COMFY_API_KEY",
    "COMFY_CLOUD_API_KEY",
    "GITHUB_TOKEN",
)


def validate_comfy_ref(ref):
    if not isinstance(ref, str) or re.fullmatch(r"v\d+\.\d+\.\d+", ref) is None:
        raise ValueError("ComfyUI ref must be an exact stable tag such as v0.28.0")
    return ref


def reserve_loopback_port():
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        return listener.getsockname()[1]


def assert_object_info_matches_manifest(object_info, manifest):
    actual_ids = sorted(
        node_id for node_id in object_info if node_id.startswith("LFGG_")
    )
    expected_ids = sorted(manifest["nodes"])
    assert actual_ids == expected_ids, "registered LFGG IDs do not match manifest"

    fields = (
        "display_name",
        "description",
        "category",
        "input",
        "output",
        "output_name",
        "output_tooltips",
    )
    absent = object()
    for node_id, expected in manifest["nodes"].items():
        actual = object_info[node_id]
        for section, inputs in expected["input"].items():
            assert actual["input_order"][section] == list(inputs), (
                f"{node_id} {section} input order does not match manifest"
            )
        for field in fields:
            assert actual.get(field, absent) == expected.get(field, absent), (
                f"{node_id} {field} does not match manifest"
            )


def redact(text, *, secrets=(), metadata=(), paths=()):
    protected = [str(value) for value in (*secrets, *metadata) if value]
    for path in paths:
        value = str(path)
        protected.extend((value, value.replace("\\", "/"), value.replace("/", "\\")))
    replacements = sorted(
        {
            replacement
            for value in protected
            for replacement in (value, json.dumps(value)[1:-1])
        },
        key=len,
        reverse=True,
    )
    for value in replacements:
        text = text.replace(value, "<redacted>")
    assert not any(value in text for value in replacements), (
        "protected disclosure remained after redaction"
    )
    return text


def history_succeeded(history):
    status = history.get("status", {})
    return status.get("completed") is True and status.get("status_str") == "success"


def _confined_files(output, pattern, label):
    output = Path(output).resolve()
    files = []
    for entry in output.rglob(pattern):
        path = entry.resolve()
        assert path.is_relative_to(output), f"discovered {label} escaped output root"
        files.append(path)
    return sorted(files)


def _descriptor_files(histories, descriptor_key, output, label):
    output = Path(output).resolve()
    files = []
    for history in histories:
        for node_output in history.get("outputs", {}).values():
            for descriptor in node_output.get(descriptor_key, ()):
                if descriptor_key == "images":
                    if "metadata" in descriptor:
                        # ComfyUI v0.48 enriches preview and output descriptors.
                        media = descriptor["metadata"]
                        assert (
                            isinstance(media, dict)
                            and media.get("kind") in ("image", "video")
                            and all(
                                key
                                in ("width", "height", "duration", "fps", "frame_count")
                                and type(value) in (int, float)
                                for key, value in media.items()
                                if key != "kind"
                            )
                        ), "unexpected media metadata"
                    assert set(descriptor) - {"metadata"} == {
                        "filename",
                        "subfolder",
                        "type",
                    }, "image descriptor does not contain only standard fields"
                filename = descriptor.get("filename")
                subfolder = descriptor.get("subfolder", "")
                assert isinstance(filename, str) and isinstance(subfolder, str), (
                    f"{label} descriptor path is invalid"
                )
                descriptor_type = descriptor.get("type")
                if descriptor_type == "input":
                    # v0.48 LoadVideo reports its selected input in history.
                    assert (
                        descriptor_key == "images"
                        and filename == "video_cutter.mp4"
                        and subfolder == ""
                    ), "unexpected input descriptor"
                    continue
                assert descriptor_type in {"output", "temp"}, (
                    f"{label} descriptor type is invalid"
                )
                if descriptor_type == "temp":
                    assert (
                        subfolder == ""
                        and Path(filename).name == filename
                        and "\\" not in filename
                    ), f"{label} temp descriptor path is invalid"
                    continue
                path = (output / subfolder / filename).resolve()
                assert path.is_relative_to(output), (
                    f"{label} descriptor escaped the output root"
                )
                files.append(path)
    return sorted(files)


def _create_video_fixture(python, input_directory):
    input_directory = Path(input_directory).resolve(strict=True)
    target = (input_directory / "video_cutter.mp4").resolve()
    if not target.is_relative_to(input_directory) or target.exists():
        raise ValueError("video fixture target must be a new confined input file")
    script = """
import sys
from fractions import Fraction

import av
import numpy as np

output = av.open(sys.argv[1], mode="w")
video = output.add_stream("h264", rate=Fraction(6, 1))
video.width = 16
video.height = 16
video.pix_fmt = "yuv420p"
audio = output.add_stream("aac", rate=48_000, layout="mono")
for index in range(12):
    pixels = np.full((16, 16, 3), index * 16, dtype=np.uint8)
    frame = av.VideoFrame.from_ndarray(pixels, format="rgb24")
    for packet in video.encode(frame):
        output.mux(packet)
for packet in video.encode():
    output.mux(packet)
for start in range(0, 96_000, 1024):
    count = min(1024, 96_000 - start)
    frame = av.AudioFrame.from_ndarray(
        np.zeros((1, count), dtype=np.float32),
        format="fltp",
        layout="mono",
    )
    frame.sample_rate = 48_000
    frame.pts = start
    for packet in audio.encode(frame):
        output.mux(packet)
for packet in audio.encode():
    output.mux(packet)
output.close()
"""
    _run([str(python), "-c", script, str(target)])
    if not target.is_file() or target.stat().st_size < 1:
        raise AssertionError("video fixture was not created")
    return target


def _public_https_url(url):
    if not isinstance(url, str):
        raise ValueError("Registry download URL must be public HTTPS")
    parsed = urlsplit(url)
    if (
        parsed.scheme != "https"
        or not parsed.hostname
        or parsed.username
        or parsed.password
    ):
        raise ValueError("Registry download URL must be public HTTPS")
    host = parsed.hostname
    if host == "localhost" or host.endswith(".localhost"):
        raise ValueError("Registry download URL must be public HTTPS")
    addresses = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    resolved = [ip_address(address[4][0]) for address in addresses]
    if not resolved or any(
        not address.is_global
        or address.is_multicast
        or (address.version == 6 and address.is_site_local)
        for address in resolved
    ):
        raise ValueError("Registry download URL must be public HTTPS")
    return url


class _PublicHTTPSRedirectHandler(HTTPRedirectHandler):
    def redirect_request(self, request, file, code, message, headers, new_url):
        _public_https_url(new_url)
        return super().redirect_request(
            request,
            file,
            code,
            message,
            headers,
            new_url,
        )


_REGISTRY_OPENER = build_opener(_PublicHTTPSRedirectHandler())


def _read_limited(response, limit):
    content_length = response.headers.get("Content-Length")
    if content_length is not None:
        try:
            content_length = int(content_length)
        except ValueError as error:
            raise ValueError("Registry returned an invalid Content-Length") from error
        if content_length < 0:
            raise ValueError("Registry returned an invalid Content-Length")
        if content_length > limit:
            raise ValueError("Registry response is too large")
    body = response.read(limit + 1)
    if len(body) > limit:
        raise ValueError("Registry response is too large")
    return body


def download_registry_archive(
    node_id,
    version,
    destination,
    *,
    timeout_seconds=180,
):
    if (
        not isinstance(node_id, str)
        or re.fullmatch(r"[a-z0-9][a-z0-9-]*", node_id) is None
    ):
        raise ValueError("Registry node ID is invalid")
    if not isinstance(version, str) or re.fullmatch(r"\d+\.\d+\.\d+", version) is None:
        raise ValueError("Registry version must be exact SemVer")

    api_url = f"https://api.comfy.org/nodes/{node_id}/install?version={version}"
    deadline = time.monotonic() + timeout_seconds
    while True:
        try:
            _public_https_url(api_url)
            with _REGISTRY_OPENER.open(api_url, timeout=HTTP_TIMEOUT) as response:
                _public_https_url(response.geturl())
                record = json.loads(
                    _read_limited(response, MAX_REGISTRY_RESPONSE_BYTES)
                )
            if not isinstance(record, dict) or record.get("version") != version:
                raise LookupError(f"Registry version {version} is not active")
            download_url = _public_https_url(record.get("downloadUrl"))
            break
        except (
            OSError,
            LookupError,
            json.JSONDecodeError,
        ) as error:
            if time.monotonic() >= deadline:
                raise TimeoutError(
                    f"Registry version {node_id} {version} did not become active"
                ) from error
            time.sleep(1)

    destination = Path(destination)
    created = False
    try:
        with _REGISTRY_OPENER.open(download_url, timeout=HTTP_TIMEOUT) as response:
            _public_https_url(response.geturl())
            archive = _read_limited(response, MAX_ARCHIVE_BYTES)
        with destination.open("xb") as file:
            created = True
            file.write(archive)
    except Exception:
        if created:
            destination.unlink(missing_ok=True)
        raise
    return destination


def _run(command, *, cwd=None):
    return subprocess.run(
        command,
        cwd=cwd,
        check=True,
        capture_output=True,
        text=True,
        timeout=COMMAND_TIMEOUT,
    )


def _environment_python(environment):
    executable = "Scripts/python.exe" if sys.platform == "win32" else "bin/python"
    return environment / executable


def _request_json(base_url, path, *, payload=None):
    body = None if payload is None else json.dumps(payload).encode()
    request = Request(
        f"{base_url}{path}",
        data=body,
        headers={"Content-Type": "application/json"},
        method="GET" if body is None else "POST",
    )
    with urlopen(request, timeout=HTTP_TIMEOUT) as response:
        return json.load(response)


def _wait_for_server(base_url):
    deadline = time.monotonic() + STARTUP_TIMEOUT
    last_error = None
    while time.monotonic() < deadline:
        try:
            return _request_json(base_url, "/object_info")
        except (HTTPError, URLError, TimeoutError, ConnectionError) as error:
            last_error = error
            time.sleep(0.25)
    raise TimeoutError(f"ComfyUI did not start: {last_error}")


def _wait_for_history(base_url, prompt_id):
    deadline = time.monotonic() + WORKFLOW_TIMEOUT
    while time.monotonic() < deadline:
        history = _request_json(base_url, f"/history/{prompt_id}")
        if prompt_id in history:
            return history[prompt_id]
        time.sleep(0.25)
    raise TimeoutError(f"workflow did not finish: {prompt_id}")


def _install_comfyui(python, checkout, device):
    pip = [str(python), "-m", "pip"]
    _run([*pip, "install", "--upgrade", "pip", "setuptools", "wheel"])
    if device == "cpu":
        _run(
            [
                *pip,
                "install",
                "torch",
                "torchvision",
                "torchaudio",
                "--index-url",
                "https://download.pytorch.org/whl/cpu",
            ]
        )
    _run([*pip, "install", "-r", str(checkout / "requirements.txt")])


def _failure_log(log_path, paths, *, metadata=()):
    if not log_path.exists():
        return ""
    text = log_path.read_text(errors="replace")[-16_000:]
    secrets = [os.environ.get(name) for name in SENSITIVE_ENVIRONMENT_VARIABLES]
    return redact(text, secrets=secrets, metadata=metadata, paths=paths)


def run_packed_comfyui(
    *,
    comfy_ref,
    archive,
    device,
    workspace,
    manifest,
    workflows,
):
    validate_comfy_ref(comfy_ref)
    if device not in {"cpu", "cuda"}:
        raise ValueError("device must be cpu or cuda")

    workspace = Path(workspace).resolve()
    checkout = workspace / "ComfyUI"
    environment = workspace / "environment"
    custom_node = checkout / "custom_nodes" / "lfgg-nodes"
    workspace.mkdir(parents=True, exist_ok=True)

    _run(
        [
            "git",
            "clone",
            "--depth",
            "1",
            "--branch",
            comfy_ref,
            COMFYUI_REPOSITORY,
            str(checkout),
        ]
    )
    _run([sys.executable, "-m", "venv", str(environment)])
    python = _environment_python(environment)
    _install_comfyui(python, checkout, device)
    inspect_archive(archive, extract_to=custom_node)
    _run(
        [
            str(python),
            "-m",
            "pip",
            "install",
            "--no-deps",
            "--no-build-isolation",
            str(custom_node),
        ]
    )
    return _exercise_comfyui(
        checkout=checkout,
        python=python,
        device=device,
        workspace=workspace,
        manifest=manifest,
        workflows=workflows,
    )


def _validate_installed_comfyui(installed_comfyui):
    try:
        checkout = Path(installed_comfyui).resolve(strict=True)
        root = Path(
            _run(
                [
                    "git",
                    "-C",
                    str(checkout),
                    "rev-parse",
                    "--show-toplevel",
                ]
            ).stdout.strip()
        ).resolve(strict=True)
        tag = _run(
            [
                "git",
                "-C",
                str(checkout),
                "describe",
                "--tags",
                "--exact-match",
                "HEAD",
            ]
        ).stdout.strip()
    except (OSError, subprocess.CalledProcessError) as error:
        raise ValueError(
            "installed ComfyUI must be an exact v0.28.0 checkout"
        ) from error
    if not checkout.is_dir() or root != checkout or tag != INSTALLED_COMFYUI_REF:
        raise ValueError("installed ComfyUI must be an exact v0.28.0 checkout")

    try:
        custom_nodes = (checkout / "custom_nodes").resolve(strict=True)
        custom_node = (custom_nodes / "lfgg-nodes").resolve(strict=True)
    except OSError as error:
        raise ValueError("installed node beneath custom_nodes is required") from error
    if (
        not custom_nodes.is_relative_to(checkout)
        or not custom_node.is_dir()
        or not custom_node.is_relative_to(custom_nodes)
    ):
        raise ValueError("installed node beneath custom_nodes is required")

    workspace = checkout.parent
    for environment in (
        checkout / ".venv",
        checkout / "venv",
        workspace / ".venv",
        workspace / "environment",
    ):
        try:
            environment = environment.resolve(strict=True)
        except OSError:
            continue
        if not environment.is_dir() or not environment.is_relative_to(workspace):
            continue
        python = _environment_python(environment)
        if python.is_file():
            return checkout, python
    raise ValueError("installed ComfyUI needs a contained environment Python")


def run_installed_comfyui(
    *,
    installed_comfyui,
    device,
    workspace,
    manifest,
    workflows,
):
    checkout, python = _validate_installed_comfyui(installed_comfyui)
    return _exercise_comfyui(
        checkout=checkout,
        python=python,
        device=device,
        workspace=workspace,
        manifest=manifest,
        workflows=workflows,
    )


def _exercise_crop_cache(base_url, directory):
    # Create after schema discovery so the packaged picker fixture stays exact.
    target = directory / "cache-check.png"
    inputs = dict(image=target.name, ratio_width=1, ratio_height=1,
                  crop_x=0, crop_y=0, crop_width=4, crop_height=4)
    prompt = {
        "81": {"class_type": "LFGG_LoadAndCropImage", "inputs": inputs},
        "82": {"class_type": "PreviewImage", "inputs": {"images": ["81", 0]}},
        "83": {
            "class_type": "LFGG_ImageDimensionsByLongSide",
            "inputs": {"image": ["81", 0], "long_side": 32, "divisible_by": 1},
        },
        "84": {"class_type": "LFGG_ValueInspector", "inputs": {"value": ["83", 0]}},
    }
    hits = []
    for step in range(4):
        if step in (0, 3):
            # Only replace the disposable fixture we created ourselves.
            if step:
                target.unlink()
            with target.open("xb") as stream:
                Image.new("RGB", (6, 4), (step, 0, 0)).save(stream, format="PNG")
        inputs["crop_x"] = int(step >= 2)
        response = _request_json(base_url, "/prompt", payload={"prompt": prompt})
        history = _wait_for_history(base_url, response["prompt_id"])
        assert history_succeeded(history)
        cached = {
            node
            for event, data in history["status"]["messages"]
            if event == "execution_cached"
            for node in data["nodes"]
        }
        # Cached parents may have no new UI event in history.
        if "83" not in cached or "83" in history["outputs"]:
            assert history["outputs"]["83"]["lfgg_size"] == [[4, 4]]
        assert ("81" in cached) == ("82" in cached) == ("83" in cached)
        hits.append("81" in cached)
    return hits


def _exercise_comfyui(
    *,
    checkout,
    python,
    device,
    workspace,
    manifest,
    workflows,
):
    if device not in {"cpu", "cuda"}:
        raise ValueError("device must be cpu or cuda")

    checkout = Path(checkout).resolve()
    python = Path(python)
    workspace = Path(workspace).resolve()
    output = workspace / "output"
    input_directory = workspace / "input"
    temp_directory = workspace / "temp"
    user_directory = workspace / "user"
    log_path = workspace / "comfyui.log"
    for directory in (output, input_directory, temp_directory, user_directory):
        directory.mkdir(parents=True, exist_ok=True)
    if crop_workflow := workflows.get("load_and_crop_image"):
        asset_name = crop_workflow["1"]["inputs"]["image"]
        if asset_name != "load_and_crop_image.png":
            raise AssertionError("load and crop workflow input asset does not match")
        custom_node = (checkout / "custom_nodes" / "lfgg-nodes").resolve(strict=True)
        asset = (custom_node / "workflows" / asset_name).resolve(strict=True)
        if not asset.is_file() or not asset.is_relative_to(custom_node):
            raise AssertionError("load and crop workflow input asset is not packaged")
        with Image.open(asset) as preview:
            preview.load()
            pixels = [
                preview.getpixel((x, y))
                for y in range(preview.height)
                for x in range(preview.width)
            ]
        expected_pixels = [
            (100, 110, 120, 0) if (x, y) == (1, 0) else (10, 20, 30, 255)
            for y in range(4)
            for x in range(6)
        ]
        if (
            preview.mode != "RGBA"
            or preview.size != (6, 4)
            or pixels != expected_pixels
        ):
            raise AssertionError("load and crop workflow input asset is invalid")
        (input_directory / asset_name).write_bytes(asset.read_bytes())
    if video_workflow := workflows.get("video_cutter"):
        asset_name = video_workflow["1"]["inputs"]["file"]
        if asset_name != "video_cutter.mp4":
            raise AssertionError("video cutter workflow input does not match")
        _create_video_fixture(python, input_directory)

    if device == "cuda":
        _run(
            [
                str(python),
                "-c",
                "import torch; assert torch.cuda.is_available(), 'CUDA unavailable'",
            ]
        )

    port = reserve_loopback_port()
    base_url = f"http://127.0.0.1:{port}"
    command = [
        str(python),
        "main.py",
        "--disable-auto-launch",
        "--disable-api-nodes",
        "--listen",
        "127.0.0.1",
        "--port",
        str(port),
        "--input-directory",
        str(input_directory),
        "--output-directory",
        str(output),
        "--temp-directory",
        str(workspace),  # ComfyUI appends "temp" to this base.
        "--user-directory",
        str(user_directory),
        "--database-url",
        "sqlite:///:memory:",
        "--log-stdout",
    ]
    if device == "cpu":
        command.append("--cpu")
    else:
        command.extend(("--cuda-device", "0"))

    server_environment = os.environ.copy()
    for name in SENSITIVE_ENVIRONMENT_VARIABLES:
        server_environment.pop(name, None)

    process = None
    credentials = [os.environ.get(name) for name in SENSITIVE_ENVIRONMENT_VARIABLES]
    serialized_workflows = [
        json.dumps(workflow, sort_keys=True) for workflow in workflows.values()
    ]
    protected_paths = [workspace, checkout, python.parent.parent]
    disclosures = {
        "secrets": credentials,
        "metadata": serialized_workflows,
        "paths": protected_paths,
    }
    try:
        with log_path.open("w") as log:
            process = subprocess.Popen(
                command,
                cwd=checkout,
                env=server_environment,
                stdout=log,
                stderr=subprocess.STDOUT,
                text=True,
            )
        object_info = _wait_for_server(base_url)
        redact(json.dumps(object_info, sort_keys=True), **disclosures)
        assert_object_info_matches_manifest(object_info, manifest)

        histories = []
        for workflow_name, workflow in workflows.items():
            submitted = _request_json(
                base_url,
                "/prompt",
                payload={
                    "prompt": workflow,
                    "extra_data": {"extra_pnginfo": {"workflow": workflow}},
                },
            )
            serialized_submission = redact(
                json.dumps(submitted, sort_keys=True),
                **disclosures,
            )
            if "error" in submitted or submitted.get("node_errors"):
                raise AssertionError(
                    f"{workflow_name} workflow rejected: {serialized_submission}"
                )
            history = _wait_for_history(base_url, submitted["prompt_id"])
            serialized_history = redact(
                json.dumps(history, sort_keys=True),
                **disclosures,
            )
            if not history_succeeded(history):
                raise AssertionError(
                    f"{workflow_name} workflow failed: {serialized_history}"
                )
            histories.append(history)
            if workflow_name == "sizing":
                assert history["outputs"]["1"]["lfgg_size"] == [[1024, 576]]
                assert history["outputs"]["5"]["lfgg_size"] == [[512, 288]]
                assert history["outputs"]["8"]["lfgg_size"] == [[384, 216]]
            if workflow_name == "pose_studio":
                _descriptor_files([history], "images", output, "pose preview")
                pixels = []
                for sink in ("2", "3"):
                    (descriptor,) = history["outputs"][sink]["images"]
                    assert descriptor["type"] == "temp"
                    path = (temp_directory / descriptor["filename"]).resolve(
                        strict=True
                    )
                    assert path.is_relative_to(temp_directory.resolve())
                    with Image.open(path) as image:
                        assert image.mode == "RGB" and image.size == (512, 512)
                        assert image.getextrema()[0][1] - image.getextrema()[0][0] > 60
                        pixels.append(image.tobytes())
                assert pixels[0] != pixels[1], "camera views must differ"
            if workflow_name == "composition_image":
                assert history["outputs"]["1"]["lfgg_size"] == [[512, 288, 2]]
                _descriptor_files([history], "images", output, "composition preview")
                previews = history["outputs"]["2"]["images"]
                assert len(previews) == 2, "composition preview batch count changed"
                preview_pixels = []
                for descriptor in previews:
                    assert descriptor["type"] == "temp"
                    preview_path = (temp_directory / descriptor["filename"]).resolve(
                        strict=True
                    )
                    assert preview_path.is_relative_to(temp_directory.resolve()), (
                        "composition preview escaped temp root"
                    )
                    with Image.open(preview_path) as image:
                        assert image.mode == "RGB"
                        assert image.size == (512, 288)
                        image.load()
                        preview_pixels.append(image.tobytes())
                assert preview_pixels[0] != preview_pixels[1], (
                    "composition batch repeated an image"
                )

        crop_cached = (
            _exercise_crop_cache(base_url, input_directory)
            if crop_workflow else []
        )
        assert "IS_CHANGED() got an unexpected keyword" not in log_path.read_text(
            errors="replace"
        )
        output_root = output.resolve()
        files = _confined_files(output_root, "*.latent", "latent")
        image_files = _confined_files(output_root, "*.png", "PNG")
        video_files = _confined_files(output_root, "*.mp4", "MP4")
        described_files = _descriptor_files(
            histories,
            "latents",
            output_root,
            "SaveLatent",
        )
        described_images = _descriptor_files(
            histories,
            "images",
            output_root,
            "image",
        )
        described_video_files = [
            path for path in described_images if path.suffix.lower() == ".mp4"
        ]
        described_images = [
            path for path in described_images if path.suffix.lower() == ".png"
        ]
        assert described_files == files, (
            "SaveLatent descriptors do not match confined output files"
        )
        assert described_images == image_files, (
            "image descriptors do not match confined output files"
        )
        assert described_video_files == video_files, (
            "video descriptors do not match confined output files"
        )
        assert all(path.stat().st_size > 0 for path in files), (
            "SaveLatent produced an empty file"
        )
        assert all(path.stat().st_size > 0 for path in image_files), (
            "dynamic saver produced an empty PNG"
        )
        assert all(path.stat().st_size > 0 for path in video_files), (
            "SaveVideo produced an empty MP4"
        )

        shape_reader = """
import json
import sys
from safetensors import safe_open

shapes = []
for filename in sys.argv[1:]:
    with safe_open(filename, framework="pt", device="cpu") as tensors:
        shapes.append(list(tensors.get_slice("latent_tensor").get_shape()))
print(json.dumps(shapes))
"""
        shapes = json.loads(
            _run(
                [str(python), "-c", shape_reader, *(str(path) for path in files)]
            ).stdout
        )
        relative_files = [path.relative_to(output_root).as_posix() for path in files]
        output_shapes = dict(zip(relative_files, shapes, strict=True))
        image_details = {}
        for path in image_files:
            with Image.open(path) as image:
                image.load()
                pixel = image.getpixel((0, 0))
                image_details[path.relative_to(output_root).as_posix()] = {
                    "mode": image.mode,
                    "size": list(image.size),
                    "pixel": list(pixel) if isinstance(pixel, tuple) else [pixel],
                    "text_keys": sorted(image.text),
                }
        relative_images = [
            path.relative_to(output_root).as_posix() for path in image_files
        ]
        video_probe = """
import json
import sys

import av

details = {}
for filename in sys.argv[1:]:
    with av.open(filename, mode="r") as container:
        video = container.streams.video[0]
        audio = container.streams.audio[0] if container.streams.audio else None
        details[filename] = {
            "duration": float(container.duration / av.time_base),
            "frame_count": int(video.frames),
            "audio_duration": (
                float(audio.duration * audio.time_base)
                if audio is not None and audio.duration is not None
                else None
            ),
        }
print(json.dumps(details))
"""
        probed_videos = (
            json.loads(
                _run(
                    [
                        str(python),
                        "-c",
                        video_probe,
                        *(str(path) for path in video_files),
                    ]
                ).stdout
            )
            if video_files
            else {}
        )
        video_details = {
            Path(path).relative_to(output_root).as_posix(): details
            for path, details in probed_videos.items()
        }
        _failure_log(log_path, protected_paths, metadata=serialized_workflows)
        return {
            "crop_cached": crop_cached,
            "registered_ids": sorted(manifest["nodes"]),
            "output_files": relative_files,
            "output_shapes": output_shapes,
            "image_files": relative_images,
            "image_details": image_details,
            "video_files": [
                path.relative_to(output_root).as_posix() for path in video_files
            ],
            "video_details": video_details,
        }
    except Exception as error:
        logs = _failure_log(
            log_path,
            protected_paths,
            metadata=serialized_workflows,
        )
        safe_error = redact(str(error), **disclosures)
        if logs:
            safe_error = f"{safe_error}\nComfyUI log:\n{logs}"
        raise AssertionError(safe_error) from None
    finally:
        if process is not None and process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=10)
