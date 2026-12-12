"""V1 adapter for the applied Pose Studio scene."""

from .dimensions_by_aspect_ratio import DimensionsByAspectRatio
from .pose_scene import DEFAULT_SCENE, parse_scene


class PoseStudio:
    CATEGORY = "LFGG/image"
    DESCRIPTION = "Render a shaded pose reference for each saved camera."
    FUNCTION = "render"
    RETURN_TYPES = ("INT", "INT") + ("IMAGE",) * 8
    RETURN_NAMES = ("width", "height", *(f"camera_{n}" for n in range(1, 9)))

    @classmethod
    def INPUT_TYPES(cls):
        inputs = DimensionsByAspectRatio.INPUT_TYPES()
        inputs["required"].update(
            {
                "scene": ("STRING", {"default": DEFAULT_SCENE, "multiline": True}),
                "camera_layout": (
                    "STRING",
                    {
                        "default": "front",
                        "tooltip": "Comma-separated camera IDs in output order.",
                    },
                ),
            }
        )
        inputs["optional"] = {"background": ("IMAGE",)}
        return inputs

    def render(
        self,
        aspect_ratio,
        long_side,
        divisible_by,
        custom_ratio_width,
        custom_ratio_height,
        scene,
        camera_layout,
        background=None,
    ):
        applied = parse_scene(scene, camera_layout)
        width, height = DimensionsByAspectRatio().calculate(
            aspect_ratio,
            long_side,
            divisible_by,
            custom_ratio_width,
            custom_ratio_height,
        )
        from comfy.model_management import throw_exception_if_processing_interrupted
        from comfy_execution.graph import ExecutionBlocker

        from .pose_render import render_scene

        images = render_scene(
            applied,
            width,
            height,
            background,
            interrupt=throw_exception_if_processing_interrupted,
        )
        unused = (
            ExecutionBlocker(
                f"LFGG Pose Studio: create camera {i} or reconnect "
                "this input to an existing camera."
            )
            for i in range(len(images) + 1, 9)
        )
        return width, height, *images, *unused
