import { describe, expect, it } from "vitest";
import { getPaperDimensionsMm } from "@/lib/paper";

describe("getPaperDimensionsMm", () => {
  it("returns A4 and Letter sizes in millimetres", () => {
    expect(getPaperDimensionsMm("a4", "portrait")).toEqual({
      widthMm: 210,
      heightMm: 297,
    });
    expect(getPaperDimensionsMm("a4", "landscape")).toEqual({
      widthMm: 297,
      heightMm: 210,
    });
    expect(getPaperDimensionsMm("letter", "portrait")).toEqual({
      widthMm: 215.9,
      heightMm: 279.4,
    });
    expect(getPaperDimensionsMm("letter", "landscape")).toEqual({
      widthMm: 279.4,
      heightMm: 215.9,
    });
  });
});
