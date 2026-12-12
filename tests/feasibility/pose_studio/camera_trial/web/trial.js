import { app } from "../../scripts/app.js";

app.registerExtension({
  name: "lfgg.cameraTrial",
  nodeCreated(node) {
    if ((node.comfyClass ?? node.type) !== "LFGG_CameraTrial") return;
    while (node.outputs.length > 3) node.removeOutput(node.outputs.length - 1);
    node.applyViews = (next, labels = {}) => {
      const widget = node.widgets.find((w) => w.name === "views");
      const old = widget.value;
      const graph = node.graph;
      const retained = [...old].filter((id) => next.includes(id)).join("");
      if (!next.startsWith(retained)) return "Keep surviving cameras in order.";
      const links = [];
      for (let i = 0; i < old.length; i++) {
        for (const key of node.outputs[i + 2].links ?? []) {
          const link = graph.links[key];
          if (!next.includes(old[i])) return "Disconnect camera " + old[i] + " before removing it.";
          const target = link && graph.getNodeById(link.target_id);
          if (
            !target ||
            link.origin_id !== node.id ||
            link.origin_slot !== i + 2 ||
            target.inputs[link.target_slot].link !== key
          )
            return "Check the camera links and retry.";
          links.push({ key, target, slot: link.target_slot, camera: old[i] });
        }
      }
      app.canvas.emitBeforeChange();
      graph.beforeChange(node);
      for (let i = old.length - 1; i >= 0; i--) {
        if (!next.includes(old[i])) node.removeOutput(i + 2);
      }
      while (node.outputs.length < next.length + 2)
        node.addOutput("camera_" + (node.outputs.length - 1), "IMAGE");
      for (let i = 0; i < next.length; i++) {
        const slot = node.outputs[i + 2];
        slot.name = "camera_" + (i + 1);
        slot.label = labels[next[i]] ?? next[i];
      }
      widget.value = next;
      node.widgets.find((w) => w.name === "camera_layout").value = next;
      graph.afterChange(node);
      app.canvas.emitAfterChange();
      return links.every(
        ({ key, target, slot, camera }) =>
          graph.links[key]?.origin_slot === next.indexOf(camera) + 2 &&
          target.inputs[slot]?.link === key,
      );
    };
  },
});
