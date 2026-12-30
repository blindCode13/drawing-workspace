import type { Layer, Page } from "../document/types";
import { isIdentity, toSvgMatrix } from "../geometry/matrix";
import type { Vec2 } from "../geometry/types";
import { axisScales } from "../objects/geometry";
import { outlinePath } from "../strokes/outline";
import type { Analysis } from "../graph/analyze";
import { buildGraphs } from "../graph/render";
import type { GraphExpression } from "../graph/types";
import { buildGrid } from "../grid/grid";
import type { GridSettings } from "../grid/types";
import { paint } from "./paint";
import { isLinear, pathData, shapeEdges, shapePaths } from "../objects/shapes";
import { fontShorthand, measureText } from "../objects/text";
import type { BorderStyle, DocObject, ShapeObject } from "../objects/types";
import type { StrokeGeometry, StrokeStyle } from "../strokes/types";
import type { ViewportState } from "../viewport/types";
import type { OverlayModel } from "./types";

const SVG_NS = "http://www.w3.org/2000/svg";
const SELECTION_BLUE = "#2563eb";

interface ObjectEntry {
  element: SVGElement;
  /** The document object this element was last built from (identity check for updates). */
  source: DocObject;
}

/**
 * Renders the document model into an SVG element.
 * The document is the source of truth; the SVG DOM is only a keyed, disposable view of it.
 *
 * Structure:  svg > [ g.viewport(transform) > [g.layers > g.layer*, g.preview],
 *                     g.overlay (screen space: handles, marquee, ...) ]
 */
export class SvgRenderer {
  private svg: SVGSVGElement | null = null;
  private viewportGroup: SVGGElement | null = null;
  private layersGroup: SVGGElement | null = null;
  private previewGroup: SVGGElement | null = null;
  private overlayGroup: SVGGElement | null = null;

  private pageArea: SVGPathElement | null = null;
  private pageBorder: SVGRectElement | null = null;
  private gridLayer: SVGGElement | null = null;
  private gridType = "";
  private graphLayer: SVGGElement | null = null;
  private previewSource: DocObject | null = null;

  private readonly layerNodes = new Map<string, SVGGElement>();
  private readonly objectNodes = new Map<string, ObjectEntry>();

  attach(svg: SVGSVGElement): void {
    this.detach();
    this.svg = svg;
    this.viewportGroup = createGroup("viewport");
    this.layersGroup = createGroup("layers");
    this.previewGroup = createGroup("preview");
    this.previewGroup.setAttribute("pointer-events", "none");
    this.viewportGroup.append(this.layersGroup, this.previewGroup);
    this.overlayGroup = createGroup("overlay");
    this.overlayGroup.setAttribute("pointer-events", "none");
    const defs = document.createElementNS(SVG_NS, "defs");
    // Graphite grain: noise punches small holes in the line and roughens its edge.
    for (const [id, grain, rough] of [["soft-pencil", 0.55, 3], ["hard-pencil", 0.3, 1.2]] as const) {
      const filter = document.createElementNS(SVG_NS, "filter");
      filter.id = id;
      for (const [k, v] of [["x", "-20000"], ["y", "-20000"], ["width", "40000"], ["height", "40000"], ["filterUnits", "userSpaceOnUse"]]) {
        filter.setAttribute(k, v);
      }
      filter.innerHTML =
        `<feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" result="n"/>` +
        `<feDisplacementMap in="SourceGraphic" in2="n" scale="${rough}" result="d"/>` +
        `<feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${-grain * 5} ${grain * 3.4}" result="h"/>` +
        `<feComposite in="d" in2="h" operator="out"/>`;
      defs.append(filter);
    }
    this.gridLayer = document.createElementNS(SVG_NS, "g");
    this.gridLayer.setAttribute("pointer-events", "none");
    this.graphLayer = document.createElementNS(SVG_NS, "g");
    this.graphLayer.setAttribute("pointer-events", "none");
    this.pageArea = document.createElementNS(SVG_NS, "path");
    this.pageArea.setAttribute("fill-rule", "evenodd");
    this.pageArea.style.fill = "var(--outside)";
    this.pageBorder = document.createElementNS(SVG_NS, "rect");
    this.pageBorder.setAttribute("fill", "none");
    this.pageBorder.style.stroke = "var(--page-edge)";
    this.pageBorder.setAttribute("stroke-width", "2");
    svg.replaceChildren(defs, this.pageArea, this.pageBorder, this.gridLayer, this.graphLayer, this.viewportGroup, this.overlayGroup);
  }

