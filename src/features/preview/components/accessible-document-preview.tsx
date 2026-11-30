import type { Heading, List, ListItem, RootContent, Table, TableCell } from "mdast";
import { useId, type ReactNode } from "react";
import { getDocumentStructure } from "@/lib/markdown/document-structure";
import { parseMarkdown } from "@/lib/markdown/parse-markdown";
import { renderPhrasing, type RenderContext } from "./accessible-inline-content";

export function AccessibleDocumentPreview({ markdown }: { markdown: string }) {
  const idPrefix = useId();
  const tree = parseMarkdown(markdown);
  const context: RenderContext = { ...getDocumentStructure(tree.children), idPrefix };

  return (
    <article
      tabIndex={0}
      className="sr-only focus-within:not-sr-only focus-within:relative focus-within:my-4 focus-within:w-full focus-within:rounded-lg focus-within:border focus-within:border-border focus-within:bg-background focus-within:p-4 focus-within:text-foreground focus-within:outline-2 focus-within:outline-ring [&_a]:underline [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-ring [&_p]:my-2 [&_pre]:overflow-auto [&_table]:w-full [&_th]:text-left"
      aria-label="Accessible document preview"
    >
      {tree.children.map((node, index) => renderBlock(node, context, `block-${index}`))}
      {context.footnotes.size > 0 ? (
        <section aria-label="Footnotes">
          <ol>
            {[...context.footnotes.values()].map((note) => (
              <li key={note.number} id={`${idPrefix}-footnote-${note.number}`}>
                {note.definition.children.map((node, index) =>
                  renderBlock(node, context, `note-${note.number}-${index}`),
                )}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </article>
  );
}

function renderBlock(node: RootContent | ListItem, context: RenderContext, key: string): ReactNode {
  switch (node.type) {
    case "heading":
      return renderHeading(node, context, key);
    case "paragraph":
      return <p key={key}>{renderPhrasing(node.children, context, key)}</p>;
    case "blockquote":
      return (
        <blockquote key={key}>
          {node.children.map((child, index) => renderBlock(child, context, `${key}-${index}`))}
        </blockquote>
      );
    case "list":
      return renderList(node, context, key);
    case "code":
      return (
        <pre key={key}>
          <code>{node.value}</code>
        </pre>
      );
    case "table":
      return renderTable(node, context, key);
    case "thematicBreak":
      return <hr key={key} />;
    default:
      return null;
  }
}

function renderHeading(node: Heading, context: RenderContext, key: string): ReactNode {
  const content = renderPhrasing(node.children, context, key);
  const id = `${context.idPrefix}-${context.headingIds.get(node)}`;
  const Tag = `h${node.depth}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
  return (
    <Tag key={key} id={id}>
      {content}
    </Tag>
  );
}

function renderList(node: List, context: RenderContext, key: string): ReactNode {
  const items = node.children.map((item, index) =>
    renderListItem(item, context, `${key}-${index}`),
  );
  return node.ordered ? (
    <ol key={key} start={node.start ?? 1}>
      {items}
    </ol>
  ) : (
    <ul key={key}>{items}</ul>
  );
}

function renderListItem(item: ListItem, context: RenderContext, key: string): ReactNode {
  return (
    <li key={key}>
      {item.checked === true ? <span>Checked: </span> : null}
      {item.checked === false ? <span>Unchecked: </span> : null}
      {item.children.map((child, index) => renderBlock(child, context, `${key}-${index}`))}
    </li>
  );
}

function renderTable(node: Table, context: RenderContext, key: string): ReactNode {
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
                context,
                `${key}-head-${index}`,
              ),
            )}
          </tr>
        </thead>
      ) : null}
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={`${key}-row-${rowIndex}`}>
            {Array.from({ length: header?.children.length ?? 0 }, (_, cellIndex) =>
              renderTableCell(
                row.children[cellIndex] ?? { type: "tableCell", children: [] },
                false,
                node.align?.[cellIndex] ?? null,
                context,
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
  context: RenderContext,
  key: string,
): ReactNode {
  const style = align ? { textAlign: align } : undefined;
  const content = renderPhrasing(cell.children, context, key);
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
