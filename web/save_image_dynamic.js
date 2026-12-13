import { app } from "../../scripts/app.js";
import { installDestination } from "./save_image_dynamic.mjs";

app.registerExtension({
  name: "lfgg.saveImageDynamic.destination",
  nodeCreated: node => installDestination(node),
  loadedGraphNode: node => installDestination(node),
});
