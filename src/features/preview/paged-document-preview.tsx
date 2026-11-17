import { useEffect, useRef, useState } from "react";
import { markdownToHtml } from "@/lib/markdown/markdown-to-html";
import { buildDocumentPageCss } from "@/lib/paper";
import type {
  DocumentStyles,
  PageMargins,
  PageOrientation,
  PaperSize,
} from "@/lib/document-store";

export interface PagedDocumentPreviewProps {
  markdown: string;
  hasDocument: boolean;
  paperSize: PaperSize;
  orientation: PageOrientation;
  margins: PageMargins;
  styles: DocumentStyles;
  emptyMessage: string;
  onContentHeightChange?: (heightPx: number) => void;
}

function removePagedJsStyles(): void {
  document
    .querySelectorAll("style[data-pagedjs-inserted-styles]")
    .forEach((node) => node.remove());
}

/**
 * Renders Markdown into real paper pages via Paged.js.
 * React does not reconcile the page DOM — Paged.js owns it.
 */
export function PagedDocumentPreview({
  markdown,
  hasDocument,
  paperSize,
  orientation,
  margins,
  styles,
  emptyMessage,
  onContentHeightChange,
}: PagedDocumentPreviewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const onHeightRef = useRef(onContentHeightChange);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">(
    "idle",
  );

  useEffect(() => {
    onHeightRef.current = onContentHeightChange;
  }, [onContentHeightChange]);

  useEffect(() => {
    const hostEl = hostRef.current;
    if (!hostEl) {
      return;
    }

    let cancelled = false;
    let destroyPolisher: (() => void) | undefined;
    let heightObserver: ResizeObserver | undefined;

    async function render(host: HTMLDivElement) {
      setStatus("loading");
      host.replaceChildren();

      try {
        const html = await markdownToHtml(markdown);
        if (cancelled) {
          return;
        }

        const { Previewer } = await import("pagedjs");
        if (cancelled) {
          return;
        }

        removePagedJsStyles();

        const content = document.createElement("div");
        content.className = "taraxaco-document";
        if (html.trim()) {
          content.innerHTML = html;
        } else {
          const placeholder = document.createElement("p");
          placeholder.className = "taraxaco-empty";
          placeholder.style.opacity = "0.6";
          placeholder.textContent = emptyMessage;
          content.appendChild(placeholder);
        }

        const css = buildDocumentPageCss({
          paperSize,
          orientation,
          margins,
          styles,
        });
        const sheetGapCss = `
.pagedjs_pages {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}
.taraxaco-empty {
  margin: 0;
}
`;

        const previewer = new Previewer();
        destroyPolisher = () => {
          previewer.polisher.destroy();
        };

        await previewer.preview(
          content,
          [
            {
              [`taraxaco-document-${paperSize}-${orientation}`]:
                css + sheetGapCss,
            },
          ],
          host,
        );

        if (cancelled) {
          destroyPolisher();
          removePagedJsStyles();
          return;
        }

        setStatus("ready");
        onHeightRef.current?.(host.scrollHeight);

        heightObserver = new ResizeObserver(() => {
          onHeightRef.current?.(host.scrollHeight);
        });
        heightObserver.observe(host);
      } catch {
        if (!cancelled) {
          setStatus("error");
          host.replaceChildren();
          const error = document.createElement("p");
          error.className = "taraxaco-empty";
          error.style.opacity = "0.6";
          error.textContent = hasDocument
            ? "Could not render the document preview."
            : emptyMessage;
          host.appendChild(error);
        }
      }
    }

    void render(hostEl);

    return () => {
      cancelled = true;
      heightObserver?.disconnect();
      destroyPolisher?.();
      removePagedJsStyles();
    };
  }, [
    markdown,
    hasDocument,
    paperSize,
    orientation,
    margins,
    styles,
    emptyMessage,
  ]);

  return (
    <div
      ref={hostRef}
      className="taraxaco-paged-host"
      data-preview-status={status}
      aria-busy={status === "loading" || undefined}
    />
  );
}
