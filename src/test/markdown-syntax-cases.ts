/** Hand-authored expectations shared by the PDF and accessible-preview contracts.
 * IDs are stable report keys. No expectations are derived from the parser.
 */
export type SyntaxExpectation =
  | { kind: "heading"; level: number; text: string }
  | { kind: "paragraphs"; texts: string[] }
  | { kind: "breaks"; count: number; text: string }
  | { kind: "rules"; count: number }
  | { kind: "quote"; depth: number; text: string }
  | { kind: "mark"; mark: "em" | "strong" | "both" | "del" | "code"; texts: string[] }
  | { kind: "literal"; text: string }
  | { kind: "list"; ordered: boolean; start: number; texts: string[]; loose?: boolean }
  | { kind: "nestedList" }
  | { kind: "continuation" }
  | { kind: "tasks" }
  | { kind: "codeBlock"; text: string }
  | { kind: "links"; links: Array<{ text: string; url: string }> }
  | { kind: "destination"; heading: string }
  | { kind: "images"; labels: string[] }
  | { kind: "table"; rows: string[][]; align?: Array<"left" | "center" | "right"> }
  | { kind: "safe"; visible: string[]; absent: string[] }
  | { kind: "footnotes"; numbers: string[]; notes: string[]; formatted?: boolean };

interface SyntaxCase {
  id: string;
  name: string;
  markdown: string;
  want: SyntaxExpectation;
}

