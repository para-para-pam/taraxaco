import { appConfig } from "@/config/app-config";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { DownloadIcon, Loader2, Settings2Icon } from "lucide-react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { MobileSettingsDrawer } from "./mobile-settings-drawer";
import { PreviewZoomSelect } from "./preview-zoom-select";
import { useDocumentStore } from "@/lib/document-store";
import { downloadPdfBlob } from "@/lib/pdf/download-document-pdf";
import { getPaperDimensionsPx } from "@/lib/paper";
import { PdfDocumentPreview } from "@/features/preview/pdf-document-preview";
import { useThrottledValue } from "@/features/preview/use-throttled-value";
import { usePreviewZoom } from "@/features/preview/use-preview-zoom";
import { useDebouncedValue } from "@/features/preview/use-debounced-value";

const RASTER_SCALE_SETTLE_MS = 160;

export function PreviewPane({
  inert = false,
  mobileActionsContainer,
  settingsPanel,
  onSettingsToggle,
}: {
  inert?: boolean;
  mobileActionsContainer?: HTMLElement | null;
  settingsPanel?: ReactNode;
  onSettingsToggle?: (trigger: HTMLElement, fromKeyboard: boolean) => void;
}) {
  const markdown = useDocumentStore((state) => state.markdown);
  const fileName = useDocumentStore((state) => state.fileName);
  const hasDocument = useDocumentStore((state) => state.hasDocument);
  const paperSize = useDocumentStore((state) => state.paperSize);
  const orientation = useDocumentStore((state) => state.orientation);
  const startH2OnNewPage = useDocumentStore((state) => state.startH2OnNewPage);
  const margins = useDocumentStore((state) => state.margins);
  const styles = useDocumentStore((state) => state.styles);

  const previewInput = useMemo(
    () => ({ markdown, paperSize, orientation, margins, styles, startH2OnNewPage }),
    [markdown, paperSize, orientation, margins, styles, startH2OnNewPage],
  );
  const throttledPreview = useThrottledValue(previewInput, appConfig.preview.updateIntervalMs);
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const [contentHeightPx, setContentHeightPx] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [renderedInput, setRenderedInput] = useState<object | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const handlePdfBlob = useCallback((blob: Blob | null, renderKey: object) => {
    setPdfBlob(blob);
    setRenderedInput(blob ? renderKey : null);
  }, []);
  const handleUpdatingChange = useCallback((updating: boolean) => {
    setIsUpdating(updating);
  }, []);

  const { zoomMode, setZoomMode, scale, paperWidthPx } = usePreviewZoom(
    paperSize,
    orientation,
    scrollEl,
  );
  const rasterScale = useDebouncedValue(scale, RASTER_SCALE_SETTLE_MS, 1);
  const { heightPx: paperHeightPx } = getPaperDimensionsPx(paperSize, orientation);

  const emptyMessage = hasDocument
    ? "Start writing Markdown to see the preview."
    : "Open or create a Markdown file to preview the document.";

  const isCurrentPdf =
    pdfBlob !== null &&
    renderedInput === previewInput &&
    throttledPreview === previewInput &&
    !isUpdating;
  const canExport = hasDocument && markdown.trim().length > 0 && isCurrentPdf;

  const scaledWidth = paperWidthPx * scale;
  const scaledHeight = Math.max(contentHeightPx, paperHeightPx) * scale;

  function handleDownloadPdf() {
    if (!canExport) {
      return;
    }

    if (!pdfBlob) {
      setExportError("The preview is not ready to save yet.");
      return;
    }

    setExportError(null);
    downloadPdfBlob(pdfBlob, fileName);
  }

  return (
    <section
      id="preview-pane"
      aria-labelledby="preview-heading"
      inert={inert || undefined}
      aria-hidden={inert || undefined}
      className="flex h-full min-h-0 w-full min-w-0 shrink-0 flex-col bg-muted/40"
    >
      <div className="hidden min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-1 lg:flex">
        <h2
          id="preview-heading"
          className="truncate text-xs font-medium text-muted-foreground max-lg:sr-only"
        >
          Document
        </h2>
        <div className="flex shrink-0 flex-wrap items-center gap-2 max-lg:contents">
          <Button
            variant={settingsPanel ? "secondary" : "outline"}
            size="sm"
            aria-expanded={Boolean(settingsPanel)}
            aria-controls={settingsPanel ? "desktop-document-settings" : undefined}
            onClick={(event) => onSettingsToggle?.(event.currentTarget, event.detail === 0)}
          >
            <Settings2Icon data-icon="inline-start" />
            Settings
          </Button>
          <PreviewZoomSelect value={zoomMode} onChange={setZoomMode} />
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={!canExport}
            onClick={handleDownloadPdf}
          >
            <DownloadIcon data-icon="inline-start" />
            Download PDF
          </Button>
        </div>
      </div>

      {mobileActionsContainer &&
        createPortal(
          <>
            <MobileSettingsDrawer zoomMode={zoomMode} onZoomChange={setZoomMode} />
            <Button
              variant="default"
              size="icon"
              aria-label="Download PDF"
              disabled={!canExport || !pdfBlob || isUpdating}
              onClick={handleDownloadPdf}
            >
              <DownloadIcon />
            </Button>
          </>,
          mobileActionsContainer,
        )}

      {exportError ? (
        <p role="alert" className="border-b border-border px-4 py-2 text-xs text-destructive">
          {exportError}
        </p>
      ) : null}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <div ref={setScrollEl} className="flex min-h-0 flex-1 flex-col overflow-auto p-4">
            <div
              className="mx-auto shrink-0"
              style={{
                width: scaledWidth,
                height: scaledHeight,
                position: "relative",
              }}
            >
              <div
                className="origin-top-left"
                style={{
                  width: paperWidthPx,
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                }}
              >
                <PdfDocumentPreview
                  markdown={throttledPreview.markdown}
                  paperSize={throttledPreview.paperSize}
                  orientation={throttledPreview.orientation}
                  startH2OnNewPage={throttledPreview.startH2OnNewPage}
                  margins={throttledPreview.margins}
                  styles={throttledPreview.styles}
                  renderKey={throttledPreview}
                  scrollElement={scrollEl}
                  displayScale={scale}
                  rasterScale={rasterScale}
                  emptyMessage={emptyMessage}
                  onPdfBlob={handlePdfBlob}
                  onUpdatingChange={handleUpdatingChange}
                  onContentHeightChange={setContentHeightPx}
                />
              </div>
            </div>
          </div>
          {isUpdating ? (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute top-3 right-3 z-10 flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium shadow-md"
            >
              <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden="true" />
              Updating preview
            </div>
          ) : null}
        </div>
        {settingsPanel}
      </div>
    </section>
  );
}
