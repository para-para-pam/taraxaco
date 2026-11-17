import { DownloadIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  getDocumentFontFamily,
  getPaperAspectRatio,
  useDocumentStore,
} from "@/lib/document-store";
import { markdownToPreviewBlocks } from "@/lib/preview-blocks";
import { PageSettingsDialog } from "@/features/preview/page-settings-dialog";
import { StyleSettingsDialog } from "@/features/preview/style-settings-dialog";

export function PreviewPane({ inert = false }: { inert?: boolean }) {
  const markdown = useDocumentStore((state) => state.markdown);
  const hasDocument = useDocumentStore((state) => state.hasDocument);
  const paperSize = useDocumentStore((state) => state.paperSize);
  const orientation = useDocumentStore((state) => state.orientation);
  const margins = useDocumentStore((state) => state.margins);
  const styles = useDocumentStore((state) => state.styles);

  const blocks = hasDocument ? markdownToPreviewBlocks(markdown) : [];
  const aspectRatio = getPaperAspectRatio(paperSize, orientation);
  const fontFamily = getDocumentFontFamily(styles.font);

  function headingFontSize(level: 1 | 2 | 3): number {
    if (level === 1) return styles.heading1Size;
    if (level === 2) return styles.heading2Size;
    return styles.heading3Size;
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
        <div className="flex shrink-0 items-center gap-2 max-lg:contents">
          <div className="flex items-center gap-2 max-lg:w-[calc(50%-0.25rem)]">
            <PageSettingsDialog />
            <StyleSettingsDialog />
          </div>
          <Button
            type="button"
            variant="default"
            size="sm"
            className="max-lg:w-[calc(50%-0.25rem)]"
          >
            <DownloadIcon data-icon="inline-start" />
            Download PDF
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto p-4">
        <article
          className="w-full max-w-xl shrink-0 self-center overflow-hidden shadow-md ring-1 ring-brand-600/40"
          style={{
            aspectRatio,
            backgroundColor: styles.background,
            color: styles.foreground,
            fontFamily,
          }}
        >
          <div
            className="flex h-full flex-col gap-3 overflow-hidden"
            style={{
              paddingTop: `${margins.top}mm`,
              paddingRight: `${margins.right}mm`,
              paddingBottom: `${margins.bottom}mm`,
              paddingLeft: `${margins.left}mm`,
            }}
          >
            {!hasDocument || blocks.length === 0 ? (
              <p
                className="leading-relaxed opacity-60"
                style={{ fontSize: `${styles.paragraphSize}px` }}
              >
                {hasDocument
                  ? "Start writing Markdown to see the preview."
                  : "Open or create a Markdown file to preview the document."}
              </p>
            ) : (
              blocks.map((block, index) => {
                if (block.type === "heading") {
                  const Tag = `h${block.level}` as "h1" | "h2" | "h3";
                  return (
                    <Tag
                      key={`${block.type}-${index}`}
                      className="leading-snug font-medium tracking-tight"
                      style={{ fontSize: `${headingFontSize(block.level)}px` }}
                    >
                      {block.text}
                    </Tag>
                  );
                }

                return (
                  <p
                    key={`${block.type}-${index}`}
                    className="leading-relaxed"
                    style={{ fontSize: `${styles.paragraphSize}px` }}
                  >
                    {block.text}
                  </p>
                );
              })
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
