import type { Content } from "pdfmake/interfaces";
import type { Definition } from "mdast";
import type { getDocumentStructure } from "@/lib/markdown/document-structure";

export interface TextMarks {
  bold?: boolean;
  italics?: boolean;
  decoration?: "underline" | "lineThrough";
  decorationThickness?: number;
  font?: string;
  fontSize?: number;
  lineHeight?: number;
  link?: string;
  linkToDestination?: string;
  color?: string;
}

export interface RenderContext {
  foreground: string;
  paragraphSizePx: number;
  contentWidthPt: number;
  contentHeightPt: number;
  embeddedImages: Map<string, Promise<Content | null>>;
  ruleColor: string;
  quoteBorderColor: string;
  codeBackground: string;
  tableBorderColor: string;
  lineHeight: number;
  definitions: Map<string, Definition>;
  headingIds: ReturnType<typeof getDocumentStructure>["headingIds"];
  headingDestinations: Map<string, string>;
  footnoteReferences: ReturnType<typeof getDocumentStructure>["footnoteReferences"];
}
