import pdfMake from "pdfmake/build/pdfmake";
import type { CanvasElement, Content, ContentText, TDocumentDefinitions } from "pdfmake/interfaces";
import { SYMBOL_FONT } from "./pdf-symbol-font";

interface Inline {
  text: string;
  x: number;
  width: number;
  height: number;
  fontSize: number;
  font: { name: string; ascender: number };
  color?: string;
  decoration?: ContentText["decoration"];
  decorationThickness?: number;
  link?: string;
  linkToDestination?: string;
  characterSpacing?: number;
  sup?: boolean;
  sub?: boolean;
}
interface LayoutLine {
  x: number;
  y: number;
  id?: string;
  inlines: Inline[];
  getHeight(): number;
  getAscenderHeight(): number;
}
export type LayoutItem =
  | { type: "line"; item: LayoutLine }
  | { type: "vector"; item: CanvasElement }
  | {
      type: "image";
      item: { image: string; x: number; y: number; _width: number; _height: number };
    };
export interface LayoutPage {
  items: LayoutItem[];
}
interface LayoutStream {
  _pdfMakePages: LayoutPage[];
}

function resolvePageImages(page: LayoutPage, images: NonNullable<TDocumentDefinitions["images"]>) {
  for (const entry of page.items) {
    if (entry.type !== "image") continue;
    // pdfmake 0.3.16 retains inline data URLs instead of assigning dictionary keys.
    const source = images[entry.item.image] ?? entry.item.image;
    if (typeof source !== "string" || !source.startsWith("data:image/"))
      throw new Error("Measured PDF image is unavailable.");
    entry.item.image = source;
  }
}

/** pdfmake 0.3 exposes measured pages on its output stream. Keep that integration
 * here: the rest of the app consumes only ordinary document definitions. Actual
 * PDF tests cover positions, fonts, annotations, images and continuation pages.
 */
export async function measure(definition: TDocumentDefinitions): Promise<LayoutPage[]> {
  const measuredDefinition = clone(definition);
  measuredDefinition.images = { ...measuredDefinition.images };
  const output = pdfMake.createPdf(measuredDefinition);
  const stream = (await output.getStream()) as unknown as LayoutStream;
  if (!Array.isArray(stream._pdfMakePages))
    throw new Error("PDF layout measurements are unavailable.");
  const pages = stream._pdfMakePages;
  for (const page of pages) {
    if (
      !Array.isArray(page.items) ||
      page.items.some((entry) => !["line", "vector", "image"].includes(entry.type))
    ) {
      throw new Error("Unsupported measured PDF element.");
    }
  }
  for (const page of pages) {
    resolvePageImages(page, measuredDefinition.images);
  }
  // Consume/end the stream so each measurement releases its PDF resources.
  await output.getBuffer();
  return pages;
}

function clone<T>(value: T): T {
  if (Array.isArray(value)) return value.map(clone) as T;
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, clone(child)]),
    ) as T;
  return value;
}

function fontStyle(name: string) {
  const font = name.startsWith("LiberationMono")
    ? "LiberationMono"
    : name.startsWith("LiberationSerif")
      ? "LiberationSerif"
      : name.startsWith("TaraxacoSymbols")
        ? SYMBOL_FONT
        : "Roboto";
  return { font, bold: /bold|medium/i.test(name), italics: /italic|oblique/i.test(name) };
}

function vectorBounds(vector: CanvasElement): { top: number; bottom: number } {
  switch (vector.type) {
    case "line":
      return { top: Math.min(vector.y1, vector.y2), bottom: Math.max(vector.y1, vector.y2) };
    case "rect":
      return { top: vector.y, bottom: vector.y + vector.h };
    case "ellipse":
      return {
        top: vector.y - (vector.r2 ?? vector.r1),
        bottom: vector.y + (vector.r2 ?? vector.r1),
      };
    case "polyline":
      return {
        top: Math.min(...vector.points.map((point) => point.y)),
        bottom: Math.max(...vector.points.map((point) => point.y)),
      };
  }
}

export function bounds(entry: LayoutItem) {
  if (entry.type === "vector") return vectorBounds(entry.item);
  const { item } = entry;
  return {
    top: item.y,
    bottom: item.y + (entry.type === "line" ? entry.item.getHeight() : entry.item._height),
  };
}

function shiftVector(vector: CanvasElement, dy: number): CanvasElement {
  switch (vector.type) {
    case "line":
      return { ...vector, y1: vector.y1 + dy, y2: vector.y2 + dy };
    case "polyline":
      return { ...vector, points: vector.points.map((point) => ({ ...point, y: point.y + dy })) };
    default:
      return { ...vector, y: vector.y + dy };
  }
}

const referencePattern = /^footnote-target-(\d+)-(\d+)$/;
export interface Reference {
  number: number;
  occurrence: number;
  target: string;
  source: string;
}
export function reference(inline: Inline): Reference | undefined {
  const match = referencePattern.exec(inline.linkToDestination ?? "");
  return match
    ? {
        number: Number(match[1]),
        occurrence: Number(match[2]),
        target: inline.linkToDestination!,
        source: `footnote-reference-${match[1]}-${match[2]}`,
      }
    : undefined;
}

/** Re-emit measured drawing primitives at their exact positions. This preserves
 * pdfmake's wrapping, table pagination, borders and font metrics while allowing
 * footnotes to occupy a genuinely reserved area on the same page as a reference.
 */
export function contents(items: LayoutItem[], dy = 0, pageIndex?: number): Content[] {
  return items.flatMap((entry): Content[] => {
    if (entry.type === "vector")
      return [{ canvas: [shiftVector(entry.item, dy)], absolutePosition: { x: 0, y: 0 } }];
    if (entry.type === "image")
      return [
        {
          image: entry.item.image,
          width: entry.item._width,
          height: entry.item._height,
          absolutePosition: { x: entry.item.x, y: entry.item.y + dy },
        },
      ];
    return lineContents(entry.item, dy, pageIndex);
  });
}

function lineContents(line: LayoutLine, dy: number, pageIndex?: number): Content[] {
  return line.inlines.map((inline, index): Content => {
    const ref = reference(inline);
    const verticalShift = inline.sup
      ? -inline.fontSize * 0.75
      : inline.sub
        ? inline.fontSize * 0.35
        : 0;
    return {
      text: inline.text,
      ...fontStyle(inline.font.name),
      fontSize: inline.fontSize,
      color: inline.color,
      decoration: inline.decoration,
      decorationThickness: inline.decorationThickness,
      characterSpacing: inline.characterSpacing,
      link: inline.link,
      linkToDestination:
        ref && pageIndex !== undefined
          ? `footnote-${ref.number}-page-${pageIndex}`
          : inline.linkToDestination,
      id: ref?.source ?? (index === 0 ? line.id : undefined),
      noWrap: true,
      preserveLeadingSpaces: true,
      preserveTrailingSpaces: true,
      absolutePosition: {
        x: line.x + inline.x,
        y:
          line.y +
          dy +
          line.getAscenderHeight() -
          (inline.font.ascender / 1000) * inline.fontSize +
          verticalShift,
      },
      lineHeight: 1,
    };
  });
}
