import { useCallback, useEffect, useLayoutEffect, useRef, useReducer } from "react";
import { PAGE_GAP_PX, useVisiblePdfPages } from "@/features/preview/hooks/use-visible-pdf-pages";
import type { DocumentStyles, PageMargins, PageOrientation, PaperSize } from "@/types/document";
import { getPaperDimensionsPx } from "@/lib/document/paper";
import {
  usePdfDocumentLoading,
  type RenderedPdfDocument,
} from "@/features/preview/hooks/use-pdf-document-loading";
import { PdfPageCanvas } from "./pdf-page-canvas";
import { AccessibleDocumentPreview } from "./accessible-document-preview";

type PreviewStatus = "idle" | "loading" | "ready" | "error";

interface PdfDocumentPreviewProps {
  markdown: string;
  paperSize: PaperSize;
  orientation: PageOrientation;
  startH2OnNewPage?: boolean;
  margins: PageMargins;
  styles: DocumentStyles;
  renderKey: object;
  scrollElement: HTMLDivElement | null;
  displayScale: number;
  rasterScale?: number;
  emptyMessage: string;
  onPdfBlob: (blob: Blob | null, renderKey: object) => void;
  onUpdatingChange: (updating: boolean) => void;
  onContentHeightChange: (heightPx: number) => void;
}

type PreviewRequest = Pick<
  PdfDocumentPreviewProps,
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

export function PdfDocumentPreview(props: PdfDocumentPreviewProps) {
  const controller = usePdfPreviewController(props);
  return <PdfPreviewView controller={controller} viewport={props} />;
}

