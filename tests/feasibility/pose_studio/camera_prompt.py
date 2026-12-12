"""Run against an isolated ComfyUI host with the disposable camera node."""

import asyncio
import json
import sys
import time
import uuid
from io import BytesIO

import aiohttp
from PIL import Image


async def check(port):
    client = uuid.uuid4().hex
    timeout = aiohttp.ClientTimeout(total=30)
    async with aiohttp.ClientSession(
        f"http://127.0.0.1:{int(port)}", timeout=timeout
    ) as http:
        info = await (await http.get("/object_info/LFGG_CameraTrial")).json()
        schema = info["LFGG_CameraTrial"]
        assert schema["output"] == ["INT"] * 2 + ["IMAGE"] * 8
        assert schema["output_name"] == ["width", "height"] + [
            f"camera_{n}" for n in range(1, 9)
        ]
        async with http.ws_connect(f"/ws?clientId={client}") as ws:
            for order, slots in [("ABC", [2, 4, 4]), ("AC", [2, 3, 3])]:
                prompt = {
                    "1": {
                        "class_type": "LFGG_CameraTrial",
                        "inputs": {"views": order, "camera_layout": order},
                    }
                }
                for n, slot in enumerate(slots, 2):
                    prompt[str(n)] = {
                        "class_type": "PreviewImage",
                        "inputs": {"images": ["1", slot]},
                    }
                outputs, errors = await execute(http, ws, prompt, client)
                assert not errors, errors
                for node, expected in zip("234", ["red", "blue", "blue"], strict=True):
                    file = outputs[node]["images"][0]
                    params = {k: file[k] for k in ("filename", "subfolder", "type")}
                    response = await http.get("/view", params=params)
                    image = Image.open(BytesIO(await response.read()))
                    assert image.size == (64, 48)
                    assert (
                        image.getpixel((32, 24))
                        == {"red": (255, 0, 0), "blue": (0, 0, 255)}[expected]
                    )
                print(order, slots, "valid previews")
            prompt["5"] = {"class_type": "PreviewImage", "inputs": {"images": ["1", 9]}}
            outputs, errors = await execute(http, ws, prompt, client)
            assert "5" not in outputs
            assert len(errors) == 1 and "Create camera 8" in errors[0], errors
            print(errors[0])

            # Only the upstream source changes. The wired layout stays AC.
            for views, expected in [("AC", (255, 0, 0)), ("CA", (0, 0, 255))]:
                linked = {
                    "1": {
                        "class_type": "LFGG_CameraTrial",
                        "inputs": {"views": ["3", 0], "camera_layout": "AC"},
                    },
                    "2": {"class_type": "PreviewImage", "inputs": {"images": ["1", 2]}},
                    "3": {"class_type": "PrimitiveString", "inputs": {"value": views}},
                }
                outputs, errors = await execute(http, ws, linked, client)
                if views == "CA":
                    assert "2" not in outputs
                    assert len(errors) == 1 and "camera_layout" in errors[0], errors
                    print("rejected upstream camera reorder")
                    continue
                assert not errors, errors
                file = outputs["2"]["images"][0]
                params = {k: file[k] for k in ("filename", "subfolder", "type")}
                response = await http.get("/view", params=params)
                pixel = Image.open(BytesIO(await response.read())).getpixel((32, 24))
                assert pixel == expected
                print("linked", views, "same slot 2", pixel)

            for views in ("H", "HABCDEFG"):
                prompt = {
                    "1": {
                        "class_type": "LFGG_CameraTrial",
                        "inputs": {"views": views, "camera_layout": views},
                    },
                    **{
                        str(i + 2): {
                            "class_type": "PreviewImage",
                            "inputs": {"images": ["1", i + 2]},
                        }
                        for i in range(len(views))
                    },
                }
                start = time.perf_counter()
                outputs, errors = await execute(http, ws, prompt, client)
                print(len(views), "queued seconds", time.perf_counter() - start)
                assert not errors and len(outputs) == len(views)
                for entry in outputs.values():
                    file = entry["images"][0]
                    params = {k: file[k] for k in ("filename", "subfolder", "type")}
                    response = await http.get("/view", params=params)
                    assert Image.open(BytesIO(await response.read())).size == (
                        1024,
                        1024,
                    )


async def execute(http, ws, prompt, client):
    body = {"prompt": prompt, "client_id": client}
    response = await http.post("/prompt", json=body)
    response.raise_for_status()
    key = (await response.json())["prompt_id"]
    errors = []
    while True:
        message = await ws.receive(timeout=30)
        if message.type != aiohttp.WSMsgType.TEXT:
            continue
        event = json.loads(message.data)
        data = event["data"]
        if data.get("prompt_id") != key:
            continue
        if event["type"] == "execution_error":
            errors.append(data["exception_message"])
        if event["type"] == "executing" and data["node"] is None:
            break
    history = await (await http.get(f"/history/{key}")).json()
    return history[key]["outputs"], errors


if __name__ == "__main__":
    asyncio.run(asyncio.wait_for(check(sys.argv[1]), 60))
