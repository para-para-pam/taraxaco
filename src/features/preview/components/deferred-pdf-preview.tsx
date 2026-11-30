import { Component, lazy, Suspense, useEffect, type ComponentProps, type ReactNode } from "react";
import type { PdfDocumentPreview } from "./pdf-document-preview";

type PreviewProps = ComponentProps<typeof PdfDocumentPreview>;
const LazyPdfDocumentPreview = lazy(async () => {
  const { PdfDocumentPreview } = await import("./pdf-document-preview");
  return { default: PdfDocumentPreview };
});

/** Keep the PDF renderer and Markdown engines out of an empty workspace. */
export function DeferredPdfPreview(props: PreviewProps) {
  const { markdown, renderKey, onPdfBlob, onUpdatingChange, onContentHeightChange } = props;
  const hasContent = Boolean(markdown.trim());
  useEffect(() => {
    if (hasContent) return;
    onPdfBlob(null, renderKey);
    onUpdatingChange(false);
    onContentHeightChange(0);
  }, [hasContent, renderKey, onPdfBlob, onUpdatingChange, onContentHeightChange]);

  if (!hasContent) return <PreviewMessage>{props.emptyMessage}</PreviewMessage>;
  return (
    <PreviewLoadBoundary
      onFailure={() => {
        onPdfBlob(null, renderKey);
        onUpdatingChange(false);
      }}
    >
      <Suspense fallback={<PreviewMessage>Loading preview…</PreviewMessage>}>
        <LazyPdfDocumentPreview {...props} />
      </Suspense>
    </PreviewLoadBoundary>
  );
}

function PreviewMessage({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="p-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

class PreviewLoadBoundary extends Component<
  { children: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    if (this.state.failed)
      return (
        <p role="alert" className="p-6 text-sm text-destructive">
          Could not load the preview. Reload the page to try again.
        </p>
      );
    return this.props.children;
  }
}
