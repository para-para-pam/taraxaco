import { useEffect } from "react";

export function MockPdfDocumentPreview({
  markdown,
  renderKey,
  displayScale,
  rasterScale,
  startH2OnNewPage,
  onPdfBlob,
  onUpdatingChange,
}: {
  markdown: string;
  renderKey: object;
  displayScale: number;
  rasterScale: number;
  startH2OnNewPage?: boolean;
  onPdfBlob: (blob: Blob | null, renderKey: object) => void;
  onUpdatingChange?: (updating: boolean) => void;
}) {
  useEffect(() => {
    const blob =
      markdown.trim() && !markdown.includes("NOTREADY")
        ? new Blob([`%PDF-1.4 h2:${startH2OnNewPage ? "on" : "off"}`], {
            type: "application/pdf",
          })
        : null;
    onPdfBlob(blob, renderKey);
    onUpdatingChange?.(markdown.includes("UPDATING"));
  }, [markdown, onPdfBlob, onUpdatingChange, renderKey, startH2OnNewPage]);

  return (
    <div
      data-preview-status={markdown.trim() ? "ready" : "idle"}
      data-testid="pdf-preview"
      data-layout-scale={displayScale}
      data-raster-scale={rasterScale}
    >
      <canvas className="pdf-page" />
    </div>
  );
}