  detach(): void {
    this.svg?.replaceChildren();
    this.svg = null;
    this.viewportGroup = null;
    this.layersGroup = null;
    this.previewGroup = null;
    this.previewSource = null;
    this.overlayGroup = null;
    this.layerNodes.clear();
    this.objectNodes.clear();
  }

  renderViewport(viewport: ViewportState): void {
    if (!this.viewportGroup) return;
    const { zoom, panX, panY } = viewport;
    this.viewportGroup.setAttribute("transform", `matrix(${zoom} 0 0 ${zoom} ${panX} ${panY})`);
  }

  /** Synchronizes layer and object elements with the page (keyed diff, only touches what changed). */
  renderPage(page: Page): void {
    const layersGroup = this.layersGroup;
    if (!layersGroup) return;

    const seenLayers = new Set<string>();
    const seenObjects = new Set<string>();

    let layerCursor: ChildNode | null = layersGroup.firstChild;
    for (const layer of page.layers) {
      seenLayers.add(layer.id);
      const group = this.getLayerGroup(layer);
      if (group === layerCursor) layerCursor = layerCursor.nextSibling;
      else layersGroup.insertBefore(group, layerCursor);

      this.syncLayerObjects(layer, group, seenObjects);
    }

    for (const [id, group] of this.layerNodes) {
      if (!seenLayers.has(id)) {
        group.remove();
        this.layerNodes.delete(id);
      }
    }
    for (const [id, entry] of this.objectNodes) {
      if (!seenObjects.has(id)) {
        entry.element.remove();
        this.objectNodes.delete(id);
      }
    }
  }

  /** Grays out everything outside a fixed page size, and frames the page. */
  renderPageFrame(viewport: ViewportState, size: { width: number; height: number } | null): void {
    if (!this.pageArea || !this.pageBorder) return;
    for (const node of [this.pageArea, this.pageBorder]) node.setAttribute("display", size ? "inline" : "none");
    if (!size) return;
    const x = viewport.panX;
    const y = viewport.panY;
    const w = size.width * viewport.zoom;
    const h = size.height * viewport.zoom;
    this.pageArea.setAttribute("d", `M-10 -10H100000V100000H-10Z M${x} ${y}H${x + w}V${y + h}H${x}Z`);
    for (const [k, v] of [["x", x], ["y", y], ["width", w], ["height", h]] as const) {
      this.pageBorder.setAttribute(k, String(v));
    }
  }

  renderGraphs(graphs: readonly GraphExpression[], analyses: ReadonlyMap<string, Analysis>, viewport: ViewportState): void {
    if (!this.graphLayer || !this.svg) return;
    const view = { ...viewport, width: this.svg.clientWidth, height: this.svg.clientHeight };
    this.graphLayer.replaceChildren(buildGraphs(graphs, analyses, view));
  }

  renderGrid(viewport: ViewportState, grid: GridSettings | null): void {
    if (!this.gridLayer || !this.svg) return;
    if (!grid) {
      this.gridLayer.replaceChildren();
      this.gridType = "";
      return;
    }
    const drawn = buildGrid(grid, { ...viewport, width: this.svg.clientWidth, height: this.svg.clientHeight });
    // A new kind of grid fades in; panning and zooming just redraw.
    const kind = `${grid.type}|${grid.axis}`;
    if (kind !== this.gridType) drawn.classList.add("anim-grid");
    this.gridType = kind;
    this.gridLayer.replaceChildren(drawn);
  }

  /** Shows a temporary, uncommitted object while the pointer is down. */
  renderPreview(object: DocObject | null): void {
    if (!this.previewGroup || object === this.previewSource) return;
    this.previewSource = object;
    this.previewGroup.replaceChildren(...(object ? [buildElement(object)] : []));
  }

