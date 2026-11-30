import { mockLocalPdfFonts } from "@/testing/local-pdf-fonts";
import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { openSyntaxPdf } from "@/testing/pdf-syntax-harness";

mockLocalPdfFonts();

const longNote = (prefix: string, count: number) =>
  Array.from(
    { length: count },
    (_, index) => `${prefix}${String(index + 1).padStart(3, "0")}`,
  ).join("  \n    ");

it("keeps the demo's first-page notes numbered 1–2 and later notes numbered 3–4", async () => {
  const result = await openSyntaxPdf(readFileSync("docs/demo.md", "utf8"));
  try {
    const firstPage = result.pages[0]!;
    const laterPageIndex = result.pages.findIndex((page) =>
      page.text.includes("Dandelions are the namesake."),
    );
    expect(laterPageIndex).toBeGreaterThan(0);
    const laterPage = result.pages[laterPageIndex]!;
    const labels = (page: typeof firstPage) =>
      page.items.filter((item) => /^\d+\.$/.test(item.str)).map((item) => item.str);
    expect(labels(firstPage)).toEqual(["1.", "2."]);
    expect(labels(laterPage)).toEqual(["3.", "4."]);
    expect(firstPage.text).toContain("This opening note should be numbered one");
    expect(firstPage.text).toContain("This second note should be numbered two");
    expect(laterPage.text).toContain("The preview and the download are the same PDF.");
  } finally {
    await result.destroy();
  }
});

it("numbers distinct footnotes across the document rather than restarting on each page", async () => {
  const filler = Array.from({ length: 80 }, (_, index) => `BodyLine${index}`).join("  \n");
  const result = await openSyntaxPdf(
    `EarlyA[^a] EarlyB[^b].\n\n${filler}\n\nLateC[^c] LateD[^d] LateE[^e].\n\n[^a]: NoteAlpha.\n\n[^b]: NoteBeta.\n\n[^c]: NoteGamma.\n\n[^d]: NoteDelta.\n\n[^e]: NoteEpsilon.`,
  );
  try {
    const earlyPage = result.pages.findIndex((page) => page.text.includes("EarlyA"));
    const latePage = result.pages.findIndex((page) => page.text.includes("LateC"));
    expect(earlyPage).toBe(0);
    expect(latePage).toBeGreaterThanOrEqual(2);
    const numbers = (pageIndex: number, pattern: RegExp) =>
      result.pages[pageIndex]!.items.filter((item) => pattern.test(item.str)).map(
        (item) => item.str,
      );
    expect(numbers(earlyPage, /^\d+$/)).toEqual(["1", "2"]);
    expect(numbers(latePage, /^\d+$/)).toEqual(["3", "4", "5"]);
    expect(numbers(earlyPage, /^\d+\.$/)).toEqual(["1.", "2."]);
    expect(numbers(latePage, /^\d+\.$/)).toEqual(["3.", "4.", "5."]);
    expect(result.pages[earlyPage]!.text).toContain("NoteAlpha.");
    expect(result.pages[earlyPage]!.text).toContain("NoteBeta.");
    for (const text of ["NoteGamma.", "NoteDelta.", "NoteEpsilon."])
      expect(result.pages[latePage]!.text).toContain(text);
  } finally {
    await result.destroy();
  }
});

it("starts multiple long footnotes on their shared reference page", async () => {
  const result = await openSyntaxPdf(
    `FirstRef[^a] SecondRef[^b].\n\n[^a]: ${longNote("ANoteLine", 40)}\n\n[^b]: ${longNote("BNoteLine", 40)}`,
  );
  try {
    const page = result.pages.find((page) => page.text.includes("FirstRef"))!;
    expect(page.text).toContain("ANoteLine001");
    expect(page.text).toContain("BNoteLine001");
    const output = result.pages.map((page) => page.text).join(" ");
    expect(output).toContain("ANoteLine040");
    expect(output).toContain("BNoteLine040");
  } finally {
    await result.destroy();
  }
});

it("starts a new reference-page note while an older note continues", async () => {
  const filler = Array.from({ length: 40 }, (_, index) => `Body${index}`).join("  \n");
  const result = await openSyntaxPdf(
    `FirstRef[^a].\n\n${filler}\n\nLaterRef[^b].\n\n[^a]: ${longNote("ANoteLine", 100)}\n\n[^b]: BNoteStart.`,
  );
  try {
    const first = result.pages.findIndex((page) => page.text.includes("FirstRef"));
    const later = result.pages.findIndex((page) => page.text.includes("LaterRef"));
    expect(later).toBeGreaterThan(first);
    expect(result.pages[later]!.text).toContain("BNoteStart");
    expect(result.pages.map((page) => page.text).join(" ")).toContain("ANoteLine100");
  } finally {
    await result.destroy();
  }
});
