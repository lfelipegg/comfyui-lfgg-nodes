import { app } from "../../scripts/app.js";
import { install } from "./pose_studio/node.mjs";

app.registerExtension({
  name: "lfgg.poseStudio",
  nodeCreated: (node) => install(node, app),
  loadedGraphNode: (node) => install(node, app),
});
