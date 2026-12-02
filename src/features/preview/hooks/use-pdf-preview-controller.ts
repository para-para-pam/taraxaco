import { useCallback, useReducer } from "react";
import type { DocumentStyles, PageMargins, PageOrientation, PaperSize } from "@/types/document";
import type { ParsedDocument } from "@/lib/markdown/parsed-document";
import { usePdfDocumentLoading, type RenderedPdfDocument } from "./use-pdf-document-loading";
import { usePdfRenderProgress } from "./use-pdf-render-progress";

type PreviewStatus = "idle" | "loading" | "ready" | "error";

export interface PdfPreviewInput {
  markdown: string;
  paperSize: PaperSize;
  orientation: PageOrientation;
  startH2OnNewPage?: boolean;
  margins: PageMargins;
  styles: DocumentStyles;
  renderKey: object;
  emptyMessage: string;
  onPdfBlob: (blob: Blob | null, renderKey: object) => void;
  onUpdatingChange: (updating: boolean) => void;
  onContentHeightChange: (heightPx: number) => void;
}

type PreviewRequest = Pick<
  PdfPreviewInput,
  | "renderKey"
  | "markdown"
  | "paperSize"
  | "orientation"
  | "margins"
  | "styles"
  | "emptyMessage"
  | "startH2OnNewPage"
>;

function hasPreviewRequestChanged(previous: PreviewRequest | null, next: PreviewRequest) {
  return (
    previous?.renderKey !== next.renderKey ||
    previous.markdown !== next.markdown ||
    previous.paperSize !== next.paperSize ||
    previous.orientation !== next.orientation ||
    previous.startH2OnNewPage !== next.startH2OnNewPage ||
    previous.margins !== next.margins ||
    previous.styles !== next.styles ||
    previous.emptyMessage !== next.emptyMessage
  );
}

export function usePdfPreviewController({
  markdown,
  paperSize,
  orientation,
  startH2OnNewPage = false,
  margins,
  styles,
  renderKey,
  emptyMessage,
  onPdfBlob,
  onUpdatingChange,
  onContentHeightChange,
}: PdfPreviewInput) {
  const [viewState, setViewState] = useReducer(
    (state: PreviewViewState, patch: Partial<PreviewViewState>) => ({ ...state, ...patch }),
    {
      status: "idle",
      message: emptyMessage,
      isError: false,
      displayedDocument: null,
      preview: null,
      requestedInput: null,
    },
  );
  const { preview, requestedInput } = viewState;

  // Reset request-dependent UI before committing children. Keep the previous
  // PDF visible while its replacement is generated, but clear it for empty input.
  const request: PreviewRequest = {
    renderKey,
    markdown,
    paperSize,
    orientation,
    startH2OnNewPage,
    margins,
    styles,
    emptyMessage,
  };
  if (hasPreviewRequestChanged(requestedInput, request)) {
    setViewState({ requestedInput: request });
    setViewState({ isError: false });
    if (markdown.trim()) {
      setViewState({ status: "loading", message: preview ? null : "Rendering preview…" });
    } else {
      setViewState({
        preview: null,
        displayedDocument: null,
        status: "idle",
        message: emptyMessage,
      });
    }
  }
  const handleLoadError = useCallback((text: string) => {
    setViewState({ isError: true, status: "error", message: text });
  }, []);
  const handleLoaded = useCallback((nextPreview: RenderedPdfDocument) => {
    setViewState({ preview: nextPreview, isError: false });
  }, []);
  const handleReady = useCallback(
    (markdownContent: string) => {
      if (!preview || preview.markdown !== markdownContent) return;
      setViewState({
        displayedDocument: preview.document,
        isError: false,
        status: "ready",
        message: null,
      });
    },
    [preview],
  );
  const { visiblePageIndexesRef, isCurrentRender, handlePageRendered, handlePageRenderError } =
    usePdfRenderProgress(
      { ...request, onPdfBlob, onUpdatingChange, onContentHeightChange },
      handleReady,
      handleLoadError,
    );
  usePdfDocumentLoading(
    {
      markdown,
      paperSize,
      orientation,
      startH2OnNewPage,
      margins,
      styles,
      renderKey,
      emptyMessage,
      onPdfBlob,
      onUpdatingChange,
      onContentHeightChange,
    },
    preview,
    handleLoaded,
    handleLoadError,
  );

  return {
    ...viewState,
    accessibleDocument: viewState.displayedDocument ?? preview?.document ?? null,
    visiblePageIndexesRef,
    isCurrentRender,
    handlePageRendered,
    handlePageRenderError,
  };
}

interface PreviewViewState {
  preview: RenderedPdfDocument | null;
  requestedInput: PreviewRequest | null;
  status: PreviewStatus;
  message: string | null;
  isError: boolean;
  displayedDocument: ParsedDocument | null;
}
