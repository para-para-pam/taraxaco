import type { Content, ContentText, TDocumentDefinitions } from "pdfmake/interfaces";
import { loadPdfFonts } from "./pdf-font-loader";
import {
  measure,
  contents,
  reference,
  type LayoutPage,
  type Reference,
} from "./pdf-measured-layout";
import { partFrom, splitPart, type NotePart } from "./pdf-footnote-parts";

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
  const reserve = footnoteReservation(noteParts, maxNoteHeight, gap);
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
    const onPage = pageReferences(page);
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

function pageReferences(page: LayoutPage | undefined) {
  const references =
    page?.items.flatMap((entry) =>
      entry.type === "line" ? entry.item.inlines.flatMap((inline) => reference(inline) ?? []) : [],
    ) ?? [];
  const onPage = new Map<number, Reference[]>();
  for (const ref of references) {
    const list = onPage.get(ref.number) ?? [];
    list.push(ref);
    onPage.set(ref.number, list);
  }

  return onPage;
}

function footnoteReservation(
  noteParts: Map<number, NotePart[]>,
  maxNoteHeight: number,
  gap: number,
) {
  const firstPartsHeight = [...noteParts.values()].reduce(
    (sum, parts) => sum + (parts[0]?.height ?? 0) + gap,
    0,
  );
  const largestPart = Math.max(...[...noteParts.values()].flat().map((part) => part.height + gap));
  return Math.min(maxNoteHeight, Math.max(firstPartsHeight, largestPart)) + gap;
}
