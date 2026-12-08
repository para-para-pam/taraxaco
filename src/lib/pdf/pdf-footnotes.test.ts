import { describe, expect, it } from "vitest";
import { mockLocalPdfFonts } from "@/testing/local-pdf-fonts";
import { openSyntaxPdf, syntaxSettings } from "@/testing/pdf-syntax-harness";

mockLocalPdfFonts();

describe("Markdown syntax / generated PDF footnotes", () => {
  it(
    "P05 footnote is linked at the reference page bottom without body overlap",
    testP05FootnoteIsLinkedAtTheReferencePageBottomWithoutBodyOverlap,
  );

  it(
    "P06 footnote reservation moves a near-boundary reference and its note together",
    testP06FootnoteReservationMovesANearBoundaryReferenceAndItsNoteTogether,
  );

  it(
    "P07 repeated references print the note once on each referencing page",
    testP07RepeatedReferencesPrintTheNoteOnceOnEachReferencingPage,
  );

  it(
    "P08 oversized footnote continues across pages without losing lines",
    testP08OversizedFootnoteContinuesAcrossPagesWithoutLosingLines,
  );
});

async function testP05FootnoteIsLinkedAtTheReferencePageBottomWithoutBodyOverlap() {
  const result = await openSyntaxPdf(
    "BodySentinel[^n].\n\nFollowing body paragraph.\n\n[^n]: NoteSentinel stays on this page.",
  );
  try {
    const page = result.pages.find((page) => page.text.includes("BodySentinel"))!;
    const note = page.items.find((item) => item.str.includes("NoteSentinel"));
    const body = page.items.find((item) => item.str.includes("BodySentinel"))!;
    expect(note, "note text must appear on the reference page").toBeDefined();
    const height = page.height;
    expect(note!.y, "note must sit in the bottom quarter of the page").toBeLessThan(height * 0.25);
    expect(note!.y).toBeGreaterThanOrEqual((syntaxSettings.margins.bottom * 72) / 25.4);
    expect(note!.y + note!.height).toBeLessThan(body.y - body.height);
    const internalLinks = page.annotations.filter((annotation) => annotation.dest);
    expect(page.text).not.toMatch(/\bBack\b/);
    expect(internalLinks, "one forward reference annotation").toHaveLength(1);
    for (const link of internalLinks) {
      const destination =
        typeof link.dest === "string" ? result.pdf.destinations.get(link.dest) : link.dest;
      expect(destination).toBeTruthy();
    }
  } finally {
    await result.destroy();
  }
}

async function testP06FootnoteReservationMovesANearBoundaryReferenceAndItsNoteTogether() {
  const lines = Array.from(
    { length: 46 },
    (_, index) => `BodyLine${String(index + 1).padStart(2, "0")}`,
  ).join("  \n");
  const noteText = Array.from(
    { length: 10 },
    (_, index) => `NoteLine${String(index + 1).padStart(2, "0")}`,
  ).join("  \n    ");
  const result = await openSyntaxPdf(`${lines}  \nBoundaryReference[^n].\n\n[^n]: ${noteText}`, {
    styles: { ...syntaxSettings.styles, paragraphSize: 16 },
  });
  try {
    const referencePage = result.pages.find((page) => page.text.includes("BoundaryReference"));
    expect(referencePage).toBeDefined();
    for (let index = 1; index <= 10; index++)
      expect(referencePage!.text).toContain(`NoteLine${String(index).padStart(2, "0")}`);
    const body = referencePage!.items.filter((item) => /BodyLine|BoundaryReference/.test(item.str));
    const notes = referencePage!.items.filter((item) => item.str.includes("NoteLine"));
    expect(Math.max(...notes.map((item) => item.y + item.height))).toBeLessThan(
      Math.min(...body.map((item) => item.y - item.height)),
    );
    expect(
      Math.min(...notes.map((item) => item.y)),
      "reserved footnote area must end near the bottom margin",
    ).toBeLessThan((syntaxSettings.margins.bottom * 72) / 25.4 + 24);
    expect(
      referencePage!.annotations.filter((annotation) => annotation.dest).length,
      "reference must link to the note",
    ).toBe(1);
    const text = result.pages.map((page) => page.text).join(" ");
    for (let index = 1; index <= 46; index++)
      expect(text).toContain(`BodyLine${String(index).padStart(2, "0")}`);
  } finally {
    await result.destroy();
  }
}

async function testP07RepeatedReferencesPrintTheNoteOnceOnEachReferencingPage() {
  const filler = Array.from({ length: 100 }, (_, index) => `Filler${index}  \n`).join("");
  const result = await openSyntaxPdf(
    `FirstReference[^n].\n\n${filler}\n\nLastReference[^n].\n\n[^n]: SharedNoteSentinel.`,
  );
  try {
    const first = result.pages.findIndex((page) => page.text.includes("FirstReference"));
    const last = result.pages.findIndex((page) => page.text.includes("LastReference"));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(last).toBeGreaterThan(first);
    for (const index of [first, last]) {
      expect(
        result.pages[index]!.text.match(/SharedNoteSentinel/g) ?? [],
        "shared note must appear once on each reference page",
      ).toHaveLength(1);
      const links = result.pages[index]!.annotations.filter((annotation) => annotation.dest);
      expect(links).toHaveLength(1);
    }
    const destinations = result.pdf.destinations;
    expect(destinations.size).toBeGreaterThanOrEqual(3);
  } finally {
    await result.destroy();
  }
}

async function testP08OversizedFootnoteContinuesAcrossPagesWithoutLosingLines() {
  const noteLines = Array.from(
    { length: 100 },
    (_, index) => `LongNote${String(index + 1).padStart(3, "0")}`,
  );
  const result = await openSyntaxPdf(`LongReference[^n].\n\n[^n]: ${noteLines.join("  \n    ")}`);
  try {
    const referencePage = result.pages.findIndex((page) => page.text.includes("LongReference"));
    expect(result.pages[referencePage]!.text).toContain("LongNote001");
    expect(
      result.pages[referencePage]!.annotations.filter((annotation) => annotation.dest).length,
      "long footnote must have a forward reference link",
    ).toBe(1);
    const notePages = result.pages.filter((page) => page.text.includes("LongNote"));
    expect(notePages.length).toBeGreaterThan(1);
    const text = result.pages.map((page) => page.text).join(" ");
    let previous = -1;
    for (const line of noteLines) {
      expect(text.match(new RegExp(line, "g")), line).toHaveLength(1);
      const index = text.indexOf(line);
      expect(index).toBeGreaterThan(previous);
      previous = index;
    }
    for (const page of notePages) {
      const height = page.height;
      for (const item of page.items.filter((item) => item.str.includes("LongNote"))) {
        expect(item.y).toBeGreaterThanOrEqual((syntaxSettings.margins.bottom * 72) / 25.4);
        expect(item.y + item.height).toBeLessThanOrEqual(
          height - (syntaxSettings.margins.top * 72) / 25.4 + 2,
        );
      }
    }
  } finally {
    await result.destroy();
  }
}
