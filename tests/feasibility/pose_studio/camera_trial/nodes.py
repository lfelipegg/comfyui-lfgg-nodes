class CameraTrial:
    CATEGORY = "LFGG/image"
    FUNCTION = "render"
    RETURN_TYPES = ("INT", "INT") + ("IMAGE",) * 8
    RETURN_NAMES = ("width", "height", *(f"camera_{i}" for i in range(1, 9)))

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                name: ("STRING", {"default": "A"})
                for name in ("views", "camera_layout")
            }
        }

    def render(self, views, camera_layout):
        import torch
        from comfy_execution.graph import ExecutionBlocker

        if not isinstance(views, str) or not 1 <= len(views) <= 8:
            raise ValueError("LFGG trial needs one to eight views")
        if len(set(views)) != len(views) or not set(views) <= set("ABCDEFGH"):
            raise ValueError("LFGG trial needs distinct IDs A through H")
        if camera_layout != views:
            raise ValueError("LFGG trial: Update camera_layout to match the scene IDs.")
        images = []
        if views.startswith("H"):
            from .trial_render import cases, render

            group = cases()["group"]
            for i in range(len(views)):
                group["eye"][0] = 0.035 * i
                rgb, _ = render(group)
                images.append(torch.from_numpy(rgb).unsqueeze(0).float().div_(255))
            return (
                1024,
                1024,
                *images,
                *(
                    ExecutionBlocker(
                        f"LFGG trial: Create camera {i} or reconnect the preview."
                    )
                    for i in range(len(views) + 1, 9)
                ),
            )
        for view in views:
            image = torch.zeros((1, 48, 64, 3))
            image[..., (ord(view) - ord("A")) % 3] = 1
            images.append(image)
        return (
            64,
            48,
            *images,
            *(
                ExecutionBlocker(
                    f"LFGG trial: Create camera {i} or reconnect the preview."
                )
                for i in range(len(views) + 1, 9)
            ),
        )
