export function safePdfUrl(url: string): string | null {
  if (url.startsWith("#") && !url.startsWith("#//")) {
    return url;
  }

  try {
    const parsed = new URL(url);
    if (
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:"
    ) {
      return url;
    }
  } catch {
    return null;
  }

  return null;
}
