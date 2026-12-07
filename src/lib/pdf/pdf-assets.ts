import type { Content, ContentImage } from "pdfmake/interfaces";
import type { Nodes } from "mdast";
import type { RenderContext } from "./pdf-render-context";
import { loadSymbolFont } from "./pdf-symbol-font";

type AssetContext = Pick<RenderContext, "definitions" | "contentWidthPt" | "contentHeightPt">;

function embeddedImageSource(node: Nodes, ctx: AssetContext): string | undefined {
  const url =
    node.type === "image"
      ? node.url
      : node.type === "imageReference"
        ? ctx.definitions.get(node.identifier)?.url
        : undefined;
  return url && /^data:image\/(png|jpeg|jpg);base64,[A-Za-z0-9+/]+={0,2}$/.test(url)
    ? url
    : undefined;
}

/** Prepare asynchronous resources once, then render the tree synchronously.
 * Only four unique images are decoded at a time, independent of tree depth.
 */
export async function preparePdfAssets(
  nodes: readonly Nodes[],
  ctx: AssetContext,
): Promise<Map<string, Content | null>> {
  const sources = new Set<string>();
  let needsSymbols = false;
  function collect(children: readonly Nodes[]) {
    for (const node of children) {
      if (node.type === "footnoteDefinition" || node.type === "html") continue;
      if (node.type === "listItem" && node.checked != null) needsSymbols = true;
      const url = embeddedImageSource(node, ctx);
      if (url) sources.add(url);
      if ("children" in node) collect(node.children);
    }
  }
  collect(nodes);

  const urls = [...sources];
  const images = new Map<string, Content | null>();
  let nextIndex = 0;
  function decodeNext(): Promise<void> {
    const url = urls[nextIndex++];
    if (!url) return Promise.resolve();
    return embeddedImageToContent(url, ctx).then((image) => {
      images.set(url, image);
      return decodeNext();
    });
  }
  await Promise.all([
    ...(needsSymbols ? [loadSymbolFont()] : []),
    ...Array.from({ length: Math.min(4, urls.length) }, () => decodeNext()),
  ]);
  return images;
}

/** Validate with the same local decoder used by the final PDF. No URL is fetched. */
async function embeddedImageToContent(
  url: string,
  ctx: Pick<RenderContext, "contentWidthPt" | "contentHeightPt">,
): Promise<Content | null> {
  try {
    const { measure } = await import("./pdf-measured-layout");
    // pdfmake 0.3 supports these bounds, but its published image type omits them.
    const image: ContentImage & { maxWidth: number; maxHeight: number } = {
      image: url,
      maxWidth: ctx.contentWidthPt,
      maxHeight: ctx.contentHeightPt,
    };
    const pages = await measure({
      pageSize: { width: ctx.contentWidthPt, height: ctx.contentHeightPt },
      pageMargins: 0,
      content: [image],
    });
    const entry = pages[0]?.items.find((item) => item.type === "image");
    return entry?.type === "image"
      ? { image: url, width: entry.item._width, height: entry.item._height }
      : null;
  } catch {
    return null;
  }
}
