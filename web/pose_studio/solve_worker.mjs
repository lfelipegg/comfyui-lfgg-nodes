import { associate, reconstruct } from "./reconstruction.mjs";
import { estimatePhoto, observed } from "./fit.mjs";

self.onmessage = ({ data: { results, views, matches, model } }) => {
  if (!views) {
    const { camera, figures } = estimatePhoto(results[0], model);
    self.postMessage({
      camera,
      group: figures.map((figure, i) => ({
        figure,
        status: Object.fromEntries(
          Object.entries(observed(results[0].people[i]))
            .filter(([, p]) => p.edited)
            .map(([name]) => [name, { state: "Edited" }]),
        ),
      })),
    });
    return;
  }
  const rows = matches ?? associate(views, results);
  self.postMessage({ matches: rows, group: reconstruct(views, results, rows, model) });
};
