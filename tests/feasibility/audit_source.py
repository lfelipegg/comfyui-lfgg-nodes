class Source:
    RETURN_TYPES = ("MODEL", "CLIP", "INT", "FLOAT")
    FUNCTION = "produce"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {}}

    def produce(self):
        return MODEL, CLIP, 16, 0.5


class Sink:
    RETURN_TYPES = ()
    OUTPUT_NODE = True
    FUNCTION = "check"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"model": ("MODEL",), "clip": ("CLIP",)}}

    def check(self, model, clip):
        assert model is MODEL and clip is CLIP
        return {"ui": {"identity": [True]}}


MODEL, CLIP = object(), object()
NODE_CLASS_MAPPINGS = {"AuditSource": Source, "AuditSink": Sink}