  /** Draws editing UI in screen space, so handles and lines keep a constant size at any zoom. */
  renderOverlay(model: OverlayModel | null): void {
    const group = this.overlayGroup;
    if (!group) return;
    group.replaceChildren();
    if (!model) return;

    const { selection, marquee, lasso, editor } = model;
    if (editor) {
      for (const edge of editor.edges) {
        const line = createStrokePath();
        line.setAttribute("d", pathData([{ points: edge.points, closed: false }]));
        line.setAttribute("stroke", SELECTION_BLUE);
        line.setAttribute("stroke-width", edge.active ? "9" : "1");
        if (edge.active) line.setAttribute("stroke-opacity", "0.3");
        if (!edge.active) line.setAttribute("stroke-dasharray", "4 3");
        group.append(line);
      }
      for (const dot of editor.dots) {
        const circle = document.createElementNS(SVG_NS, "circle");
        const attributes = {
          cx: dot.x, cy: dot.y, r: dot.active ? 7 : 5.5, "stroke-width": 2,
          fill: dot.active ? SELECTION_BLUE : "#ffffff", stroke: SELECTION_BLUE,
        };
        for (const [name, value] of Object.entries(attributes)) circle.setAttribute(name, String(value));
        group.append(circle);
      }
      for (const vertex of editor.vertices) {
        const square = document.createElementNS(SVG_NS, "rect");
        const size = vertex.active ? 13 : 11;
        const attributes = {
          x: vertex.x - size / 2, y: vertex.y - size / 2, width: size, height: size, rx: 2,
          fill: vertex.active ? SELECTION_BLUE : "#ffffff", stroke: vertex.active ? "#ffffff" : SELECTION_BLUE,
          "stroke-width": 2,
        };
        for (const [name, value] of Object.entries(attributes)) square.setAttribute(name, String(value));
        group.append(square);
      }
    }
    if (selection) {
      for (const outline of selection.memberOutlines) {
        group.append(createPolygon(outline, { stroke: SELECTION_BLUE, "stroke-opacity": "0.45", "stroke-width": "1" }));
      }
      group.append(createPolygon(selection.outline, { stroke: SELECTION_BLUE, "stroke-width": "1" }));
      for (const handle of selection.handles) {
        const dot = document.createElementNS(SVG_NS, "circle");
        dot.setAttribute("cx", String(handle.x));
        dot.setAttribute("cy", String(handle.y));
        dot.setAttribute("r", "4.5");
        dot.setAttribute("fill", "#ffffff");
        dot.setAttribute("stroke", SELECTION_BLUE);
        dot.setAttribute("stroke-width", "1.5");
        group.append(dot);
      }
    }
    if (marquee) {
      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("x", String(marquee.x));
      rect.setAttribute("y", String(marquee.y));
      rect.setAttribute("width", String(marquee.width));
      rect.setAttribute("height", String(marquee.height));
      rect.setAttribute("fill", SELECTION_BLUE);
      rect.setAttribute("fill-opacity", "0.08");
      rect.setAttribute("stroke", SELECTION_BLUE);
      rect.setAttribute("stroke-width", "1");
      rect.setAttribute("stroke-dasharray", "4 3");
      group.append(rect);
    }
    if (lasso && lasso.length > 1) {
      group.append(
        createPolygon(lasso, {
          stroke: SELECTION_BLUE,
          "stroke-width": "1",
          "stroke-dasharray": "4 3",
          fill: SELECTION_BLUE,
          "fill-opacity": "0.08",
        }),
      );
    }
  }

  private getLayerGroup(layer: Layer): SVGGElement {
    let group = this.layerNodes.get(layer.id);
    if (!group) {
      group = createGroup("layer");
      group.dataset.layerId = layer.id;
      this.layerNodes.set(layer.id, group);
    }
    group.setAttribute("opacity", String(layer.opacity));
    group.setAttribute("display", layer.visible ? "inline" : "none");
    return group;
  }

