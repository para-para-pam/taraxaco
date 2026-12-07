import { appConfig } from "@/config/app-config";
import { useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { DownloadIcon, Loader2, Settings2Icon } from "lucide-react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { MobileSettingsDrawer } from "./mobile-settings-drawer";
import { PreviewZoomSelect } from "./preview-zoom-select";
import { useDocumentStore } from "@/stores/document-store";
import { usePreviewExport } from "@/features/preview/hooks/use-preview-export";
import { getPaperDimensionsPx } from "@/lib/document/paper";
import { DeferredPdfPreview } from "./deferred-pdf-preview";
import { useThrottledValue } from "@/features/preview/hooks/use-throttled-value";
import { usePreviewZoom } from "@/features/preview/hooks/use-preview-zoom";
import { useDebouncedValue } from "@/features/preview/hooks/use-debounced-value";

const RASTER_SCALE_SETTLE_MS = 160;

interface PreviewPaneProps {
  inert?: boolean;
  mobileActionsContainer?: HTMLElement | null;
  settingsPanel?: ReactNode;
  onSettingsToggle?: (trigger: HTMLElement, fromKeyboard: boolean) => void;
}

export function PreviewPane({
  inert = false,
  mobileActionsContainer,
  settingsPanel,
  onSettingsToggle,
}: PreviewPaneProps) {
  const workspace = usePreviewWorkspace();
  return (
    <section
      id="preview-pane"
      aria-labelledby="preview-heading"
      inert={inert || undefined}
      aria-hidden={inert || undefined}
      className="flex h-full min-h-0 w-full min-w-0 shrink-0 flex-col bg-muted/40"
    >
      <PreviewToolbar
        workspace={workspace}
        settingsPanel={settingsPanel}
        onSettingsToggle={onSettingsToggle}
      />
      {mobileActionsContainer
        ? createPortal(<MobilePreviewActions workspace={workspace} />, mobileActionsContainer)
        : null}
      {workspace.exportError ? (
        <p role="alert" className="border-b border-border px-4 py-2 text-xs text-destructive">
          {workspace.exportError}
        </p>
      ) : null}
      <PreviewBody workspace={workspace} settingsPanel={settingsPanel} />
    </section>
  );
}

type PreviewWorkspace = ReturnType<typeof usePreviewWorkspace>;

function usePreviewWorkspace() {
  const {
    markdown,
    fileName,
    hasDocument,
    paperSize,
    orientation,
    previewInput,
    throttledPreview,
  } = usePreviewInput();
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const [contentHeightPx, setContentHeightPx] = useState(0);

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

  const {
    exportError,
    isUpdating,
    canExport,
    handlePdfBlob,
    handleUpdatingChange,
    handleDownloadPdf,
  } = usePreviewExport({ previewInput, throttledPreview, hasDocument, markdown, fileName });

  return {
    throttledPreview,
    scrollEl,
    setScrollEl,
    contentHeightPx,
    setContentHeightPx,
    zoomMode,
    setZoomMode,
    scale,
    paperWidthPx,
    paperHeightPx,
    rasterScale,
    emptyMessage,
    exportError,
    isUpdating,
    canExport,
    handlePdfBlob,
    handleUpdatingChange,
    handleDownloadPdf,
  };
}

function PreviewToolbar({
  workspace,
  settingsPanel,
  onSettingsToggle,
}: { workspace: PreviewWorkspace } & Pick<PreviewPaneProps, "settingsPanel" | "onSettingsToggle">) {
  const { zoomMode, setZoomMode, canExport, handleDownloadPdf } = workspace;
  return (
    <div className="hidden min-h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-1 lg:flex">
      <h2
        id="preview-heading"
        className="truncate text-xs font-medium text-muted-foreground max-lg:sr-only"
      >
        Document
      </h2>
      <div className="flex shrink-0 flex-wrap items-center gap-2 max-lg:contents">
        <PreviewSettingsButton settingsPanel={settingsPanel} onSettingsToggle={onSettingsToggle} />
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
  );
}

function MobilePreviewActions({ workspace }: { workspace: PreviewWorkspace }) {
  const { zoomMode, setZoomMode, canExport, handleDownloadPdf } = workspace;
  return (
    <>
      <MobileSettingsDrawer zoomMode={zoomMode} onZoomChange={setZoomMode} />
      <Button
        variant="default"
        size="icon"
        aria-label="Download PDF"
        disabled={!canExport}
        onClick={handleDownloadPdf}
      >
        <DownloadIcon />
      </Button>
    </>
  );
}

function PreviewBody({
  workspace,
  settingsPanel,
}: {
  workspace: PreviewWorkspace;
  settingsPanel: ReactNode;
}) {
  const {
    throttledPreview,
    scrollEl,
    setScrollEl,
    contentHeightPx,
    setContentHeightPx,
    scale,
    paperWidthPx,
    paperHeightPx,
    rasterScale,
    emptyMessage,
    isUpdating,
    handlePdfBlob,
    handleUpdatingChange,
  } = workspace;
  const scaledWidth = paperWidthPx * scale;
  const scaledHeight = Math.max(contentHeightPx, paperHeightPx) * scale;
  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <PreviewViewport
          setScrollEl={setScrollEl}
          scaledWidth={scaledWidth}
          scaledHeight={scaledHeight}
          paperWidthPx={paperWidthPx}
          scale={scale}
          previewProps={{
            markdown: throttledPreview.markdown,
            paperSize: throttledPreview.paperSize,
            orientation: throttledPreview.orientation,
            startH2OnNewPage: throttledPreview.startH2OnNewPage,
            margins: throttledPreview.margins,
            styles: throttledPreview.styles,
            renderKey: throttledPreview,
            scrollElement: scrollEl,
            displayScale: scale,
            rasterScale: rasterScale,
            emptyMessage: emptyMessage,
            onPdfBlob: handlePdfBlob,
            onUpdatingChange: handleUpdatingChange,
            onContentHeightChange: setContentHeightPx,
          }}
        />
        {isUpdating ? <PreviewUpdateStatus /> : null}
      </div>
      {settingsPanel}
    </div>
  );
}

function PreviewViewport({
  setScrollEl,
  scaledWidth,
  scaledHeight,
  paperWidthPx,
  scale,
  previewProps,
}: {
  setScrollEl: (element: HTMLDivElement | null) => void;
  scaledWidth: number;
  scaledHeight: number;
  paperWidthPx: number;
  scale: number;
  previewProps: ComponentProps<typeof DeferredPdfPreview>;
}) {
  return (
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
          <DeferredPdfPreview {...previewProps} />
        </div>
      </div>
    </div>
  );
}

function PreviewSettingsButton({
  settingsPanel,
  onSettingsToggle,
}: {
  settingsPanel: ReactNode;
  onSettingsToggle?: (trigger: HTMLElement, fromKeyboard: boolean) => void;
}) {
  return (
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
  );
}

function usePreviewInput() {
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

  return {
    markdown,
    fileName,
    hasDocument,
    paperSize,
    orientation,
    previewInput,
    throttledPreview,
  };
}

function PreviewUpdateStatus() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute top-3 right-3 z-10 flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs shadow-sm"
    >
      <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />
      Updating preview
    </div>
  );
}
