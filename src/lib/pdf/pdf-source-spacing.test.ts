import { appConfig } from "@/config/app-config";
import { describe, expect, it } from "vitest";
import { settings } from "@/testing/pdf-definition-harness";
import { markdownToPdfDefinition } from "./markdown-to-pdf-definition";

describe("PDF source whitespace", () => {
  registerPreservesAdditionalBlankLinesInJTests();

  it(
    "scales extra blank lines with the paragraph font size",
    testScalesExtraBlankLinesWithTheParagraphFontSize,
  );

  it(
    "does not treat ignored HTML content as blank lines",
    testDoesNotTreatIgnoredHTMLContentAsBlankLines,
  );

  it(
    "preserves heading margins in spaced list items",
    testPreservesHeadingMarginsInSpacedListItems,
  );

  it(
    "keeps heading typography when extra blank lines precede a heading",
    testKeepsHeadingTypographyWhenExtraBlankLinesPrecedeAHeading,
  );

  it(
    "preserves extra blank lines inside a blockquote",
    testPreservesExtraBlankLinesInsideABlockquote,
  );

  it(
    "preserves extra blank lines between list items",
    testPreservesExtraBlankLinesBetweenListItems,
  );

  it(
    "preserves extra blank lines between paragraphs within one list item",
    testPreservesExtraBlankLinesBetweenParagraphsWithinOneListItem,
  );

  it(
    "keeps code blank lines in the code and ignores document edge whitespace",
    testKeepsCodeBlankLinesInTheCodeAndIgnoresDocumentEdgeWhitespace,
  );
});

async function testScalesExtraBlankLinesWithTheParagraphFontSize() {
  const definition = await markdownToPdfDefinition({
    ...settings,
    styles: { ...appConfig.document.defaults.styles, paragraphSize: 20 },
    markdown: "First\n\n\nSecond",
  });
  expect(definition.content).toMatchObject([{}, { margin: [0, 21.75, 0, 9] }]);
}

async function testDoesNotTreatIgnoredHTMLContentAsBlankLines() {
  const definition = await markdownToPdfDefinition({
    ...settings,
    markdown: "First\n\n<script>\n\n\nalert('unsafe')\n</script>\n\nSecond",
  });
  expect(definition.content).toMatchObject([
    { text: ["First"] },
    { text: ["Second"], margin: [0, 0, 0, 9] },
  ]);
}

async function testPreservesHeadingMarginsInSpacedListItems() {
  const definition = await markdownToPdfDefinition({
    ...settings,
    markdown: "- # First\n\n\n- ## Second",
  });
  expect(definition.content).toMatchObject([
    {
      stack: [{ style: "h1" }, { style: "h2", margin: [0, expect.closeTo(30.9), 0, 4.5] }],
    },
  ]);
}

async function testKeepsHeadingTypographyWhenExtraBlankLinesPrecedeAHeading() {
  const definition = await markdownToPdfDefinition({
    ...settings,
    markdown: "First\n\n\n## Heading",
  });
  expect(definition.content).toMatchObject([
    {},
    { text: ["Heading"], style: "h2", margin: [0, expect.closeTo(30.9), 0, 4.5] },
  ]);
}

async function testPreservesExtraBlankLinesInsideABlockquote() {
  const definition = await markdownToPdfDefinition({
    ...settings,
    markdown: "> First\n>\n>\n> Second",
  });
  expect(definition.content).toMatchObject([
    {
      table: {
        body: [
          [
            {},
            {
              stack: [
                { text: ["First"] },
                { text: ["Second"], margin: [0, expect.closeTo(17.4), 0, 0] },
              ],
            },
          ],
        ],
      },
    },
  ]);
}

async function testPreservesExtraBlankLinesBetweenListItems() {
  const definition = await markdownToPdfDefinition({
    ...settings,
    markdown: "- First\n\n\n- Second",
  });
  expect(definition.content).toMatchObject([
    {
      stack: [
        { text: ["• ", "First"] },
        { text: ["• ", "Second"], margin: [0, expect.closeTo(17.4), 0, 0] },
      ],
    },
  ]);
}

async function testPreservesExtraBlankLinesBetweenParagraphsWithinOneListItem() {
  const definition = await markdownToPdfDefinition({
    ...settings,
    markdown: "- First\n\n\n  Second",
  });
  expect(definition.content).toMatchObject([
    {
      stack: [
        {
          stack: [
            { text: ["• ", "First"] },
            { text: ["Second"], margin: [0, expect.closeTo(17.4), 0, 0] },
          ],
        },
      ],
    },
  ]);
}

async function testKeepsCodeBlankLinesInTheCodeAndIgnoresDocumentEdgeWhitespace() {
  const definition = await markdownToPdfDefinition({
    ...settings,
    markdown: "\n\n```txt\na\n\n\nb\n```\n\nEnd\n\n\n",
  });
  expect(definition.content).toMatchObject([
    { table: { body: [[{ text: "a\n\n\nb" }]] }, margin: [0, 0, 0, 9] },
    { text: ["End"], margin: [0, 0, 0, 9] },
  ]);
}

function registerPreservesAdditionalBlankLinesInJTests() {
  it.each([
    ["First\n\nSecond", 0],
    ["First\n\n\nSecond", 17.4],
    ["First\n\n\n\nSecond", 34.8],
    ["First\r\n \t\r\n \r\nSecond", 17.4],
  ])("preserves additional blank lines in %j", async (markdown, extraSpace) => {
    const definition = await markdownToPdfDefinition({ ...settings, markdown });
    expect(definition.content).toMatchObject([
      { text: ["First"], margin: [0, 0, 0, 9] },
      { text: ["Second"], margin: [0, expect.closeTo(extraSpace), 0, 9] },
    ]);
  });
}