function usePdfPreviewController({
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
}: PdfDocumentPreviewProps) {
  const [viewState, setViewState] = useReducer(
    (state: PreviewViewState, patch: Partial<PreviewViewState>) => ({ ...state, ...patch }),
    {
      status: "idle",
      message: emptyMessage,
      isError: false,
      displayedMarkdown: null,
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
        displayedMarkdown: null,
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
  const handleReady = useCallback((markdownContent: string) => {
    setViewState({
      displayedMarkdown: markdownContent,
      isError: false,
      status: "ready",
      message: null,
    });
  }, []);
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
    accessibleMarkdown: viewState.displayedMarkdown ?? markdown,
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
  displayedMarkdown: string | null;
}

function PdfPreviewView({
  controller,
  viewport,
}: {
  controller: ReturnType<typeof usePdfPreviewController>;
  viewport: Pick<
    PdfDocumentPreviewProps,
    "paperSize" | "orientation" | "scrollElement" | "displayScale" | "rasterScale"
  >;
}) {
  const {
    preview,
    status,
    message,
    isError,
    accessibleMarkdown,
    visiblePageIndexesRef,
    isCurrentRender,
    handlePageRendered,
    handlePageRenderError,
  } = controller;
  const {
    paperSize,
    orientation,
    scrollElement,
    displayScale,
    rasterScale = displayScale,
  } = viewport;
  const { pageWidthPx, pageHeightPx, pageCount } = previewDimensions(
    preview,
    paperSize,
    orientation,
  );
  const pageStride = pageHeightPx + PAGE_GAP_PX;
  const { hostRef, visiblePageIndexes } = useVisiblePdfPages(
    scrollElement,
    displayScale,
    pageHeightPx,
    pageCount,
    message,
  );
  useLayoutEffect(() => {
    visiblePageIndexesRef.current = visiblePageIndexes;
  });

  return (
    <div data-preview-status={status} className="flex flex-col items-center">
      {message ? (
        <p
          role={isError ? "alert" : undefined}
          className={
            isError
              ? "max-w-sm px-6 py-4 text-center text-sm text-destructive"
              : "max-w-sm px-6 py-16 text-center text-sm text-muted-foreground"
          }
        >
          {message}
        </p>
      ) : null}
      <div
        ref={hostRef}
        aria-hidden="true"
        className="relative"
        style={{
          width: pageWidthPx,
          height: pageCount > 0 ? pageCount * pageStride - PAGE_GAP_PX : 0,
        }}
      >
        {preview
          ? visiblePageIndexes.map((index) => (
              <div
                key={index}
                className="absolute left-0"
                style={{
                  top: 0,
                  width: pageWidthPx,
                  height: pageHeightPx,
                  transform: `translateY(${index * pageStride}px)`,
                }}
              >
                <PdfPageCanvas
                  pdf={preview.pdf}
                  pageNumber={index + 1}
                  pageWidthPx={pageWidthPx}
                  pageHeightPx={pageHeightPx}
                  rasterScale={rasterScale}
                  renderKey={preview.renderKey}
                  markdown={preview.markdown}
                  isCurrentRender={isCurrentRender}
                  onRendered={handlePageRendered}
                  onRenderError={handlePageRenderError}
                />
              </div>
            ))
          : null}
      </div>
      {accessibleMarkdown.trim() ? (
        <AccessibleDocumentPreview markdown={accessibleMarkdown} />
      ) : null}
    </div>
  );
}

function usePdfRenderProgress(
  {
    renderKey,
    markdown,
    paperSize,
    orientation,
    startH2OnNewPage,
    margins,
    styles,
    emptyMessage,
    onPdfBlob,
    onUpdatingChange,
    onContentHeightChange,
  }: Omit<PdfDocumentPreviewProps, "scrollElement" | "displayScale" | "rasterScale">,
  onReady: (markdown: string) => void,
  onError: (text: string) => void,
) {
  const latestRenderKeyRef = useRef(renderKey);
  useLayoutEffect(() => {
    latestRenderKeyRef.current = renderKey;
  }, [renderKey]);
  const isCurrentRender = useCallback(
    (candidateRenderKey: object) => latestRenderKeyRef.current === candidateRenderKey,
    [],
  );
  const visiblePageIndexesRef = useRef<number[]>([]);
  const pendingRenderKeyRef = useRef<object | null>(null);
  const renderedPageNumbersRef = useRef(new Set<number>());

  const handlePageRendered = useCallback(
    (completedRenderKey: object, markdownContent: string, pageNumber: number) => {
      if (latestRenderKeyRef.current !== completedRenderKey) {
        return;
      }
      if (pendingRenderKeyRef.current !== completedRenderKey) {
        return;
      }
      renderedPageNumbersRef.current.add(pageNumber);
      const renderedPages = visiblePageIndexesRef.current;
      if (
        renderedPages.length === 0 ||
        renderedPages.some((index) => !renderedPageNumbersRef.current.has(index + 1))
      ) {
        return;
      }
      pendingRenderKeyRef.current = null;
      onReady(markdownContent);
      onUpdatingChange(false);
    },
    [onUpdatingChange, onReady],
  );
  const handlePageRenderError = useCallback(
    (failedRenderKey: object, pageNumber: number) => {
      if (latestRenderKeyRef.current !== failedRenderKey) {
        return;
      }
      pendingRenderKeyRef.current = null;
      onError(`Could not render page ${pageNumber}.`);
      onUpdatingChange(false);
    },
    [onUpdatingChange, onError],
  );

  useEffect(() => {
    renderedPageNumbersRef.current.clear();
    pendingRenderKeyRef.current = markdown.trim() ? renderKey : null;
  }, [
    emptyMessage,
    markdown,
    margins,
    onContentHeightChange,
    onPdfBlob,
    onUpdatingChange,
    orientation,
    paperSize,
    renderKey,
    styles,
    startH2OnNewPage,
  ]);

  return { visiblePageIndexesRef, isCurrentRender, handlePageRendered, handlePageRenderError };
}

function previewDimensions(
  preview: RenderedPdfDocument | null,
  paperSize: PaperSize,
  orientation: PageOrientation,
) {
  if (preview)
    return {
      pageWidthPx: preview.pageWidthPx,
      pageHeightPx: preview.pageHeightPx,
      pageCount: preview.pdf.numPages,
    };
  const { widthPx, heightPx } = getPaperDimensionsPx(paperSize, orientation);
  return { pageWidthPx: widthPx, pageHeightPx: heightPx, pageCount: 0 };
}
