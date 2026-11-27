import { useEffect, useRef, useState } from "react";
import { getDocument, GlobalWorkerOptions, type PDFDocumentLoadingTask } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { DocumentStyles, PageMargins, PageOrientation, PaperSize } from "@/lib/document-types";
import { createDocumentPdfBlob } from "@/lib/pdf/download-document-pdf";
import { getPaperDimensionsPx } from "@/lib/paper";
import { AccessibleDocumentPreview } from "./accessible-document-preview";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type PreviewStatus = "idle" | "loading" | "ready" | "error";

interface PdfDocumentPreviewProps {
  markdown: string;
  paperSize: PaperSize;
  orientation: PageOrientation;
  margins: PageMargins;
  styles: DocumentStyles;
  renderKey: object;
  emptyMessage: string;
  onPdfBlob: (blob: Blob | null, renderKey: object) => void;
  onUpdatingChange: (updating: boolean) => void;
  onContentHeightChange: (heightPx: number) => void;
}

export function PdfDocumentPreview({
  markdown,
  paperSize,
  orientation,
  margins,
  styles,
  renderKey,
  emptyMessage,
  onPdfBlob,
  onUpdatingChange,
  onContentHeightChange,
}: PdfDocumentPreviewProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<PreviewStatus>("idle");
  const [message, setMessage] = useState<string | null>(emptyMessage);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    const pageHost = host;

    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;

    function publishHeight() {
      onContentHeightChange(frameRef.current?.scrollHeight ?? pageHost.scrollHeight);
    }

    async function renderPreview() {
      const hasPages = pageHost.childElementCount > 0;

      if (!markdown.trim()) {
        pageHost.replaceChildren();
        onPdfBlob(null, renderKey);
        onUpdatingChange(false);
        setIsError(false);
        setStatus("idle");
        setMessage(emptyMessage);
        publishHeight();
        return;
      }

      if (hasPages) {
        onUpdatingChange(true);
        setIsError(false);
        setMessage(null);
      } else {
        onUpdatingChange(false);
        setIsError(false);
        setStatus("loading");
        setMessage("Rendering preview…");
      }

      try {
        const blob = await createDocumentPdfBlob({
          markdown,
          paperSize,
          orientation,
          margins,
          styles,
        });
        if (cancelled) {
          return;
        }

        const data = new Uint8Array(await blob.arrayBuffer());
        if (cancelled) {
          return;
        }

        loadingTask = getDocument({ data, disableWorkerRendering: true });
        const pdf = await loadingTask.promise;
        if (cancelled) {
          return;
        }

        const paper = getPaperDimensionsPx(paperSize, orientation);
        const pageWidth = Math.round(paper.widthPx);
        const pageHeight = Math.round(paper.heightPx);
        const pixelRatio = window.devicePixelRatio || 1;
        const nextPages = document.createDocumentFragment();

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          const page = await pdf.getPage(pageNumber);
          if (cancelled) {
            return;
          }

          const unscaled = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: (pageWidth / unscaled.width) * pixelRatio,
          });
          const canvas = document.createElement("canvas");
          canvas.setAttribute("aria-hidden", "true");
          canvas.className =
            "pdf-page mb-4 block bg-white shadow-md outline outline-[#e17100]/40 last:mb-0";
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.style.width = `${pageWidth}px`;
          canvas.style.height = `${pageHeight}px`;
          await page.render({ canvas, viewport }).promise;
          if (cancelled) {
            return;
          }
          nextPages.append(canvas);
        }

        if (cancelled) {
          return;
        }

        pageHost.replaceChildren(nextPages);
        onPdfBlob(blob, renderKey);
        onUpdatingChange(false);
        setIsError(false);
        setStatus("ready");
        setMessage(null);
        publishHeight();
      } catch (error) {
        if (cancelled) {
          return;
        }
        const text = error instanceof Error ? error.message : "Could not render the preview.";
        onUpdatingChange(false);
        setIsError(true);
        setMessage(text);
        if (pageHost.childElementCount === 0) {
          onPdfBlob(null, renderKey);
          setStatus("error");
          onContentHeightChange(0);
          return;
        }
        setStatus("ready");
        publishHeight();
      }
    }

    void renderPreview();

    return () => {
      cancelled = true;
      void loadingTask?.destroy();
    };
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
  ]);

  return (
    <div ref={frameRef} data-preview-status={status} className="flex flex-col items-center">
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
      <div ref={hostRef} aria-hidden="true" />
      {markdown.trim() ? <AccessibleDocumentPreview markdown={markdown} /> : null}
    </div>
  );
}
