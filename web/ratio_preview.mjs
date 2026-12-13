import { UI, canvasTheme, drawIdentity, resolvedWidth, setWidgetHidden } from "./node_ui.mjs";

const IMAGE_NODES = new Set([
  "LFGG_ImageDimensionsByLongSide", "LFGG_ImageDimensionsByPixelBudget",
  "LFGG_ImageDimensionsByMegapixels", "LFGG_ResizeImageByLongSide",
]);
const sizes = new WeakMap();
const sizingNames = ["aspect_ratio", "custom_ratio_width", "custom_ratio_height",
  "divisible_by", "long_side", "megapixels", "batch_size"];

export function alignedSize(node) {
  const widget = name => node.widgets.find(w => w.name === name);
  const values = sizingNames.map(name => widget(name)?.value);
  const max = widget("divisible_by")?.options?.max ?? 16384;
  const key = JSON.stringify([...values, max]);
  const cached = sizes.get(node);
  if (cached?.key === key) return cached.size;
  const [ratio, customW, customH, step, side, mp] = values;
  const [w, h] = ratio === "Custom" ? [customW, customH] : String(ratio).split(":").map(Number);
  const align = n => Math.floor(n / step) * step;
  let size;
  if ([w, h, step].every(v => Number.isInteger(v) && v > 0 && v <= max)) {
    if (mp !== undefined && mp > 0 && mp <= max ** 2 / 1048576) {
      const pixels = Math.floor(mp * 1048576);
      const axis = (a, b) => align(Math.min(max, max * a / b, Math.sqrt(Math.floor(pixels * a / b))));
      const width = axis(w, h), height = axis(h, w);
      if (width && height) size = [width, height];
    } else if (Number.isInteger(side) && side >= 16 && side <= max) {
      const limit = Math.floor(side / step);
      let best = Infinity, area = 0, longest = 0;
      for (let x = 1; x <= limit; x++) {
        const low = Math.floor(x * h / w);
        for (const candidate of [low, low + 1]) {
          const y = Math.max(1, Math.min(limit, candidate));
          const error = Math.max(x * h, y * w) / Math.min(x * h, y * w);
          if (error < best || (error === best && (x * y > area ||
              (x * y === area && Math.max(x, y) > longest)))) {
            best = error;
            area = x * y;
            longest = Math.max(x, y);
            size = [x * step, y * step];
          }
        }
      }
    }
  }
  sizes.set(node, { key, size });
  return size;
}

export function pixelBudget([width, height], count) {
  const pixels = width * height * count;
  const over = pixels > 16777216;
  return { over, label: `${over ? "Over · " : ""}${pixels.toLocaleString("en-US")} / 16,777,216 pixels` };
}

const NODE_IDS = new Set([
  "LFGG_DimensionsByAspectRatio",
  "LFGG_CompositionImageByAspectRatio",
  "LFGG_DimensionsByRatioAndMegapixels",
]);
const COMPACT_HEIGHT = 96;
const MESSAGE_HEIGHT = 80;
const EXTREME_HEIGHT = 104;
const installedPreview = Symbol("lfggRatioPreview");
const PANEL_PADDING = 12;
const CORNER_RADIUS = 6;
const ASPECT_RATIO_LABELS = {
  "1:1": "1:1 — Square",
  "4:5": "4:5 — Social portrait",
  "5:4": "5:4 — Landscape print",
  "3:4": "3:4 — Portrait",
  "4:3": "4:3 — Standard landscape",
  "2:3": "2:3 — Poster",
  "3:2": "3:2 — Photography",
  "5:7": "5:7 — Portrait print",
  "7:5": "7:5 — Landscape print",
  "9:16": "9:16 — Vertical video",
  "16:9": "16:9 — Widescreen",
  "9:21": "9:21 — Phone wallpaper",
  "21:9": "21:9 — Ultrawide",
  Custom: "Custom — Custom ratio",
};

