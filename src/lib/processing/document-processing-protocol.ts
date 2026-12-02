import type { ParsedDocument } from "@/lib/markdown/parsed-document";
import type { PdfDefinitionInput } from "@/lib/pdf/markdown-to-pdf-definition";

export interface ProcessedDocument {
  blob: Blob;
  document: ParsedDocument;
}

export interface ProcessingRequest {
  id: number;
  input: PdfDefinitionInput;
}

export type ProcessingResponse =
  | { id: number; result: ProcessedDocument }
  | { id: number; error: string };
