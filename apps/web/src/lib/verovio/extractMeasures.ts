"use client";

import type { RenderedMeasure } from "@/types/score";

/**
 * Extracts measure metadata from a rendered Verovio SVG element.
 *
 * Verovio marks measures with class "measure" and provides xml:id attributes
 * that correspond to MEI/MusicXML measure IDs. This function scans the SVG,
 * collects those elements, and returns structured RenderedMeasure objects.
 */
export function extractMeasures(
  svgRoot: SVGSVGElement,
  page = 1
): RenderedMeasure[] {
  const measures: RenderedMeasure[] = [];

  // Verovio uses class "measure" for measure groups in the SVG
  const measureElements = svgRoot.querySelectorAll<SVGGElement>("g.measure");

  measureElements.forEach((el) => {
    const svgId = el.getAttribute("id") ?? el.id;
    if (!svgId) return;

    // xml:id in Verovio output maps to the MEI measure@xml:id
    const measureId = svgId;

    let bbox: RenderedMeasure["bbox"];
    try {
      const rect = el.getBoundingClientRect();
      // getBoundingClientRect returns viewport-relative coords;
      // for layout purposes we also grab the raw SVG bounding box.
      const svgBBox = el.getBBox();
      bbox = {
        x: svgBBox.x,
        y: svgBBox.y,
        width: svgBBox.width,
        height: svgBBox.height,
      };
      void rect; // acknowledged but not used directly
    } catch {
      // getBBox() can fail if element is not rendered yet — skip bbox
    }

    measures.push({
      measureId,
      page,
      svgElementId: svgId,
      bbox,
    });
  });

  return measures;
}

/**
 * Given a click/hover target inside the SVG, walks up the DOM to find
 * the nearest measure. Checks both the injected `data-measure-id` attribute
 * (on the transparent hit-area rects) and the class="measure" ancestor.
 */
export function getMeasureIdFromClickTarget(
  target: EventTarget | null
): string | null {
  if (!target || !(target instanceof Element)) return null;

  let el: Element | null = target;
  while (el) {
    // Hit-area rects injected by injectMeasureHitAreas carry this attribute
    const dataId = el.getAttribute("data-measure-id");
    if (dataId) return dataId;

    if (el.classList.contains("measure") && el.id) return el.id;
    el = el.parentElement;
  }

  return null;
}

// ── Measure hit-area injection ────────────────────────────────────────────────

const HIT_AREA_CLASS = "ms-measure-area";

/**
 * After Verovio renders an SVG, call this to inject a full-sized transparent
 * <rect> into every measure <g>.  The rect:
 *   - Covers the entire measure bounding box (via getBBox in SVG coordinates)
 *   - Has pointer-events="all" so hovering over empty staff space fires events
 *   - Has data-measure-id so getMeasureIdFromClickTarget finds the ID
 *   - Serves as the single element whose fill is changed for visual highlights
 */
export function injectMeasureHitAreas(svgEl: SVGSVGElement): void {
  svgEl.querySelectorAll<SVGGElement>("g.measure").forEach((g) => {
    // Don't inject twice
    if (g.querySelector(`.${HIT_AREA_CLASS}`)) return;

    const measureId = g.id;
    if (!measureId) return;

    let bbox: DOMRect;
    try {
      bbox = (g as SVGGraphicsElement).getBBox();
    } catch {
      return;
    }
    if (!bbox.width || !bbox.height) return;

    const PAD = 6;
    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect") as SVGRectElement;
    rect.setAttribute("x",           String(bbox.x - PAD));
    rect.setAttribute("y",           String(bbox.y - PAD));
    rect.setAttribute("width",       String(bbox.width  + PAD * 2));
    rect.setAttribute("height",      String(bbox.height + PAD * 2));
    rect.setAttribute("fill",        "rgba(0,0,0,0)");  // transparent but catches events
    rect.setAttribute("stroke",      "none");
    rect.setAttribute("pointer-events", "all");
    rect.setAttribute("class",       HIT_AREA_CLASS);
    rect.setAttribute("data-measure-id", measureId);
    rect.style.cursor = "pointer";

    g.insertBefore(rect, g.firstChild);
  });
}

/** Update the fill / stroke of a measure's hit-area rect. */
export function setMeasureHighlight(
  container: Element,
  measureId: string | null,
  style: "none" | "hover" | "selected" | "playback"
): void {
  if (!measureId) return;
  const rect = container.querySelector<SVGRectElement>(
    `#${CSS.escape(measureId)} .${HIT_AREA_CLASS}`
  );
  if (!rect) return;

  switch (style) {
    case "none":
      rect.setAttribute("fill",   "rgba(0,0,0,0)");
      rect.setAttribute("stroke", "none");
      break;
    case "hover":
      rect.setAttribute("fill",   "rgba(239,68,68,0.09)");
      rect.setAttribute("stroke", "rgba(220,38,38,0.30)");
      rect.setAttribute("stroke-width", "1");
      break;
    case "selected":
      rect.setAttribute("fill",   "rgba(37,99,235,0.11)");
      rect.setAttribute("stroke", "rgba(37,99,235,0.55)");
      rect.setAttribute("stroke-width", "1.5");
      break;
    case "playback":
      rect.setAttribute("fill",   "rgba(239,68,68,0.16)");
      rect.setAttribute("stroke", "rgba(220,38,38,0.75)");
      rect.setAttribute("stroke-width", "1.5");
      break;
  }
  rect.setAttribute("rx", "2");
}