export function greatestCommonDivisor(left, right) {
  while (right) {
    [left, right] = [right, left % right];
  }
  return left;
}

export function fitRatio(ratioWidth, ratioHeight, bounds) {
  const scale = Math.min(
    bounds.width / ratioWidth,
    bounds.height / ratioHeight,
  );
  const width = ratioWidth * scale;
  const height = ratioHeight * scale;
  return {
    x: bounds.x + (bounds.width - width) / 2,
    y: bounds.y + (bounds.height - height) / 2,
    width,
    height,
  };
}

function linked(node, name) {
  return node.inputs?.some((input) => input.name === name && input.link != null);
}

function resize(node, allowShrink, controller) {
  const [, minimumHeight] = node.computeSize();
  const autoFit = node.size[1] <= minimumHeight || node.size[1] === controller.fittedHeight;
  node.setSize([
    node.size[0],
    allowShrink && autoFit ? minimumHeight : Math.max(node.size[1], minimumHeight),
  ]);
  controller.fittedHeight = autoFit ? node.size[1] : undefined;
}

function composeCallback(widget, update) {
  const original = widget.callback;
  widget.callback = function (...args) {
    const result = original?.apply(this, args);
    update(true);
    return result;
  };
}

function roundedRectangle(ctx, rectangle) {
  ctx.beginPath();
  ctx.roundRect(
    rectangle.x,
    rectangle.y,
    rectangle.width,
    rectangle.height,
    CORNER_RADIUS,
  );
}

function previewHeight(preview) {
  const state = preview.getState();
  if (state.kind !== "ratio") return MESSAGE_HEIGHT;
  const extent = Math.max(state.width / state.height, state.height / state.width);
  return extent >= 2.2 ? EXTREME_HEIGHT : COMPACT_HEIGHT;
}

function drawPreview(ctx, preview, width, y, lowQuality) {
  const state = preview.getState();
  const colors = canvasTheme();
  const height = previewHeight(preview);
  const panel = {
    x: UI.inset,
    y: y + 2,
    width: Math.max(1, width - UI.inset * 2),
    height: height - 4,
  };

  if (!lowQuality) {
    ctx.save();
    roundedRectangle(ctx, panel);
    ctx.fillStyle = colors.background;
    ctx.fill();
    ctx.strokeStyle = colors.outline;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  const content = {
    x: panel.x + PANEL_PADDING,
    y: panel.y + PANEL_PADDING,
    width: Math.max(1, panel.width - PANEL_PADDING * 2),
    height: Math.max(1, panel.height - PANEL_PADDING * 2),
  };
  drawIdentity(ctx, content.x, content.y + 1, colors.background);
  if (!lowQuality) {
    ctx.fillStyle = colors.secondary;
    ctx.font = `${UI.secondarySize}px sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(
      "Requested ratio",
      content.x + 3 + UI.gap,
      content.y + 7,
    );
  }

  const plot = {
    x: content.x,
    y: content.y + 20,
    width: content.width,
    height: Math.max(1, content.height - 20),
  };
  if (!lowQuality) {
    ctx.save();
    ctx.beginPath();
    for (let index = 1; index < 4; index += 1) {
      const x = plot.x + (plot.width * index) / 4;
      const gridY = plot.y + (plot.height * index) / 4;
      ctx.moveTo(x, plot.y);
      ctx.lineTo(x, plot.y + plot.height);
      ctx.moveTo(plot.x, gridY);
      ctx.lineTo(plot.x + plot.width, gridY);
    }
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = colors.outline;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  if (state.kind !== "ratio") {
    if (!lowQuality) {
      ctx.fillStyle = colors.text;
      ctx.font = `${UI.secondarySize}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        state.label,
        panel.x + panel.width / 2,
        plot.y + plot.height / 2,
      );
    }
    return;
  }

  let shape = fitRatio(state.width, state.height, plot);

  ctx.font = "600 14px sans-serif";
  const ratioLabelWidth = ctx.measureText(state.label).width;
  ctx.font = `${UI.secondarySize}px sans-serif`;
  const orientationWidth = ctx.measureText(state.orientation).width;
  const labelsFit =
    shape.width >= Math.max(ratioLabelWidth, orientationWidth) + 16 &&
    shape.height >= 40;
  const labelSpace = Math.min(plot.width / 2, Math.max(ratioLabelWidth, orientationWidth) + UI.gap);
  if (!labelsFit) {
    shape = fitRatio(state.width, state.height, {
      ...plot,
      width: Math.max(1, plot.width - labelSpace - UI.gap),
    });
  }

  if (lowQuality) {
    roundedRectangle(ctx, shape);
    ctx.strokeStyle = colors.outline;
    ctx.lineWidth = 2;
    ctx.stroke();
    return;
  }

  roundedRectangle(ctx, shape);
  ctx.fillStyle = colors.background;
  ctx.fill();

  roundedRectangle(ctx, shape);
  ctx.strokeStyle = colors.text;
  ctx.lineWidth = 2;
  ctx.stroke();

  const centerX = labelsFit
    ? shape.x + shape.width / 2
    : plot.x + plot.width - labelSpace / 2;
  const ratioY = labelsFit
    ? shape.y + shape.height / 2 - 8
    : plot.y + plot.height / 2 - 8;
  ctx.fillStyle = colors.text;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 14px sans-serif";
  ctx.fillText(state.label, centerX, ratioY);
  ctx.font = `${UI.secondarySize}px sans-serif`;
  ctx.fillStyle = colors.secondary;
  ctx.fillText(state.orientation, centerX, ratioY + 17);
}

