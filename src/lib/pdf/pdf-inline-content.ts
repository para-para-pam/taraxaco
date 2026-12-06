import type { Content } from "pdfmake/interfaces";
import type { PhrasingContent, LinkReference, Image, ImageReference } from "mdast";
import {
  CODE_FONT_SCALE,
  IMAGE_PLACEHOLDER_HEIGHT_PX,
  IMAGE_PLACEHOLDER_WIDTH_PX,
  RULE_THICKNESS_PX,
  pdfLineHeight,
} from "@/lib/document/document-metrics";
import { IMAGE_PLACEHOLDER_DATA_URL } from "@/lib/document/image-placeholder";
import { headingDestination } from "@/lib/markdown/document-structure";
import type { RenderContext, TextMarks } from "./pdf-render-context";
import { PDF_FONT, pxToPt } from "./pdf-units";
import { safePdfUrl } from "./safe-pdf-url";

export function phrasingToContent(
  nodes: PhrasingContent[],
  marks: TextMarks,
  ctx: RenderContext,
): Content[] {
  const content: Content[] = [];
  for (const node of nodes) {
    const rendered = phrasingNodeToContent(node, marks, ctx);
    if (rendered == null) {
      continue;
    }
    if (Array.isArray(rendered)) {
      content.push(...rendered);
    } else {
      content.push(rendered);
    }
  }
  return content;
}

function phrasingNodeToContent(
  node: PhrasingContent,
  marks: TextMarks,
  ctx: RenderContext,
): Content | Content[] | null {
  switch (node.type) {
    case "text":
      return markedText(node.value, marks);
    case "emphasis":
      return phrasingToContent(node.children, { ...marks, italics: true }, ctx);
    case "strong":
      return phrasingToContent(node.children, { ...marks, bold: true }, ctx);
    case "delete":
      return phrasingToContent(node.children, { ...marks, decoration: "lineThrough" }, ctx);
    case "inlineCode":
      return markedText(node.value, {
        ...marks,
        font: PDF_FONT.mono,
        fontSize: pxToPt(ctx.paragraphSizePx * CODE_FONT_SCALE),
        lineHeight: pdfLineHeight("mono"),
      });
    default:
      return referenceNodeToContent(node, marks, ctx);
  }
}

function referenceNodeToContent(
  node: PhrasingContent,
  marks: TextMarks,
  ctx: RenderContext,
): Content | Content[] | null {
  switch (node.type) {
    case "link":
      return linkToContent(node.url, node.children, marks, ctx);
    case "linkReference":
      return linkReferenceToContent(node, marks, ctx);
    case "image":
    case "imageReference":
      return imageToContent(node, ctx);
    case "break":
      return "\n";
    case "footnoteReference": {
      const reference = ctx.footnoteReferences.get(node);
      if (!reference) return null;
      return {
        text: String(reference.note.number),
        linkToDestination: `footnote-target-${reference.note.number}-${reference.occurrence}`,
        sup: true,
        color: ctx.foreground,
      };
    }
    case "html":
      return null;
    default:
      return null;
  }
}

function linkReferenceToContent(
  node: LinkReference,
  marks: TextMarks,
  ctx: RenderContext,
): Content[] {
  const definition = ctx.definitions.get(node.identifier);
  return definition
    ? linkToContent(definition.url, node.children, marks, ctx)
    : phrasingToContent(node.children, marks, ctx);
}

function linkToContent(
  url: string,
  children: PhrasingContent[],
  marks: TextMarks,
  ctx: RenderContext,
): Content[] {
  const destination = headingDestination(url, ctx.headingDestinations);
  const link = url.startsWith("#") ? null : safePdfUrl(url);
  const resolvedLink = destination || link;
  const linkMarks = destination ? { linkToDestination: destination } : link ? { link } : {};
  return phrasingToContent(
    children,
    resolvedLink
      ? {
          ...marks,
          ...linkMarks,
          color: ctx.foreground,
          decoration: marks.decoration ?? "underline",
          decorationThickness: pxToPt(RULE_THICKNESS_PX),
        }
      : marks,
    ctx,
  );
}

function imageToContent(node: Image | ImageReference, ctx: RenderContext): Content {
  const url = node.type === "image" ? node.url : ctx.definitions.get(node.identifier)?.url;
  const embedded = url ? ctx.embeddedImages.get(url) : null;
  if (embedded) return embedded;
  return {
    image: IMAGE_PLACEHOLDER_DATA_URL,
    width: pxToPt(IMAGE_PLACEHOLDER_WIDTH_PX),
    height: pxToPt(IMAGE_PLACEHOLDER_HEIGHT_PX),
  };
}

function markedText(value: string, marks: TextMarks): Content {
  const activeMarks = [
    marks.bold,
    marks.italics,
    marks.decoration,
    marks.font,
    marks.fontSize,
    marks.lineHeight,
    marks.link,
    marks.linkToDestination,
    marks.color,
  ];
  if (!activeMarks.some(Boolean)) return value;

  return {
    text: value,
    bold: marks.bold,
    italics: marks.italics,
    decoration: marks.decoration,
    decorationThickness: marks.decorationThickness,
    font: marks.font,
    fontSize: marks.fontSize,
    lineHeight: marks.lineHeight,
    link: marks.link,
    linkToDestination: marks.linkToDestination,
    color: marks.color,
  };
}
