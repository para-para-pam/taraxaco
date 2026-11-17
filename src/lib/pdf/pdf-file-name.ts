export function getPdfFileBaseName(
  fileName: string | null | undefined,
): string {
  const trimmed = fileName?.trim() ?? "";
  if (!trimmed) {
    return "document";
  }

  const withoutExtension = trimmed.replace(/\.(md|markdown)$/i, "");
  return withoutExtension || "document";
}
