import { useEffect } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import pdfMake from "pdfmake/build/pdfmake";
import vfs from "pdfmake/build/vfs_fonts";
import { EditorPane } from "@/features/editor/components/editor-pane";
import { PreviewPane } from "@/features/preview/components/preview-pane";
import { useDocumentStore } from "@/stores/document-store";
import { markdownToPdfDefinition } from "@/lib/pdf/markdown-to-pdf-definition";

vi.mock("@/features/editor/components/markdown-source-editor", () => ({
  MarkdownSourceEditor: function TestSourceEditor({
    value,
    onChange,
  }: {
    value: string;
    onChange: (value: string) => void;
  }) {
    return (
      <textarea
        aria-label="Markdown source"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  },
}));

vi.mock("@/features/preview/components/pdf-document-preview", () => ({
  PdfDocumentPreview: function GeneratedPdfPreview({
    markdown,
    renderKey,
    onPdfBlob,
    onUpdatingChange,
  }: GeneratedPdfPreviewProps) {
    useEffect(() => {
      let cancelled = false;
      onUpdatingChange(true);
      void (async () => {
        try {
          const definition = await markdownToPdfDefinition({
            ...useDocumentStore.getState(),
            markdown,
            styles: { ...useDocumentStore.getState().styles, font: "sans" },
          });
          if (cancelled) return;
          const blob = await pdfMake.createPdf(definition).getBlob();
          if (cancelled) return;
          onPdfBlob(blob, renderKey);
          onUpdatingChange(false);
        } catch {
          onPdfBlob(null, renderKey);
          onUpdatingChange(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [markdown, onPdfBlob, onUpdatingChange, renderKey]);

    return <div data-testid="generated-preview" data-markdown={markdown} />;
  },
}));

vi.mock("@/lib/pdf/download-document-pdf", () => ({
  downloadPdfBlob: vi.fn(),
}));

import { downloadPdfBlob } from "@/lib/pdf/download-document-pdf";

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

describe("local document workflow", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    useDocumentStore.setState({ hasDocument: false, fileName: null, markdown: "" });
  });

  it(
    "imports, edits, previews a generated PDF, and downloads that PDF",
    testImportsEditsPreviewsAGeneratedPDFAndDownloadsThatPDF,
  );
});

async function testImportsEditsPreviewsAGeneratedPDFAndDownloadsThatPDF() {
  pdfMake.addVirtualFileSystem(vfs);
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  const user = userEvent.setup();
  const { container } = render(
    <>
      <EditorPane />
      <PreviewPane />
    </>,
  );
  const input = container.querySelector<HTMLInputElement>('input[type="file"]');
  expect(input).not.toBeNull();
  const file = new File(["# Imported\n\nOriginal body"], "imported.md", {
    type: "text/markdown",
  });
  Object.defineProperty(file, "text", { value: async () => "# Imported\n\nOriginal body" });

  await user.upload(input!, file);
  const editor = await screen.findByLabelText("Markdown source");
  expect(editor).toHaveValue("# Imported\n\nOriginal body");

  fireEvent.change(editor, { target: { value: "# Imported\n\nEdited body" } });
  await waitFor(() => expect(useDocumentStore.getState().markdown).toContain("Edited body"));
  await waitFor(() =>
    expect(screen.getByTestId("generated-preview")).toHaveAttribute(
      "data-markdown",
      "# Imported\n\nEdited body",
    ),
  );

  const download = screen.getByRole("button", { name: "Download PDF" });
  await waitFor(() => expect(download).toBeEnabled());
  await user.click(download);

  await waitFor(() => expect(downloadPdfBlob).toHaveBeenCalledOnce());
  const [blob, fileName] = vi.mocked(downloadPdfBlob).mock.calls[0]!;
  expect(fileName).toBe("imported.md");
  expect(blob.type).toBe("application/pdf");
  expect(new TextDecoder().decode(await blob.slice(0, 8).arrayBuffer())).toContain("%PDF-");
  expect(downloadPdfBlob).toHaveBeenCalledWith(blob, "imported.md");
}

type GeneratedPdfPreviewProps = {
  markdown: string;
  paperSize: "a4" | "letter";
  orientation: "portrait" | "landscape";
  margins: { top: number; right: number; bottom: number; left: number };
  styles: Parameters<typeof markdownToPdfDefinition>[0]["styles"];
  renderKey: object;
  onPdfBlob: (blob: Blob | null, key: object) => void;
  onUpdatingChange: (updating: boolean) => void;
};