  private syncLayerObjects(layer: Layer, group: SVGGElement, seen: Set<string>): void {
    let cursor: ChildNode | null = group.firstChild;
    for (const object of layer.objects) {
      seen.add(object.id);
      const previous = this.objectNodes.get(object.id)?.element;
      const element = this.getObjectElement(object);
      // A rebuilt element takes its predecessor's place, so the cursor has to follow it.
      if (previous && previous === cursor) cursor = element;
      if (element === cursor) cursor = cursor.nextSibling;
      else group.insertBefore(element, cursor);
    }
    // Anything left after the cursor no longer belongs to this layer.
    while (cursor) {
      const next: ChildNode | null = cursor.nextSibling;
      cursor.remove();
      cursor = next;
    }
  }

  private getObjectElement(object: DocObject): SVGElement {
    const existing = this.objectNodes.get(object.id);
    if (existing && existing.source === object) return existing.element;

    // Fast path: a stroke or text that only moved keeps its element.
    if (
      existing &&
      object.type !== "shape" &&
      existing.source.erasures === object.erasures &&
      existing.source.type === object.type &&
      existing.source.style === object.style &&
      existing.source.bounds === object.bounds &&
      existing.source.visible === object.visible
    ) {
      applyTransform(existing.element, object);
      existing.source = object;
      return existing.element;
    }

    const element = buildElement(object);
    existing?.element.replaceWith(element);
    this.objectNodes.set(object.id, { element, source: object });
    return element;
  }
}

function setDash(element: SVGElement, style: BorderStyle, width: number): void {
  const { dash, dashLength, gap } = style;
  if (dash === "dashed") {
    element.setAttribute("stroke-dasharray", `${dashLength ?? width * 3} ${gap ?? width * 2}`);
    element.setAttribute("stroke-linecap", "butt");
  } else if (dash === "dotted") {
    element.setAttribute("stroke-dasharray", `0 ${width + (gap ?? width)}`);
    element.setAttribute("stroke-linecap", "round");
  }
}

/** A shape whose edges differ: the fill as one path, then every edge stroked on its own. */
function buildEdged(object: ShapeObject): SVGElement {
  const group = document.createElementNS(SVG_NS, "g");
  const fill = buildShape({ ...object, edgeStyles: undefined, style: { ...object.style, opacity: 1 } });
  const { sx, sy } = axisScales(object);
  const baked = fill.dataset.baked === "true";
  group.setAttribute("transform", fill.getAttribute("transform") ?? "");
  group.setAttribute("opacity", String(object.style.opacity));
  group.setAttribute("display", object.visible ? "inline" : "none");
  group.dataset.objectId = object.id;
  group.dataset.baked = String(baked);
  fill.removeAttribute("transform");
  fill.removeAttribute("stroke");
  group.append(fill);
  for (const edge of shapeEdges(object, baked ? sx : 1, baked ? sy : 1)) {
    const style = { ...object.style, ...object.edgeStyles?.[edge.key] };
    const path = createStrokePath();
    path.setAttribute("d", pathData([{ points: edge.points, closed: false }]));
    path.setAttribute("stroke", paint(object.style.color));
    path.setAttribute("stroke-width", String(object.style.width));
    path.setAttribute("stroke-linecap", "round");
    setDash(path, style, object.style.width);
    group.append(path);
  }
  return group;
}

const SAFE_TAGS = new Set(["g", "path", "rect", "line", "svg", "text"]);
const SAFE_ATTRIBUTES = new Set([
  "d", "transform", "x", "y", "width", "height", "x1", "y1", "x2", "y2", "viewbox", "fill", "stroke",
  "stroke-width", "stroke-dasharray", "stroke-linecap", "font-size", "font-family",
]);

