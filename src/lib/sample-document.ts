/** A4 portrait aspect ratio (210mm × 297mm). */
export const A4_ASPECT_RATIO = "210 / 297";

export const sampleMarkdown = `# Getting started with Taraxaco

Write Markdown on the left. Your document appears on the right, ready for PDF export.

## Why local?

Your files stay on this device. Nothing is uploaded, and there is no account to create.

## What you can do

- Import a \`.md\` file from your computer
- Preview a professional page layout
- Export a PDF that matches the preview

> Taraxaco is free and open source. Donations are optional and never unlock features.

Happy writing.
`;

export interface SampleDocumentSection {
  heading?: string;
  paragraphs: string[];
  quote?: string;
}

export const sampleDocument = {
  title: "Getting started with Taraxaco",
  sections: [
    {
      paragraphs: [
        "Write Markdown on the left. Your document appears on the right, ready for PDF export.",
      ],
    },
    {
      heading: "Why local?",
      paragraphs: [
        "Your files stay on this device. Nothing is uploaded, and there is no account to create.",
      ],
    },
    {
      heading: "What you can do",
      paragraphs: [
        "Import a .md file from your computer. Preview a professional page layout. Export a PDF that matches the preview.",
      ],
      quote:
        "Taraxaco is free and open source. Donations are optional and never unlock features.",
    },
    {
      paragraphs: ["Happy writing."],
    },
  ] satisfies SampleDocumentSection[],
};
