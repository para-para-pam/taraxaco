import type {
  Definition,
  FootnoteDefinition,
  FootnoteReference,
  Heading,
  Nodes,
  PhrasingContent,
} from "mdast";

interface DocumentFootnote {
  number: number;
  definition: FootnoteDefinition;
  references: FootnoteReference[];
}

/** Common document metadata for PDF destinations and the accessible preview. */
export function getDocumentStructure(nodes: readonly Nodes[]) {
  const definitions = new Map<string, Definition>();
  // Maps travel with the syntax tree through structured cloning. Keeping them
  // in the same message preserves the identity of their node keys.
  const headingIds = new Map<Heading, string>();
  const headingDestinations = new Map<string, string>();
  const usedSlugs = new Set<string>();
  const footnoteDefinitions = new Map<string, FootnoteDefinition>();
  const references: FootnoteReference[] = [];

  function registerHeading(node: Heading) {
    const base = normalizeHeadingSlug(phrasingText(node.children)) || "section";
    let slug = base;
    let suffix = 1;
    while (usedSlugs.has(slug)) slug = `${base}-${suffix++}`;
    usedSlugs.add(slug);
    const destination = `heading-${slug}`;
    headingIds.set(node, destination);
    headingDestinations.set(slug, destination);
  }

  visitNodes(nodes, (node) => {
    if (node.type === "definition" && !definitions.has(node.identifier))
      definitions.set(node.identifier, node);
    if (node.type === "footnoteDefinition" && !footnoteDefinitions.has(node.identifier))
      footnoteDefinitions.set(node.identifier, node);
    if (node.type === "footnoteReference") references.push(node);
    if (node.type === "heading") registerHeading(node);
  });
  const { footnotes, footnoteReferences } = resolveFootnotes(references, footnoteDefinitions);
  return { definitions, headingIds, headingDestinations, footnotes, footnoteReferences };
}

function resolveFootnotes(
  references: FootnoteReference[],
  footnoteDefinitions: Map<string, FootnoteDefinition>,
) {
  const footnotes = new Map<string, DocumentFootnote>();
  const footnoteReferences = new Map<
    FootnoteReference,
    { note: DocumentFootnote; occurrence: number }
  >();
  for (const reference of references) {
    const definition = footnoteDefinitions.get(reference.identifier);
    if (!definition) continue;
    let note = footnotes.get(reference.identifier);
    if (!note) {
      note = { number: footnotes.size + 1, definition, references: [] };
      footnotes.set(reference.identifier, note);
    }
    note.references.push(reference);
    footnoteReferences.set(reference, { note, occurrence: note.references.length });
  }
  return { footnotes, footnoteReferences };
}

function normalizeHeadingSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_ -]/gu, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function phrasingText(nodes: PhrasingContent[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text" || node.type === "inlineCode") return node.value;
      if (node.type === "image" || node.type === "imageReference") return node.alt ?? "";
      if (node.type === "break") return " ";
      return "children" in node ? phrasingText(node.children) : "";
    })
    .join("");
}

export function headingDestination(url: string, destinations: Map<string, string>): string | null {
  if (!url.startsWith("#") || url.startsWith("#//")) return null;
  try {
    return destinations.get(normalizeHeadingSlug(decodeURIComponent(url.slice(1)))) ?? null;
  } catch {
    return null;
  }
}

function visitNodes(nodes: readonly Nodes[], visit: (node: Nodes) => void) {
  for (const node of nodes) {
    visit(node);
    if ("children" in node) visitNodes(node.children, visit);
  }
}
