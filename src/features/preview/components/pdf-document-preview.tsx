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

function PdfPreviewView({ controller, viewport }: PdfPreviewViewProps) {
  const { preview, status, message, isError, accessibleDocument, visiblePageIndexesRef } =
    controller;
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
      <PdfPreviewMessage message={message} isError={isError} />
      <PdfRasterPages
        controller={controller}
        dimensions={{ pageWidthPx, pageHeightPx, pageCount }}
        hostRef={hostRef}
        visiblePageIndexes={visiblePageIndexes}
        rasterScale={rasterScale}
      />
      {accessibleDocument ? <AccessibleDocumentPreview document={accessibleDocument} /> : null}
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
      pageCount: preview.pdf.pageCount,
    };
  const { widthPx, heightPx } = getPaperDimensionsPx(paperSize, orientation);
  return { pageWidthPx: widthPx, pageHeightPx: heightPx, pageCount: 0 };
}

function PdfRasterPages({
  controller,
  dimensions,
  hostRef,
  visiblePageIndexes,
  rasterScale,
}: PdfRasterPagesProps) {
  const { preview } = controller;
  const { pageWidthPx, pageHeightPx, pageCount } = dimensions;
  const pageStride = pageHeightPx + PAGE_GAP_PX;
  return (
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
            <PdfRasterPage
              key={index}
              index={index}
              pageWidthPx={pageWidthPx}
              pageHeightPx={pageHeightPx}
              pageStride={pageStride}
              preview={preview}
              rasterScale={rasterScale}
              controller={controller}
            />
          ))
        : null}
    </div>
  );
}

type PdfPreviewViewProps = {
  controller: ReturnType<typeof usePdfPreviewController>;
  viewport: Pick<
    PdfDocumentPreviewProps,
    "paperSize" | "orientation" | "scrollElement" | "displayScale" | "rasterScale"
  >;
};

type PdfRasterPagesProps = {
  controller: ReturnType<typeof usePdfPreviewController>;
  dimensions: ReturnType<typeof previewDimensions>;
  hostRef: import("react").RefObject<HTMLDivElement | null>;
  visiblePageIndexes: number[];
  rasterScale: number;
};

function PdfPreviewMessage({ message, isError }: { message: string | null; isError: boolean }) {
  return message ? (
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
  ) : null;
}

type PdfRasterPageProps = {
  index: number;
  pageWidthPx: number;
  pageHeightPx: number;
  pageStride: number;
  preview: RenderedPdfDocument;
  rasterScale: number;
  controller: ReturnType<typeof usePdfPreviewController>;
};
function PdfRasterPage({
  index,
  pageWidthPx,
  pageHeightPx,
  pageStride,
  preview,
  rasterScale,
  controller,
}: PdfRasterPageProps) {
  const { isCurrentRender, handlePageRendered, handlePageRenderError } = controller;
  return (
    <div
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
  );
}
