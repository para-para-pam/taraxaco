import { useLayoutEffect } from "react";
import { PAGE_GAP_PX, useVisiblePdfPages } from "@/features/preview/hooks/use-visible-pdf-pages";
import type { PageOrientation, PaperSize } from "@/types/document";
import { getPaperDimensionsPx } from "@/lib/document/paper";
import type { RenderedPdfDocument } from "@/features/preview/hooks/use-pdf-document-loading";
import {
  usePdfPreviewController,
  type PdfPreviewInput,
} from "@/features/preview/hooks/use-pdf-preview-controller";
import { PdfPageCanvas } from "./pdf-page-canvas";
import { AccessibleDocumentPreview } from "./accessible-document-preview";

interface PdfDocumentPreviewProps extends PdfPreviewInput {
  scrollElement: HTMLDivElement | null;
  displayScale: number;
  rasterScale?: number;
}

export function PdfDocumentPreview(props: PdfDocumentPreviewProps) {
  const controller = usePdfPreviewController(props);
  return <PdfPreviewView controller={controller} viewport={props} />;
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
