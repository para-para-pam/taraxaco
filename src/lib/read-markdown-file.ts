const ACCEPTED_EXTENSIONS = [".md", ".markdown", ".txt"] as const;

export type ReadMarkdownResult =
  | { ok: true; text: string; fileName: string }
  | { ok: false; error: string };

function hasAcceptedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function isAcceptedMarkdownFile(file: File): boolean {
  return hasAcceptedExtension(file.name);
}

export async function readMarkdownFile(file: File): Promise<ReadMarkdownResult> {
  if (!isAcceptedMarkdownFile(file)) {
    return {
      ok: false,
      error: "Choose a Markdown file (.md, .markdown, or .txt).",
    };
  }

  try {
    const text = await file.text();
    return { ok: true, text, fileName: file.name };
  } catch {
    return {
      ok: false,
      error: "The file could not be read. Try another file.",
    };
  }
}

export const MARKDOWN_ACCEPT =
  ".md,.markdown,.txt,text/markdown,text/plain";
