import { bounds, type LayoutItem } from "./pdf-measured-layout";

export interface NotePart {
  items: LayoutItem[];
  top: number;
  height: number;
}

export function partFrom(items: LayoutItem[]): NotePart {
  const ranges = items.map(bounds);
  const top = Math.min(...ranges.map((range) => range.top));
  return { items, top, height: Math.max(...ranges.map((range) => range.bottom)) - top };
}

/** Split only between measured lines/images. Clip table/quote backgrounds and
 * borders at that boundary, so several long notes can begin on the same page.
 */
export function splitPart(part: NotePart, available: number): [NotePart, NotePart?] {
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
