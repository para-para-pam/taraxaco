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

export function usePdfPreviewController(input: PdfPreviewInput) {
  const request = { ...input, startH2OnNewPage: input.startH2OnNewPage ?? false };
  const { viewState, handleLoadError, handleLoaded, handleReady } = usePreviewViewState(request);
  const { preview } = viewState;
  const { visiblePageIndexesRef, isCurrentRender, handlePageRendered, handlePageRenderError } =
    usePdfRenderProgress(request, handleReady, handleLoadError);
  usePdfDocumentLoading(request, preview, handleLoaded, handleLoadError);
  return {
    ...viewState,
    accessibleDocument: viewState.displayedDocument ?? preview?.document ?? null,
    visiblePageIndexesRef,
    isCurrentRender,
    handlePageRendered,
    handlePageRenderError,
  };
}

function usePreviewViewState(request: PreviewRequest) {
  const [viewState, setViewState] = useReducer(
    (state: PreviewViewState, patch: Partial<PreviewViewState>) => ({ ...state, ...patch }),
    {
      status: "idle",
      message: request.emptyMessage,
      isError: false,
      displayedDocument: null,
      preview: null,
      requestedInput: null,
    },
  );
  const { preview, requestedInput } = viewState;

  // Reset request-dependent UI before committing children. Keep the previous
  // PDF visible while its replacement is generated, but clear it for empty input.
  if (hasPreviewRequestChanged(requestedInput, request)) {
    setViewState(resetPreviewRequest(request, preview));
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

  return { viewState, handleLoadError, handleLoaded, handleReady };
}

function resetPreviewRequest(
  request: PreviewRequest,
  preview: RenderedPdfDocument | null,
): Partial<PreviewViewState> {
  if (request.markdown.trim()) {
    return {
      requestedInput: request,
      isError: false,
      status: "loading",
      message: preview ? null : "Rendering preview…",
    };
  }
  return {
    requestedInput: request,
    isError: false,
    preview: null,
    displayedDocument: null,
    status: "idle",
    message: request.emptyMessage,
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
