"""Disposable positional-output probe. Install in an isolated host only."""

from .nodes import CameraTrial

NODE_CLASS_MAPPINGS = {"LFGG_CameraTrial": CameraTrial}
NODE_DISPLAY_NAME_MAPPINGS = {"LFGG_CameraTrial": "LFGG Camera Trial"}
WEB_DIRECTORY = "./web"
