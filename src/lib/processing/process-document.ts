import { parseDocument } from "@/lib/markdown/parsed-document";
import {
  markdownToPdfDefinition,
  type PdfDefinitionInput,
} from "@/lib/pdf/markdown-to-pdf-definition";
import { createPdfBlob } from "@/lib/pdf/create-pdf-blob";
import type { ProcessedDocument } from "./document-processing-protocol";

// One document cache: settings changes reuse parsing without retaining history.
let cached: { markdown: string; document: ReturnType<typeof parseDocument> } | undefined;

export async function processDocument(input: PdfDefinitionInput): Promise<ProcessedDocument> {
  if (!input.markdown.trim()) throw new Error("Cannot export an empty document.");
  if (cached?.markdown !== input.markdown) {
    cached = { markdown: input.markdown, document: parseDocument(input.markdown) };
  }
  const document = cached.document;
  const definition = await markdownToPdfDefinition(input, document);
  const blob = await createPdfBlob(definition);
  return { blob, document };
}
