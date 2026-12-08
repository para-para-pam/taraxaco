import { describe, expect, it } from "vitest";
import { renderPdfPages, renderPdfText } from "@/testing/pdf-definition-harness";
import { mapInBatches } from "@/testing/map-in-batches";

function expectLinesInOrder(renderedLines: string[], sourceLines: string[]) {
  const renderedText = renderedLines.join("");
  let nextIndex = 0;
  for (const line of sourceLines) {
    const lineIndex = renderedText.indexOf(line, nextIndex);
    expect(
      lineIndex,
      `Expected PDF text to contain ${line} in source order`,
    ).toBeGreaterThanOrEqual(0);
    nextIndex = lineIndex + line.length;
  }
}

describe("Generated PDF content preservation", () => {
  it(
    "generates a PDF when explicit heading suffixes collide with duplicate headings",
    testGeneratesAPDFWhenExplicitHeadingSuffixesCollideWithDuplicateHeadings,
  );

  it(
    "keeps every line in the generated PDF when a code block spans pages",
    testKeepsEveryLineInTheGeneratedPDFWhenACodeBlockSpansPages,
  );

  it(
    "writes external and internal reference links into PDF annotations",
    testWritesExternalAndInternalReferenceLinksIntoPDFAnnotations,
  );

  it(
    "keeps every line from a code block that spans pages",
    testKeepsEveryLineFromACodeBlockThatSpansPages,
  );

  it(
    "keeps every line from a list item that spans pages",
    testKeepsEveryLineFromAListItemThatSpansPages,
  );
});

async function testGeneratesAPDFWhenExplicitHeadingSuffixesCollideWithDuplicateHeadings() {
  const { pdf, destroy } = await renderPdfPages("# Foo\n\n# Foo\n\n# Foo-1\n\n[jump](#foo-1-1)");
  try {
    expect(pdf.destinations.has("heading-foo-1-1")).toBe(true);
    const annotations = await pdf.readPage(1).then((page) => page.annotations);
    expect(annotations.some((annotation) => annotation.dest === "heading-foo-1-1")).toBe(true);
  } finally {
    await destroy();
  }
}

async function testKeepsEveryLineInTheGeneratedPDFWhenACodeBlockSpansPages() {
  const sourceLines = Array.from(
    { length: 150 },
    (_, index) => `generated-pdf-line-${String(index).padStart(3, "0")}`,
  );
  const markdown = "```text\n" + sourceLines.join("\n") + "\n```";
  const { pages, destroy } = await renderPdfPages(markdown);
  try {
    const text = pages.flat().join(" ");

    expect(pages.length).toBeGreaterThan(1);
    let previousIndex = -1;
    for (const line of sourceLines) {
      const index = text.indexOf(line);
      expect(index, `Expected generated PDF to contain ${line}`).toBeGreaterThan(previousIndex);
      previousIndex = index;
    }
  } finally {
    await destroy();
  }
}

async function testWritesExternalAndInternalReferenceLinksIntoPDFAnnotations() {
  const { pdf, destroy } = await renderPdfPages(
    "[external][ref] and [section][]\n\n# Section\n\n[ref]: https://example.com/reference\n[section]: #section",
  );
  try {
    const annotations = await mapInBatches(
      Array.from({ length: pdf.pageCount }, (_, index) => index + 1),
      2,
      async (pageNumber) =>
        (await pdf.readPage(pageNumber)).annotations.filter(
          (annotation) => annotation.subtype === "Link",
        ),
    );
    const links = annotations.flat();

    expect(links.some((annotation) => annotation.url === "https://example.com/reference")).toBe(
      true,
    );
    expect(links.some((annotation) => annotation.dest === "heading-section")).toBe(true);
  } finally {
    await destroy();
  }
}

async function testKeepsEveryLineFromACodeBlockThatSpansPages() {
  const sourceLines = Array.from(
    { length: 150 },
    (_, index) => `code-line-${String(index).padStart(3, "0")}-end`,
  );
  const markdown = `\`\`\`text\n${sourceLines.join("\n")}\n\`\`\``;

  const renderedLines = await renderPdfText(markdown);

  expectLinesInOrder(renderedLines, sourceLines);
}

async function testKeepsEveryLineFromAListItemThatSpansPages() {
  const sourceLines = Array.from(
    { length: 150 },
    (_, index) => `list-line-${String(index).padStart(3, "0")}-end`,
  );
  const markdown = `- ${sourceLines.join("  \n  ")}`;

  const renderedLines = await renderPdfText(markdown);

  expectLinesInOrder(renderedLines, sourceLines);
}
