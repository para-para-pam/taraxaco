import type { Content } from "pdfmake/interfaces";

/** Mark section boundaries before layout. A dynamic pageBreakBefore callback
 * makes pdfmake lay out the entire document again for each section it moves.
 * These nodes belong to the newly built definition; no parsed Markdown is mutated.
 */
export function applyH2PageBreaks(content: Content[]) {
  let hasContent = false;
  function visit(value: unknown) {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!value || typeof value !== "object") return;
    const node = value as Record<string, unknown>;
    if (node.headlineLevel === 2 && hasContent) node.pageBreak = "before";
    if (node.text !== undefined || node.image !== undefined || node.canvas !== undefined) {
      hasContent = true;
    }
    Object.values(node).forEach(visit);
  }
  visit(content);
}