const syntaxCases: SyntaxCase[] = [
  ...[1, 2, 3, 4, 5, 6].map((level): SyntaxCase => ({
    id: `H0${level}`,
    name: `ATX heading level ${level}`,
    markdown: `${"#".repeat(level)} Heading ${level}`,
    want: { kind: "heading", level, text: `Heading ${level}` },
  })),
  {
    id: "H07",
    name: "setext level one",
    markdown: "Meadow\n======",
    want: { kind: "heading", level: 1, text: "Meadow" },
  },
  {
    id: "H08",
    name: "setext level two",
    markdown: "Meadow\n------",
    want: { kind: "heading", level: 2, text: "Meadow" },
  },
  {
    id: "B01",
    name: "separate paragraphs",
    markdown: "First paragraph.\n\nSecond paragraph.",
    want: { kind: "paragraphs", texts: ["First paragraph.", "Second paragraph."] },
  },
  {
    id: "B02",
    name: "soft break stays in one paragraph",
    markdown: "Soft\ncontinuation",
    want: { kind: "breaks", count: 0, text: "Soft continuation" },
  },
  {
    id: "B03",
    name: "two-space hard break",
    markdown: "First  \nSecond",
    want: { kind: "breaks", count: 1, text: "First Second" },
  },
  {
    id: "B04",
    name: "backslash hard break",
    markdown: "First\\\nSecond",
    want: { kind: "breaks", count: 1, text: "First Second" },
  },
  {
    id: "B05",
    name: "all thematic break delimiters",
    markdown: "---\n\n***\n\n___",
    want: { kind: "rules", count: 3 },
  },
  {
    id: "B06",
    name: "nested blockquotes",
    markdown: "> Outer\n>\n> > Inner",
    want: { kind: "quote", depth: 2, text: "Inner" },
  },
  {
    id: "I01",
    name: "both emphasis delimiters",
    markdown: "*Star* and _Under_",
    want: { kind: "mark", mark: "em", texts: ["Star", "Under"] },
  },
  {
    id: "I02",
    name: "both strong delimiters",
    markdown: "**Star** and __Under__",
    want: { kind: "mark", mark: "strong", texts: ["Star", "Under"] },
  },
  {
    id: "I03",
    name: "combined emphasis and strong",
    markdown: "***Together***",
    want: { kind: "mark", mark: "both", texts: ["Together"] },
  },
  {
    id: "I04",
    name: "GFM strikethrough",
    markdown: "~~Revised~~",
    want: { kind: "mark", mark: "del", texts: ["Revised"] },
  },
  {
    id: "I05",
    name: "code span containing a backtick",
    markdown: '``const tick = "`"``',
    want: { kind: "mark", mark: "code", texts: ['const tick = "`"'] },
  },
  {
    id: "I06",
    name: "escaped syntax remains literal",
    markdown: "\\*plain\\* \\[label\\] \\# text",
    want: { kind: "literal", text: "*plain* [label] # text" },
  },
  {
    id: "I07",
    name: "entities and Unicode",
    markdown: "&amp; &#169; &#x1F33B; Rīga 日本語",
    want: { kind: "literal", text: "& © 🌻 Rīga 日本語" },
  },
  ...["-", "+", "*"].map((marker, index): SyntaxCase => ({
    id: `L0${index + 1}`,
    name: `unordered ${marker} marker`,
    markdown: `${marker} Alpha\n${marker} Beta`,
    want: { kind: "list", ordered: false, start: 1, texts: ["Alpha", "Beta"] },
  })),
  {
    id: "L04",
    name: "ordered list arbitrary start",
    markdown: "57. Alpha\n58. Beta",
    want: { kind: "list", ordered: true, start: 57, texts: ["Alpha", "Beta"] },
  },
  {
    id: "L05",
    name: "ordered parenthesis delimiter",
    markdown: "3) Alpha\n4) Beta",
    want: { kind: "list", ordered: true, start: 3, texts: ["Alpha", "Beta"] },
  },
  {
    id: "L06",
    name: "loose list paragraph spacing",
    markdown: "- Alpha\n\n- Beta",
    want: { kind: "list", ordered: false, start: 1, texts: ["Alpha", "Beta"], loose: true },
  },
  {
    id: "L07",
    name: "mixed nested lists",
    markdown: "- Outer\n  1. Inner\n     - Deep",
    want: { kind: "nestedList" },
  },
  {
    id: "L08",
    name: "continuation paragraph inside list item",
    markdown: "- First\n\n  Continuation",
    want: { kind: "continuation" },
  },
  {
    id: "L09",
    name: "checked and unchecked task items",
    markdown: "- [x] Done\n- [X] Also done\n- [ ] Open",
    want: { kind: "tasks" },
  },
  {
    id: "C01",
    name: "language fence preserves literal syntax and whitespace",
    markdown: "```ts\n  **literal**\n\n    const x = 1;\n```",
    want: { kind: "codeBlock", text: "  **literal**\n\n    const x = 1;" },
  },
  {
    id: "C02",
    name: "tilde fence",
    markdown: "~~~\nplain\n  indented\n~~~",
    want: { kind: "codeBlock", text: "plain\n  indented" },
  },
  {
    id: "C03",
    name: "indented code block",
    markdown: "    first\n\n      second",
    want: { kind: "codeBlock", text: "first\n\n  second" },
  },
  {
    id: "C04",
    name: "unclosed code fence remains usable",
    markdown: "```\nunclosed\n  code",
    want: { kind: "codeBlock", text: "unclosed\n  code" },
  },
  {
    id: "A01",
    name: "inline link with title",
    markdown: '[Guide](https://example.com/guide "Guide title")',
    want: { kind: "links", links: [{ text: "Guide", url: "https://example.com/guide" }] },
  },
  {
    id: "A02",
    name: "full collapsed and shortcut references",
    markdown:
      '[Full][g] [Guide][] [Shortcut]\n\n[g]: https://example.com/full "Title"\n[guide]: https://example.com/collapsed\n[shortcut]: https://example.com/shortcut',
    want: {
      kind: "links",
      links: [
        { text: "Full", url: "https://example.com/full" },
        { text: "Guide", url: "https://example.com/collapsed" },
        { text: "Shortcut", url: "https://example.com/shortcut" },
      ],
    },
  },
  {
    id: "A03",
    name: "angle URL and email autolinks",
    markdown: "<https://example.com/docs> <hello@example.com>",
    want: {
      kind: "links",
      links: [
        { text: "https://example.com/docs", url: "https://example.com/docs" },
        { text: "hello@example.com", url: "mailto:hello@example.com" },
      ],
    },
  },
  {
    id: "A04",
    name: "GFM URL www and email literals",
    markdown: "https://example.com/gfm www.example.com hello@example.com",
    want: {
      kind: "links",
      links: [
        { text: "https://example.com/gfm", url: "https://example.com/gfm" },
        { text: "www.example.com", url: "http://www.example.com" },
        { text: "hello@example.com", url: "mailto:hello@example.com" },
      ],
    },
  },
  {
    id: "A05",
    name: "internal heading destination",
    markdown: "[Jump](#meadow)\n\n# Meadow",
    want: { kind: "destination", heading: "Meadow" },
  },
  {
    id: "A06",
    name: "direct and reference image placeholders",
    markdown:
      '![Direct](https://example.com/direct.png "Title")\n\n![Full][pic]\n\n![Collapsed][]\n\n![Shortcut]\n\n[pic]: https://example.com/full.png\n[collapsed]: https://example.com/collapsed.png\n[shortcut]: https://example.com/shortcut.png',
    want: { kind: "images", labels: ["Direct", "Full", "Collapsed", "Shortcut"] },
  },
  {
    id: "T01",
    name: "table headers and column alignment",
    markdown: "| Left | Center | Right |\n| :--- | :---: | ---: |\n| A | B | C |",
    want: {
      kind: "table",
      rows: [
        ["Left", "Center", "Right"],
        ["A", "B", "C"],
      ],
      align: ["left", "center", "right"],
    },
  },
  {
    id: "T02",
    name: "table inline formatting and escaped pipe",
    markdown: "| Field | Value |\n| --- | --- |\n| **Bold** | a\\|b |",
    want: {
      kind: "table",
      rows: [
        ["Field", "Value"],
        ["Bold", "a|b"],
      ],
    },
  },
  {
    id: "T03",
    name: "single-column table",
    markdown: "| Field |\n| --- |\n| Meadow |",
    want: { kind: "table", rows: [["Field"], ["Meadow"]] },
  },
  {
    id: "T04",
    name: "uneven table rows normalized to header width",
    markdown: "| A | B |\n| --- | --- |\n| Short |\n| One | Two | Extra |",
    want: {
      kind: "table",
      rows: [
        ["A", "B"],
        ["Short", ""],
        ["One", "Two"],
      ],
    },
  },
  {
    id: "S01",
    name: "HTML omitted with surrounding inline text retained",
    markdown:
      "Before <kbd>Ctrl</kbd> after.\n\n<!-- secret-comment -->\n\n<div>\nsecret-block\n</div>",
    want: {
      kind: "safe",
      visible: ["Before Ctrl after."],
      absent: ["secret-comment", "secret-block", "<kbd>", "<div>"],
    },
  },
  {
    id: "S02",
    name: "dangerous links retain labels without actions",
    markdown:
      "[Script](javascript:alert%281%29) [Data](data:text/html,attack) [File](file:///etc/passwd)",
    want: {
      kind: "safe",
      visible: ["Script", "Data", "File"],
      absent: ["javascript:", "data:text", "file:///"],
    },
  },
  {
    id: "S03",
    name: "incomplete inline Markdown stays readable",
    markdown: "Unfinished **strong and [link",
    want: { kind: "literal", text: "Unfinished **strong and [link" },
  },
  {
    id: "F01",
    name: "footnote numbering follows first use with forward definitions",
    markdown: "First[^z] then second[^a].\n\n[^a]: Alpha note.\n\n[^z]: Zeta note.",
    want: { kind: "footnotes", numbers: ["1", "2"], notes: ["Zeta note.", "Alpha note."] },
  },
  {
    id: "F02",
    name: "repeated footnote reuses number and note",
    markdown: "First[^n] and again[^n].\n\n[^n]: Shared note.",
    want: { kind: "footnotes", numbers: ["1", "1"], notes: ["Shared note."] },
  },
  {
    id: "F03",
    name: "footnote definitions retain formatting",
    markdown: "Body[^n].\n\n[^n]: A **bold** note with [Guide](https://example.com/note).",
    want: {
      kind: "footnotes",
      numbers: ["1"],
      notes: ["A bold note with Guide."],
      formatted: true,
    },
  },
  {
    id: "F04",
    name: "undefined footnote remains literal",
    markdown: "Missing[^unknown].",
    want: { kind: "literal", text: "Missing[^unknown]." },
  },
];

export const demoSentinels = [
  "Taraxaco demo document",
  "A third paragraph follows",
  "Heading six",
  'const tick = "`"',
  "style guide",
  "First field note",
  "A quoted sentence",
  "console.log(paperWidth(210));",
  "Levels 1–6",
  "A thematic break",
  "Dandelions are the namesake.",
  "Raw HTML",
  "Another paragraph closes the demo.",
];

export function syntaxCasesFor<K extends SyntaxExpectation["kind"]>(kind: K) {
  return syntaxCases.filter(
    (entry): entry is SyntaxCase & { want: Extract<SyntaxExpectation, { kind: K }> } =>
      entry.want.kind === kind,
  );
}
