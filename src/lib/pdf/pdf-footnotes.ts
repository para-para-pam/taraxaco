import pdfMake from "pdfmake/build/pdfmake";
import type { CanvasElement, Content, ContentText, TDocumentDefinitions } from "pdfmake/interfaces";
import { loadPdfFonts } from "./pdf-font-loader";
import { SYMBOL_FONT } from "./pdf-symbol-font";
import { IMAGE_PLACEHOLDER_DATA_URL } from "@/lib/document/image-placeholder";

interface Geometry {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}
interface Note {
  number: number;
  content: Content[];
}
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
type LayoutItem =
  | { type: "line"; item: LayoutLine }
  | { type: "vector"; item: CanvasElement }
  | { type: "image"; item: { x: number; y: number; _width: number; _height: number } };
interface LayoutPage {
  items: LayoutItem[];
}
interface LayoutStream {
  _pdfMakePages: LayoutPage[];
}

/** pdfmake 0.3 exposes measured pages on its output stream. Keep that integration
 * here: the rest of the app consumes only ordinary document definitions. Actual
 * PDF tests cover positions, fonts, annotations, images and continuation pages.
 */
async function measure(definition: TDocumentDefinitions): Promise<LayoutPage[]> {
  const output = pdfMake.createPdf(clone(definition));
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

function bounds(entry: LayoutItem) {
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
interface Reference {
  number: number;
  occurrence: number;
  target: string;
  source: string;
}
function reference(inline: Inline): Reference | undefined {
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
function contents(items: LayoutItem[], dy = 0, pageIndex?: number): Content[] {
  return items.flatMap((entry): Content[] => {
    if (entry.type === "vector")
      return [{ canvas: [shiftVector(entry.item, dy)], absolutePosition: { x: 0, y: 0 } }];
    if (entry.type === "image")
      return [
        {
          image: IMAGE_PLACEHOLDER_DATA_URL,
          width: entry.item._width,
          height: entry.item._height,
          absolutePosition: { x: entry.item.x, y: entry.item.y + dy },
        },
      ];
    const line = entry.item;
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
  });
}

interface NotePart {
  items: LayoutItem[];
  top: number;
  height: number;
}

function partFrom(items: LayoutItem[]): NotePart {
  const ranges = items.map(bounds);
  const top = Math.min(...ranges.map((range) => range.top));
  return { items, top, height: Math.max(...ranges.map((range) => range.bottom)) - top };
}

/** Split only between measured lines/images. Clip table/quote backgrounds and
 * borders at that boundary, so several long notes can begin on the same page.
 */
function splitPart(part: NotePart, available: number): [NotePart, NotePart?] {
  if (part.height <= available) return [part];
  const endings = part.items
    .filter((item) => item.type !== "vector")
    .map((item) => bounds(item).bottom);
  const fitting = endings.filter((end) => end <= part.top + available);
  const cut = fitting.length > 0 ? Math.max(...fitting) : Math.min(...endings);
  if (!Number.isFinite(cut)) return [part];
  return splitMeasuredItems(part.items, cut);
}

function splitMeasuredItems(items: LayoutItem[], cut: number): [NotePart, NotePart?] {
  const taken: LayoutItem[] = [];
  const remaining: LayoutItem[] = [];
  for (const entry of items) {
    const range = bounds(entry);
    if (range.bottom <= cut + 0.001) taken.push(entry);
    else if (range.top >= cut - 0.001) remaining.push(entry);
    else {
      const split = splitCrossingVector(entry, cut);
      if (split) {
        taken.push(split[0]);
        remaining.push(split[1]);
      } else remaining.push(entry);
    }
  }
  return [partFrom(taken), remaining.length > 0 ? partFrom(remaining) : undefined];
}

export async function composeFootnotes(
  definition: TDocumentDefinitions,
  notes: Note[],
  geometry: Geometry,
): Promise<TDocumentDefinitions> {
  await loadPdfFonts(definition, notes);
  const { height, left, right, top, bottom } = geometry;
  const gap = 6;
  const maxNoteHeight = (height - top - bottom) * 0.45;
  const noteParts = await measureFootnotes(definition, notes, geometry, maxNoteHeight);
  const firstPartsHeight = [...noteParts.values()].reduce(
    (sum, parts) => sum + (parts[0]?.height ?? 0) + gap,
    0,
  );
  const largestPart = Math.max(...[...noteParts.values()].flat().map((part) => part.height + gap));
  const reserve = Math.min(maxNoteHeight, Math.max(firstPartsHeight, largestPart)) + gap;
  const body = await measure({
    ...definition,
    background: undefined,
    footer: undefined,
    header: undefined,
    pageMargins: [left, top, right, bottom + reserve],
  });
  const pending: PendingNote[] = [];
  const pageContents: Content[] = [];
  for (let pageIndex = 0; pageIndex < body.length || pending.length > 0; pageIndex++) {
    const page = body[pageIndex];
    const references =
      page?.items.flatMap((entry) =>
        entry.type === "line"
          ? entry.item.inlines.flatMap((inline) => reference(inline) ?? [])
          : [],
      ) ?? [];
    const onPage = new Map<number, Reference[]>();
    for (const ref of references) {
      const list = onPage.get(ref.number) ?? [];
      list.push(ref);
      onPage.set(ref.number, list);
    }
    // New notes must start on their reference page. Share space fairly with
    // continuations rather than letting one oversized note delay all others.
    pending.unshift(
      ...[...onPage].map(([number, references]) => ({
        number,
        parts: [...noteParts.get(number)!],
        references,
        origin: pageIndex,
        first: true,
      })),
    );
    const { placed, used } = scheduleFootnotes(pending, reserve, gap);
    const result = renderFootnotePage(page, pageIndex, placed, used, definition, geometry, gap);
    pageContents.push({ stack: result, pageBreak: pageIndex > 0 ? "before" : undefined });
  }
  return { ...definition, content: pageContents };
}

async function measureFootnotes(
  definition: TDocumentDefinitions,
  notes: Note[],
  { width, left, right }: Geometry,
  maxNoteHeight: number,
) {
  const noteParts = new Map<number, NotePart[]>();
  // Measure all notes in one pass, avoiding a separate font parse/PDF per note.
  // Each starts on a short measurement page and naturally continues as needed.
  for (const note of notes) noteParts.set(note.number, []);
  const measuredNotes = await measure({
    ...definition,
    background: undefined,
    footer: undefined,
    header: undefined,
    pageBreakBefore: undefined,
    pageSize: { width, height: maxNoteHeight },
    // This measurement page is deliberately short; landscape prevents pdfmake
    // from swapping its width/height and measuring notes at a narrower width.
    pageOrientation: "landscape",
    pageMargins: [left, 0, right, 2],
    defaultStyle: {
      ...definition.defaultStyle,
      fontSize: (definition.defaultStyle?.fontSize ?? 12) * 0.85,
    },
    content: notes.map((note, index) => ({
      pageBreak: index > 0 ? "before" : undefined,
      columns: [
        { width: 16, text: `${note.number}.`, id: `footnote-measure-${note.number}` },
        { width: "*", stack: note.content },
      ],
    })),
  });
  collectMeasuredNotes(measuredNotes, noteParts);

  return noteParts;
}

interface PendingNote {
  number: number;
  parts: NotePart[];
  references: Reference[];
  origin: number;
  first: boolean;
}
type PlacedNote = Omit<PendingNote, "parts"> & { part: NotePart };

function scheduleFootnotes(pending: PendingNote[], reserve: number, gap: number) {
  const placed: PlacedNote[] = [];
  let used = 0;
  const scheduled = pending.splice(0);
  for (const [index, next] of scheduled.entries()) {
    const allowance = Math.max(1, (reserve - used) / (scheduled.length - index) - gap);
    const [part, rest] = splitPart(next.parts.shift()!, allowance);
    placed.push({ ...next, part });
    used += part.height + gap;
    if (rest) next.parts.unshift(rest);
    if (next.parts.length > 0) pending.push({ ...next, first: false });
  }

  return { placed, used };
}

function renderFootnotePage(
  page: LayoutPage | undefined,
  pageIndex: number,
  placed: PlacedNote[],
  used: number,
  definition: TDocumentDefinitions,
  { width, height, left, right, bottom }: Geometry,
  gap: number,
) {
  const result = page ? contents(page.items, 0, pageIndex) : [];
  let y = height - bottom - used;
  if (placed.length > 0) {
    result.push({
      canvas: [
        {
          type: "line",
          x1: left,
          x2: left + Math.min(100, width - left - right),
          y1: y - 4,
          y2: y - 4,
          lineWidth: 0.5,
          lineColor: definition.defaultStyle?.color as string,
        },
      ],
      absolutePosition: { x: 0, y: 0 },
    });
  }
  for (const item of placed) {
    const noteContent = contents(item.part.items, y - item.part.top);
    const firstText = noteContent.find(
      (node) => typeof node === "object" && node !== null && "text" in node,
    ) as (ContentText & { id?: string }) | undefined;
    if (firstText && item.first) firstText.id = `footnote-${item.number}-page-${item.origin}`;
    result.push(...noteContent);
    y += item.part.height + gap;
  }

  return result;
}

function collectMeasuredNotes(measuredNotes: LayoutPage[], noteParts: Map<number, NotePart[]>) {
  let measuredNote: number | undefined;
  for (const page of measuredNotes) {
    if (page.items.length === 0) continue;
    const label = page.items.find(
      (entry) => entry.type === "line" && entry.item.id?.startsWith("footnote-measure-"),
    );
    if (label?.type === "line")
      measuredNote = Number(label.item.id!.slice("footnote-measure-".length));
    const parts = measuredNote === undefined ? undefined : noteParts.get(measuredNote);
    if (!parts) throw new Error("Could not identify the measured footnote.");
    parts.push(partFrom(page.items));
  }
}

function splitCrossingVector(entry: LayoutItem, cut: number): [LayoutItem, LayoutItem] | undefined {
  if (entry.type !== "vector") return undefined;
  const vector = entry.item;
  if (vector.type === "rect") {
    return [
      { type: "vector", item: { ...vector, h: cut - vector.y } },
      { type: "vector", item: { ...vector, y: cut, h: vector.y + vector.h - cut } },
    ];
  }
  if (vector.type === "line" && vector.x1 === vector.x2) {
    const range = bounds(entry);
    return [
      { type: "vector", item: { ...vector, y1: range.top, y2: cut } },
      { type: "vector", item: { ...vector, y1: cut, y2: range.bottom } },
    ];
  }
  return undefined;
}
