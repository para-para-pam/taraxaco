import { useCallback, useState } from "react";
import { downloadPdfBlob } from "@/lib/pdf/download-document-pdf";

export function usePreviewExport({
  previewInput,
  throttledPreview,
  hasDocument,
  markdown,
  fileName,
}: {
  previewInput: object;
  throttledPreview: object;
  hasDocument: boolean;
  markdown: string;
  fileName: string | null;
}) {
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

  const isCurrentPdf =
    pdfBlob !== null &&
    renderedInput === previewInput &&
    throttledPreview === previewInput &&
    !isUpdating;
  const canExport = hasDocument && markdown.trim().length > 0 && isCurrentPdf;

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

  return {
    exportError,
    isUpdating,
    canExport,
    handlePdfBlob,
    handleUpdatingChange,
    handleDownloadPdf,
  };
}
