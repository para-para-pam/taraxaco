import { mockLocalPdfFonts } from "@/testing/local-pdf-fonts";
import { expect, it } from "vitest";
import { openSyntaxPdf } from "@/testing/pdf-syntax-harness";

mockLocalPdfFonts();

const sections =
  "Introduction.\n\n## First section\n\nFirst body.\n\n### Subheading\n\nChild body.\n\n```md\n## Literal code\n```\n\n## Second section\n\nSecond body.";

it("keeps automatic pagination by default", async () => {
  const result = await openSyntaxPdf(sections);
  try {
    expect(result.pages).toHaveLength(1);
    expect(result.pages[0]!.text).toContain("First section");
    expect(result.pages[0]!.text).toContain("Second section");
  } finally {
    await result.destroy();
  }
});

it("starts H2 sections on new pages while subheadings and code stay with their section", async () => {
  const result = await openSyntaxPdf(sections, { startH2OnNewPage: true });
  try {
    expect(result.pages).toHaveLength(3);
    expect(result.pages[0]!.text).toBe("Introduction.");
    expect(result.pages[1]!.text).toMatch(/^First section/);
    for (const text of ["First body.", "Subheading", "Child body.", "## Literal code"])
      expect(result.pages[1]!.text).toContain(text);
    expect(result.pages[2]!.text).toMatch(/^Second section/);
    expect(result.pages[2]!.text).toContain("Second body.");
  } finally {
    await result.destroy();
  }
});

it("does not add a leading blank page when the document begins with H2", async () => {
  const result = await openSyntaxPdf("## First\n\nOne.\n\n## Second\n\nTwo.", {
    startH2OnNewPage: true,
  });
  try {
    expect(result.pages).toHaveLength(2);
    expect(result.pages[0]!.text).toMatch(/^First/);
    expect(result.pages[1]!.text).toMatch(/^Second/);
  } finally {
    await result.destroy();
  }
});

it("does not insert another blank page before an H2 that naturally begins a page", async () => {
  const filler = Array.from({ length: 40 }, (_, index) => `Line${index}`).join("  \n");
  const markdown = `${filler}\n\n## Target\n\nFollowing body.`;
  const automatic = await openSyntaxPdf(markdown);
  const sections = await openSyntaxPdf(markdown, { startH2OnNewPage: true });
  try {
    expect(automatic.pages).toHaveLength(2);
    expect(automatic.pages[1]!.text).toMatch(/^Target/);
    expect(sections.pages).toHaveLength(2);
    expect(sections.pages[1]!.text).toMatch(/^Target/);
    expect(sections.pages.every((page) => page.text.length > 0)).toBe(true);
  } finally {
    await automatic.destroy();
    await sections.destroy();
  }
});

it("lets long sections span pages without losing content", async () => {
  const lines = Array.from(
    { length: 100 },
    (_, index) => `BodyLine${String(index).padStart(3, "0")}`,
  );
  const result = await openSyntaxPdf(
    `## Long section\n\n${lines.join("  \n")}\n\n## Next section\n\nLast body.`,
    { startH2OnNewPage: true },
  );
  try {
    expect(result.pages.length).toBeGreaterThan(3);
    expect(result.pages.at(-1)!.text).toBe("Next section Last body.");
    const output = result.pages.map((page) => page.text).join(" ");
    for (const line of lines) expect(output.match(new RegExp(line, "g")), line).toHaveLength(1);
  } finally {
    await result.destroy();
  }
});

it("applies to setext H2 headings too", async () => {
  const result = await openSyntaxPdf(
    "Introduction.\n\nUnderlined section\n------------------\n\nBody.",
    { startH2OnNewPage: true },
  );
  try {
    expect(result.pages).toHaveLength(2);
    expect(result.pages[1]!.text).toBe("Underlined section Body.");
  } finally {
    await result.destroy();
  }
});

it("keeps section footnotes on their reference pages with document-wide numbering", async () => {
  const result = await openSyntaxPdf(
    "## First\n\nFirst reference[^a].\n\n## Second\n\nSecond reference[^b].\n\n[^a]: First note.\n\n[^b]: Second note.",
    { startH2OnNewPage: true },
  );
  try {
    expect(result.pages).toHaveLength(2);
    expect(result.pages[0]!.text).toMatch(/^First/);
    expect(result.pages[1]!.text).toMatch(/^Second/);
    expect(result.pages[0]!.text).toContain("First note.");
    expect(result.pages[0]!.text).not.toContain("Second note.");
    expect(result.pages[1]!.text).toContain("Second note.");
    const labels = result.pages.map((page) =>
      page.items.filter((item) => /^\d+\.$/.test(item.str)).map((item) => item.str),
    );
    expect(labels).toEqual([["1."], ["2."]]);
  } finally {
    await result.destroy();
  }
});
