export function getMarkdownFileName(fileName: string | null | undefined): string {
  const baseName = fileName?.trim().replace(/\.(md|markdown|txt)$/i, "") ?? "";
  return `${baseName || "document"}.md`;
}

export function downloadMarkdownSource(
  markdown: string,
  fileName: string | null | undefined,
): void {
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = getMarkdownFileName(fileName);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