export function installRatioPreview(
  node,
  { isConfiguring = () => false } = {},
) {
  const image = IMAGE_NODES.has(node.comfyClass);
  if (!image && !NODE_IDS.has(node.comfyClass)) {
    return undefined;
  }
  if (node[installedPreview]) {
    node[installedPreview].isConfiguring = isConfiguring;
    node[installedPreview].update(false);
    return node[installedPreview].widget;
  }

  const byName = (name) => node.widgets?.find((widget) => widget.name === name);
  const aspectRatio = byName("aspect_ratio");
  const customWidth = byName("custom_ratio_width");
  const customHeight = byName("custom_ratio_height");
  if (!node.addCustomWidget || (!image && (!aspectRatio || !customWidth || !customHeight))) {
    return undefined;
  }
  if (!image) {
    aspectRatio.options ??= {};
    aspectRatio.options.getOptionLabel = value => ASPECT_RATIO_LABELS[value] ?? value;
  }
  let last;
  const batch = byName("batch_size");
  const caption = () => {
    const dynamic = image || sizingNames.some(name => linked(node, name));
    const size = dynamic ? last : alignedSize(node);
    if (!size) return [dynamic ? "Run to resolve output" : "No aligned output fits"];
    const lines = [`${dynamic ? "Last output" : "Aligned"} ${size[0]} × ${size[1]}`];
    if (batch) lines.push(pixelBudget(size, dynamic ? size[2] : batch.value).label);
    return lines;
  };
  const graphicHeight = () => image ? 0 : previewHeight(preview);
  let preview = {
    type: "lfgg_ratio_preview",
    name: "lfgg_ratio_preview",
    serialize: false,
    options: { serialize: false },
    caption,
    computeSize: () => [0, graphicHeight() + (batch ? 44 : 24)],
    draw: (ctx, drawNode, width, y, _height, lowQuality) => {
      preview.width = resolvedWidth(drawNode, width, preview.y === 0 && y === 1);
      if (!image) drawPreview(ctx, preview, preview.width, y, lowQuality);
      if (lowQuality) return;
      ctx.fillStyle = canvasTheme().text;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `${UI.secondarySize}px sans-serif`;
      const top = y + graphicHeight() + 10;
      if (image) drawIdentity(ctx, UI.inset, top - 6);
      caption().forEach((line, i) => ctx.fillText(line, UI.inset + 11, top + i * 18,
        Math.max(1, preview.width - 2 * UI.inset - 11)));
    },
    getState: () => {
      if (image) return { kind: "dynamic", label: caption()[0] };
      const aspectDynamic = linked(node, "aspect_ratio");
      const customDynamic =
        aspectRatio.value === "Custom" &&
        (linked(node, "custom_ratio_width") ||
          linked(node, "custom_ratio_height"));
      return previewState(
        aspectRatio.value,
        customWidth.value,
        customHeight.value,
        aspectDynamic || customDynamic,
      );
    },
  };
  preview = node.addCustomWidget(preview) ?? preview;
  if (!image) {
    const previewIndex = node.widgets.indexOf(preview);
    if (previewIndex >= 0) node.widgets.splice(previewIndex, 1);
    node.widgets.splice(node.widgets.indexOf(aspectRatio) + 1, 0, preview);
  }
  const executed = node.onExecuted;
  node.onExecuted = function (message) {
    const result = executed?.apply(this, arguments);
    const size = message?.lfgg_size?.at(-1);
    if (Array.isArray(size) && size.length === (batch ? 3 : 2) && size.every(Number.isInteger)) {
      last = size;
      preview.triggerDraw?.();
      node.setDirtyCanvas?.(true, true);
    }
    return result;
  };
  const controller = {
    widget: preview,
    update: undefined,
    isConfiguring,
  };
  const update = (shrink) => {
    if (!image) {
      const showCustom = aspectRatio.value === "Custom" || linked(node, "aspect_ratio");
      setWidgetHidden(node, customWidth, !showCustom);
      setWidgetHidden(node, customHeight, !showCustom);
    }
    resize(node, shrink && !controller.isConfiguring(), controller);
    preview.triggerDraw?.();
    node.setDirtyCanvas?.(true, true);
  };
  controller.update = update;
  node[installedPreview] = controller;

  for (const widget of sizingNames.map(byName).filter(Boolean)) {
    composeCallback(widget, update);
  }
  const originalConnectionsChange = node.onConnectionsChange;
  node.onConnectionsChange = function (...args) {
    const result = originalConnectionsChange?.apply(this, args);
    update(true);
    return result;
  };
  const originalSerialize = node.onSerialize;
  node.onSerialize = function (serialized) {
    const result = originalSerialize?.apply(this, arguments);
    // Frontend 1.45 leaves a positional hole for skipped mid-list widgets.
    if (
      Array.isArray(serialized.widgets_values) &&
      serialized.widgets_values.length === node.widgets.length
    ) {
      serialized.widgets_values.splice(node.widgets.indexOf(preview), 1);
    }
    return result;
  };

  update(false);
  return preview;
}

export function previewState(
  aspectRatio,
  customWidth,
  customHeight,
  dynamic = false,
) {
  if (dynamic) {
    return { kind: "dynamic", label: "Dynamic ratio" };
  }

  const [rawWidth, rawHeight] =
    aspectRatio === "Custom"
      ? [customWidth, customHeight]
      : String(aspectRatio).split(":").map(Number);
  if (
    !Number.isInteger(rawWidth) ||
    !Number.isInteger(rawHeight) ||
    rawWidth <= 0 ||
    rawHeight <= 0
  ) {
    return { kind: "invalid", label: "Invalid ratio" };
  }

  const divisor = greatestCommonDivisor(rawWidth, rawHeight);
  const width = rawWidth / divisor;
  const height = rawHeight / divisor;
  const orientation =
    width === height ? "Square" : width > height ? "Landscape" : "Portrait";
  return {
    kind: "ratio",
    width,
    height,
    label: `${width}:${height}`,
    orientation,
  };
}
