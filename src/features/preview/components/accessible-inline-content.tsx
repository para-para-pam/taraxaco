import type { ImageReference, LinkReference, Link, PhrasingContent } from "mdast";
import type { ReactNode } from "react";
import { getDocumentStructure, headingDestination } from "@/lib/markdown/document-structure";
import { safePdfUrl } from "@/lib/pdf/safe-pdf-url";

export interface RenderContext extends ReturnType<typeof getDocumentStructure> {
  idPrefix: string;
}

export function renderPhrasing(
  nodes: PhrasingContent[],
  context: RenderContext,
  key: string,
): ReactNode[] {
  return nodes.map((node, index) => renderPhrasingNode(node, context, `${key}-inline-${index}`));
}

function renderPhrasingNode(
  node: PhrasingContent,
  context: RenderContext,
  nodeKey: string,
): ReactNode {
  switch (node.type) {
    case "link":
      return renderLink(node, context, nodeKey);
    case "linkReference":
      return renderLinkReference(node, context, nodeKey);
    case "image":
      return <span key={nodeKey}>{node.alt ? `Image: ${node.alt}` : "Image"}</span>;
    case "imageReference":
      return renderImageReference(node, nodeKey);
    case "break":
      return <br key={nodeKey} />;
    case "footnoteReference": {
      const reference = context.footnoteReferences.get(node);
      if (!reference) return null;
      const { note, occurrence } = reference;
      return (
        <sup key={nodeKey}>
          <a
            id={`${context.idPrefix}-footnote-ref-${note.number}-${occurrence}`}
            href={`#${context.idPrefix}-footnote-${note.number}`}
          >
            {note.number}
          </a>
        </sup>
      );
    }
    default:
      return renderTextPhrasing(node, context, nodeKey);
  }
}

function renderTextPhrasing(
  node: PhrasingContent,
  context: RenderContext,
  nodeKey: string,
): ReactNode {
  switch (node.type) {
    case "text":
      return <span key={nodeKey}>{node.value}</span>;
    case "emphasis":
      return <em key={nodeKey}>{renderPhrasing(node.children, context, nodeKey)}</em>;
    case "strong":
      return <strong key={nodeKey}>{renderPhrasing(node.children, context, nodeKey)}</strong>;
    case "delete":
      return <del key={nodeKey}>{renderPhrasing(node.children, context, nodeKey)}</del>;
    case "inlineCode":
      return <code key={nodeKey}>{node.value}</code>;

    default:
      return null;
  }
}

function renderLinkReference(node: LinkReference, context: RenderContext, key: string): ReactNode {
  return renderLink(
    { url: context.definitions.get(node.identifier)?.url ?? "", children: node.children },
    context,
    key,
  );
}

function renderImageReference(node: ImageReference, key: string): ReactNode {
  return <span key={key}>{node.alt ? `Image: ${node.alt}` : "Image"}</span>;
}

function accessibleHref(url: string, context: RenderContext): string | null {
  if (url.startsWith("#")) {
    const destination = headingDestination(url, context.headingDestinations);
    return destination ? `#${context.idPrefix}-${destination}` : null;
  }
  return safePdfUrl(url);
}

function renderLink(
  node: Pick<Link, "url" | "children">,
  context: RenderContext,
  nodeKey: string,
): ReactNode {
  const href = accessibleHref(node.url, context);
  const content = renderPhrasing(node.children, context, nodeKey);
  return href ? (
    <a key={nodeKey} href={href}>
      {content}
    </a>
  ) : (
    <span key={nodeKey}>{content}</span>
  );
}
