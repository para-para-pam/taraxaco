import { useDeferredValue, useState } from "react";
import { DownloadIcon } from "lucide-react";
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
import { downloadDocumentPdf } from "@/lib/pdf/download-document-pdf";
import { getPaperDimensionsPx } from "@/lib/paper";
import { PageSettingsDialog } from "@/features/preview/page-settings-dialog";
import { StyleSettingsDialog } from "@/features/preview/style-settings-dialog";
import { PagedDocumentPreview } from "@/features/preview/paged-document-preview";
import {
  PREVIEW_ZOOM_OPTIONS,
  usePreviewZoom,
  type PreviewZoomMode,
} from "@/features/preview/use-preview-zoom";

export function PreviewPane({ inert = false }: { inert?: boolean }) {
  const markdown = useDocumentStore((state) => state.markdown);
  const hasDocument = useDocumentStore((state) => state.hasDocument);
  const fileName = useDocumentStore((state) => state.fileName);
  const paperSize = useDocumentStore((state) => state.paperSize);
  const orientation = useDocumentStore((state) => state.orientation);
  const margins = useDocumentStore((state) => state.margins);
  const styles = useDocumentStore((state) => state.styles);

  const deferredMarkdown = useDeferredValue(markdown);
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const [contentHeightPx, setContentHeightPx] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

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

  const canExport = hasDocument && markdown.trim().length > 0 && !isExporting;

  const scaledWidth = paperWidthPx * scale;
  const scaledHeight = Math.max(contentHeightPx, paperHeightPx) * scale;

  async function handleDownloadPdf() {
    if (!canExport) {
      return;
    }

    setExportError(null);
    setIsExporting(true);
    try {
      await downloadDocumentPdf({
        markdown,
        paperSize,
        orientation,
        margins,
        styles,
        fileName,
      });
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : "Could not export the PDF.",
      );
    } finally {
      setIsExporting(false);
    }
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
          className="truncate text-xs font-medium text-muted-foreground max-lg:sr-only"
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
                  <SelectItem key={String(option.value)} value={String(option.value)}>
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
            aria-busy={isExporting || undefined}
            onClick={() => {
              void handleDownloadPdf();
            }}
          >
            <DownloadIcon data-icon="inline-start" />
            {isExporting ? "Downloading…" : "Download PDF"}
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
            <PagedDocumentPreview
              markdown={deferredMarkdown}
              hasDocument={hasDocument}
              paperSize={paperSize}
              orientation={orientation}
              margins={margins}
              styles={styles}
              emptyMessage={emptyMessage}
              onContentHeightChange={setContentHeightPx}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
