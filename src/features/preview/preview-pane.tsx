import { useCallback, useMemo, useState } from "react";
import { DownloadIcon, Loader2 } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDocumentStore } from "@/lib/document-store";
import { downloadPdfBlob } from "@/lib/pdf/download-document-pdf";
import { getPaperDimensionsPx } from "@/lib/paper";
import { PageSettingsDialog } from "@/features/preview/page-settings-dialog";
import { PdfDocumentPreview } from "@/features/preview/pdf-document-preview";
import { StyleSettingsDialog } from "@/features/preview/style-settings-dialog";
import {
  PREVIEW_UPDATE_INTERVAL_MS,
  useThrottledValue,
} from "@/features/preview/use-throttled-value";
import {
  PREVIEW_ZOOM_OPTIONS,
  usePreviewZoom,
  type PreviewZoomMode,
} from "@/features/preview/use-preview-zoom";

export function PreviewPane({ inert = false }: { inert?: boolean }) {
  const markdown = useDocumentStore((state) => state.markdown);
  const fileName = useDocumentStore((state) => state.fileName);
  const hasDocument = useDocumentStore((state) => state.hasDocument);
  const paperSize = useDocumentStore((state) => state.paperSize);
  const orientation = useDocumentStore((state) => state.orientation);
  const margins = useDocumentStore((state) => state.margins);
  const styles = useDocumentStore((state) => state.styles);

  const previewInput = useMemo(
    () => ({ markdown, paperSize, orientation, margins, styles }),
    [markdown, paperSize, orientation, margins, styles],
  );
  const throttledPreview = useThrottledValue(
    previewInput,
    PREVIEW_UPDATE_INTERVAL_MS,
  );
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const [contentHeightPx, setContentHeightPx] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const handlePdfBlob = useCallback((blob: Blob | null) => {
    setPdfBlob(blob);
  }, []);
  const handleUpdatingChange = useCallback((updating: boolean) => {
    setIsUpdating(updating);
  }, []);

  const { zoomMode, setZoomMode, scale, paperWidthPx } = usePreviewZoom(
    paperSize,
    orientation,
    scrollEl,
  );
  const { heightPx: paperHeightPx } = getPaperDimensionsPx(
    paperSize,
    orientation,
  );

  const emptyMessage = hasDocument
    ? "Start writing Markdown to see the preview."
    : "Open or create a Markdown file to preview the document.";

  const canExport = hasDocument && markdown.trim().length > 0;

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
      className={cn(
        "bg-muted/40 flex w-1/2 shrink-0 flex-col lg:h-full lg:min-h-0 lg:w-auto",
        inert && "max-lg:h-0 max-lg:overflow-hidden",
      )}
    >
      <div className="border-border bg-background flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-1">
        <h2
          id="preview-heading"
          className="text-muted-foreground truncate text-xs font-medium max-lg:sr-only"
        >
          Document
        </h2>
        <div className="flex shrink-0 flex-wrap items-center gap-2 max-lg:contents">
          <div className="flex items-center gap-2 max-lg:w-[calc(50%-0.25rem)]">
            <PageSettingsDialog />
            <StyleSettingsDialog />
          </div>
          <Select
            value={String(zoomMode)}
            onValueChange={(value) => {
              if (value == null) {
                return;
              }
              if (value === "fit") {
                setZoomMode("fit");
                return;
              }
              const parsed = Number(value) as PreviewZoomMode;
              setZoomMode(parsed);
            }}
          >
            <SelectTrigger
              size="sm"
              aria-label="Preview zoom"
              className="max-lg:w-[calc(50%-0.25rem)]"
            >
              <SelectValue>
                {(value: string | null) => {
                  const option = PREVIEW_ZOOM_OPTIONS.find(
                    (entry) => String(entry.value) === value,
                  );
                  return option?.label ?? "Fit width";
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {PREVIEW_ZOOM_OPTIONS.map((option) => (
                  <SelectItem
                    key={String(option.value)}
                    value={String(option.value)}
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="default"
            size="sm"
            className="max-lg:w-[calc(50%-0.25rem)]"
            disabled={!canExport}
            onClick={handleDownloadPdf}
          >
            <DownloadIcon data-icon="inline-start" />
            Download PDF
          </Button>
        </div>
      </div>

      {exportError ? (
        <p
          role="alert"
          className="text-destructive border-border border-b px-4 py-2 text-xs"
        >
          {exportError}
        </p>
      ) : null}

      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={setScrollEl}
          className="flex min-h-0 flex-1 flex-col overflow-auto p-4"
        >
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
                margins={throttledPreview.margins}
                styles={throttledPreview.styles}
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
            className="border-border bg-background pointer-events-none absolute top-3 right-3 z-10 flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-md"
          >
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            Updating preview
          </div>
        ) : null}
      </div>
    </section>
  );
}
