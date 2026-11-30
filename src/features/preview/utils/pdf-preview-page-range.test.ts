import { expect, it } from "vitest";
import { getPreviewPageRange } from "./pdf-preview-page-range";

it("keeps nearby pages mounted at the beginning, middle, and end", () => {
  expect(getPreviewPageRange(100, 1000, 16, 0, 900, 2)).toEqual({ start: 0, end: 3 });
  expect(getPreviewPageRange(100, 1000, 16, 10160, 900, 2)).toEqual({ start: 8, end: 13 });
  expect(getPreviewPageRange(100, 1000, 16, 101000, 900, 2)).toEqual({ start: 97, end: 100 });
});

it("handles empty documents, zoomed pages, and a host below the viewport", () => {
  expect(getPreviewPageRange(0, 1000, 16, 0, 900, 2)).toEqual({ start: 0, end: 0 });
  expect(getPreviewPageRange(100, 500, 8, 5080, 900, 2)).toEqual({ start: 8, end: 14 });
  expect(getPreviewPageRange(100, 1000, 16, -100, 900, 2)).toEqual({ start: 0, end: 3 });
});