/** Equation art may come from an imported file: keep only plain drawing elements and attributes. */
function safeMarkup(markup: string): Node[] {
  const parsed = new DOMParser().parseFromString(`<svg xmlns="${SVG_NS}">${markup}</svg>`, "image/svg+xml");
  const clean = (node: Element): void => {
    for (const child of [...node.children]) {
      if (!SAFE_TAGS.has(child.localName)) child.remove();
      else clean(child);
    }
    for (const attribute of [...node.attributes]) {
      const name = attribute.name.toLowerCase();
      if (!SAFE_ATTRIBUTES.has(name) || /url\(|javascript:/i.test(attribute.value)) node.removeAttribute(attribute.name);
    }
  };
  const root = parsed.documentElement;
  if (root.querySelector("parsererror")) return [];
  clean(root);
  return [...root.childNodes].map((n) => document.importNode(n, true));
}

let maskCount = 0;

/** Builds the element; partially erased objects are wrapped with a mask. */
export function buildElement(object: DocObject): SVGElement {
  const element = buildShape(object);
  if (!object.erasures?.length) return element;

  const wrapper = document.createElementNS(SVG_NS, "g");
  wrapper.dataset.objectId = object.id;
  const transform = element.getAttribute("transform");
  if (transform) wrapper.setAttribute("transform", transform);
  element.removeAttribute("transform");

  // Shapes are drawn pre-scaled, so their trails have to be scaled the same way.
  const baked = object.type === "shape" && element.dataset.baked === "true";
  const { sx, sy } = baked ? axisScales(object) : { sx: 1, sy: 1 };
  const mask = document.createElementNS(SVG_NS, "mask");
  mask.id = `erase-${++maskCount}`;
  const everything = { x: "-100000", y: "-100000", width: "200000", height: "200000" };
  mask.setAttribute("maskUnits", "userSpaceOnUse");
  const keep = document.createElementNS(SVG_NS, "rect");
  keep.setAttribute("fill", "white");
  for (const [name, value] of Object.entries(everything)) {
    mask.setAttribute(name, value);
    keep.setAttribute(name, value);
  }
  mask.append(keep);
  for (const trail of object.erasures) {
    const path = createStrokePath();
    path.setAttribute("d", `M${trail.points.map((p) => `${p.x * sx} ${p.y * sy}`).join("L")}`);
    path.setAttribute("stroke", "black");
    path.setAttribute("stroke-width", String(trail.width * Math.sqrt(sx * sy)));
    mask.append(path);
  }
  element.setAttribute("mask", `url(#${mask.id})`);
  wrapper.append(mask, element);
  return wrapper;
}

function buildShape(object: DocObject): SVGElement {
  if (object.type === "shape" && object.edgeStyles && Object.keys(object.edgeStyles).length > 0) {
    return buildEdged(object);
  }
  let element: SVGElement;
  switch (object.type) {
    case "math": {
      const { bounds, viewBox, markup, style } = object;
      element = document.createElementNS(SVG_NS, "svg");
      for (const [k, v] of Object.entries({
        x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, preserveAspectRatio: "none",
        viewBox: `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`, overflow: "visible",
      })) element.setAttribute(k, String(v));
      element.style.color = paint(style.color);
      element.append(...safeMarkup(markup));
      break;
    }
    case "image": {
      const { bounds, crop, natural, src } = object;
      // A nested viewport shows just the cropped part.
      element = document.createElementNS(SVG_NS, "svg");
      for (const [k, v] of Object.entries({
        x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, preserveAspectRatio: "none",
        viewBox: `${crop.x * natural.width} ${crop.y * natural.height} ${crop.width * natural.width} ${crop.height * natural.height}`,
      })) element.setAttribute(k, String(v));
      const picture = document.createElementNS(SVG_NS, "image");
      picture.setAttribute("href", src);
      picture.setAttribute("width", String(natural.width));
      picture.setAttribute("height", String(natural.height));
      picture.setAttribute("preserveAspectRatio", "none");
      element.append(picture);
      break;
    }
    case "stroke": {
      const path = createStrokePath();
      applyStroke(path, object.geometry, object.style);
      const { nib, width, color } = object.style;
      if (nib === "dynamic" || nib === "fountain") {
        path.setAttribute("d", outlinePath(object.points, width, nib));
        path.setAttribute("fill", paint(color));
        path.setAttribute("stroke", "none");
      } else if (nib === "soft-pencil" || nib === "hard-pencil") {
        path.setAttribute("filter", `url(#${nib})`);
        path.setAttribute("opacity", String(object.style.opacity * (nib === "soft-pencil" ? 0.75 : 0.95)));
      } else if (nib === "marker") {
        path.setAttribute("stroke-linecap", "butt");
        path.setAttribute("opacity", String(object.style.opacity * 0.5));
      }
      element = path;
      break;
    }
    case "shape": {
      const path = createStrokePath();
      path.setAttribute("stroke-linecap", isLinear(object.shape) ? "round" : "butt");
      setDash(path, object.style, object.style.width);
      element = path;
      break;
    }
    case "text": {
      const { font, style } = object;
      const { lines, step, baseline, width } = measureText(object.text, font);
      const x = font.align === "center" ? width / 2 : font.align === "right" ? width : 0;
      element = document.createElementNS(SVG_NS, "text");
      element.setAttribute("fill", paint(style.color));
      element.setAttribute("opacity", String(style.opacity));
      element.style.font = fontShorthand(font);
      element.style.letterSpacing = `${font.letterSpacing}px`;
      element.style.whiteSpace = "pre";
      element.setAttribute("text-anchor", font.align === "center" ? "middle" : font.align === "right" ? "end" : "start");
      lines.forEach((line, i) => {
        const span = document.createElementNS(SVG_NS, "tspan");
        span.setAttribute("x", String(x));
        span.setAttribute("y", String(baseline + i * step));
        span.textContent = line;
        element.append(span);
      });
      break;
    }
  }
  if (object.type === "image" || object.type === "math") {
    const wrapper = document.createElementNS(SVG_NS, "g");
    wrapper.append(element);
    element = wrapper;
  }
  element.setAttribute("display", object.visible ? "inline" : "none");
  element.dataset.objectId = object.id;
  applyTransform(element, object);
  return element;
}

function applyTransform(element: SVGElement, object: DocObject): void {
  if (object.type === "shape") {
    // Bake the scale into the path, so resizing never distorts or thickens the border.
    const [a, b, c, d, e, f] = object.transform;
    const { sx, sy } = axisScales(object);
    const shear = Math.abs(a * c + b * d) / (sx * sy);
    if (shear < 1e-3) {
      element.setAttribute("d", pathData(shapePaths(object, sx, sy)));
      element.dataset.baked = "true";
      element.setAttribute("transform", toSvgMatrix([a / sx, b / sx, c / sy, d / sy, e, f]));
    } else {
      element.setAttribute("d", pathData(shapePaths(object)));
      element.setAttribute("transform", toSvgMatrix(object.transform));
    }
    element.setAttribute("stroke", paint(object.style.color));
    element.setAttribute("stroke-width", String(object.style.width));
    element.setAttribute("fill", isLinear(object.shape) ? "none" : paint(object.style.fill ?? "transparent"));
    element.setAttribute("opacity", String(object.style.opacity));
    return;
  }
  if (isIdentity(object.transform)) element.removeAttribute("transform");
  else element.setAttribute("transform", toSvgMatrix(object.transform));
}

function createPolygon(points: readonly Vec2[], attributes: Record<string, string>): SVGPolygonElement {
  const polygon = document.createElementNS(SVG_NS, "polygon");
  polygon.setAttribute("points", points.map((p) => `${p.x},${p.y}`).join(" "));
  polygon.setAttribute("fill", "none");
  for (const [name, value] of Object.entries(attributes)) polygon.setAttribute(name, value);
  return polygon;
}

function createGroup(role: string): SVGGElement {
  const group = document.createElementNS(SVG_NS, "g");
  group.dataset.role = role;
  return group;
}

function createStrokePath(): SVGPathElement {
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  return path;
}

function applyStroke(path: SVGPathElement, geometry: StrokeGeometry, style: StrokeStyle): void {
  const { color, width, opacity, dash, filled } = style;
  path.setAttribute("d", filled ? `${geometry.pathData}Z` : geometry.pathData);
  path.setAttribute("fill", filled ? paint(color) : "none");
  path.setAttribute("stroke", paint(color));
  path.setAttribute("stroke-width", String(width));
  path.setAttribute("opacity", String(opacity));
  path.removeAttribute("stroke-dasharray");
  if (dash) setDash(path, style, width);
  else path.setAttribute("stroke-linecap", "round");
}
