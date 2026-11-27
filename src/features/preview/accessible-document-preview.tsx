import type {
  Heading,
  ImageReference,
  LinkReference,
  List,
  ListItem,
  PhrasingContent,
  RootContent,
  Table,
  TableCell,
} from "mdast";
import type { ReactNode } from "react";
import { parseMarkdown } from "@/lib/markdown/parse-markdown";
import { safePdfUrl } from "@/lib/pdf/markdown-to-pdf-definition";

export function AccessibleDocumentPreview({ markdown }: { markdown: string }) {
  const tree = parseMarkdown(markdown);
  const definitions = new Map(
    tree.children
      .filter((node): node is Extract<RootContent, { type: "definition" }> =>
        node.type === "definition",
      )
      .map((node) => [node.identifier.toLowerCase(), node.url]),
  );

  return (
    <article className="sr-only" aria-label="Accessible document preview">
      {tree.children.map((node, index) => renderBlock(node, definitions, `block-${index}`))}
    </article>
  );
}

function renderBlock(
  node: RootContent | ListItem,
  definitions: Map<string, string>,
  key: string,
): ReactNode {
  switch (node.type) {
    case "heading":
      return renderHeading(node, definitions, key);
    case "paragraph":
      return <p key={key}>{renderPhrasing(node.children, definitions, key)}</p>;
    case "blockquote":
      return (
        <blockquote key={key}>
          {node.children.map((child, index) =>
            renderBlock(child, definitions, `${key}-${index}`),
          )}
        </blockquote>
      );
    case "list":
      return renderList(node, definitions, key);
    case "code":
      return (
        <pre key={key}>
          <code>{node.value}</code>
        </pre>
      );
    case "table":
      return renderTable(node, definitions, key);
    case "thematicBreak":
      return <hr key={key} />;
    case "html":
    case "definition":
      return null;
    default:
      return null;
  }
}

function renderHeading(
  node: Heading,
  definitions: Map<string, string>,
  key: string,
): ReactNode {
  const content = renderPhrasing(node.children, definitions, key);
  switch (node.depth) {
    case 1:
      return <h1 key={key}>{content}</h1>;
    case 2:
      return <h2 key={key}>{content}</h2>;
    case 3:
      return <h3 key={key}>{content}</h3>;
    case 4:
      return <h4 key={key}>{content}</h4>;
    case 5:
      return <h5 key={key}>{content}</h5>;
    default:
      return <h6 key={key}>{content}</h6>;
  }
}

function renderList(node: List, definitions: Map<string, string>, key: string): ReactNode {
  const items = node.children.map((item, index) => renderListItem(item, definitions, `${key}-${index}`));
  return node.ordered ? (
    <ol key={key} start={node.start ?? 1}>
      {items}
    </ol>
  ) : (
    <ul key={key}>{items}</ul>
  );
}

function renderListItem(
  item: ListItem,
  definitions: Map<string, string>,
  key: string,
): ReactNode {
  return (
    <li key={key}>
      {item.checked === true ? <span>Checked: </span> : null}
      {item.checked === false ? <span>Unchecked: </span> : null}
      {item.children.map((child, index) => renderBlock(child, definitions, `${key}-${index}`))}
    </li>
  );
}

function renderTable(node: Table, definitions: Map<string, string>, key: string): ReactNode {
  const header = node.children[0];
  const rows = node.children.slice(1);
  return (
    <table key={key}>
      {header ? (
        <thead>
          <tr>
            {header.children.map((cell, index) =>
              renderTableCell(
                cell,
                true,
                node.align?.[index] ?? null,
                definitions,
                `${key}-head-${index}`,
              ),
            )}
          </tr>
        </thead>
      ) : null}
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={`${key}-row-${rowIndex}`}>
            {row.children.map((cell, cellIndex) =>
              renderTableCell(
                cell,
                false,
                node.align?.[cellIndex] ?? null,
                definitions,
                `${key}-${rowIndex}-${cellIndex}`,
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function renderTableCell(
  cell: TableCell,
  isHeader: boolean,
  align: NonNullable<Table["align"]>[number] | null,
  definitions: Map<string, string>,
  key: string,
): ReactNode {
  const style = align ? { textAlign: align } : undefined;
  const content = renderPhrasing(cell.children, definitions, key);
  return isHeader ? (
    <th key={key} scope="col" style={style}>
      {content}
    </th>
  ) : (
    <td key={key} style={style}>
      {content}
    </td>
  );
}

function renderPhrasing(
  nodes: PhrasingContent[],
  definitions: Map<string, string>,
  key: string,
): ReactNode[] {
  return nodes.map((node, index) => {
    const nodeKey = `${key}-inline-${index}`;
    switch (node.type) {
      case "text":
        return <span key={nodeKey}>{node.value}</span>;
      case "emphasis":
        return <em key={nodeKey}>{renderPhrasing(node.children, definitions, nodeKey)}</em>;
      case "strong":
        return <strong key={nodeKey}>{renderPhrasing(node.children, definitions, nodeKey)}</strong>;
      case "delete":
        return <del key={nodeKey}>{renderPhrasing(node.children, definitions, nodeKey)}</del>;
      case "inlineCode":
        return <code key={nodeKey}>{node.value}</code>;
      case "link": {
        const href = safePdfUrl(node.url);
        const content = renderPhrasing(node.children, definitions, nodeKey);
        return href ? (
          <a key={nodeKey} href={href}>
            {content}
          </a>
        ) : (
          <span key={nodeKey}>{content}</span>
        );
      }
      case "linkReference":
        return renderLinkReference(node, definitions, nodeKey);
      case "image":
        return <span key={nodeKey}>{node.alt ? `Image: ${node.alt}` : "Image"}</span>;
      case "imageReference":
        return renderImageReference(node, nodeKey);
      case "break":
        return <br key={nodeKey} />;
      case "html":
        return null;
      default:
        return null;
    }
  });
}

function renderLinkReference(
  node: LinkReference,
  definitions: Map<string, string>,
  key: string,
): ReactNode {
  const href = safePdfUrl(definitions.get(node.identifier.toLowerCase()) ?? "");
  const content = renderPhrasing(node.children, definitions, key);
  return href ? (
    <a key={key} href={href}>
      {content}
    </a>
  ) : (
    <span key={key}>{content}</span>
  );
}

function renderImageReference(node: ImageReference, key: string): ReactNode {
  return <span key={key}>{node.alt ? `Image: ${node.alt}` : "Image"}</span>;
}
