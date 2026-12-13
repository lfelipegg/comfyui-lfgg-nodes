import { api } from "../../scripts/api.js";
import { app } from "../../scripts/app.js";
import { installValueInspector } from "./value_inspector.mjs";

const install = node => installValueInspector(node, { events: api });

app.registerExtension({
  name: "lfgg.valueInspector",
  nodeCreated: install,
  loadedGraphNode: install,
});
