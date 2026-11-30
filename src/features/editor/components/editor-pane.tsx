import { lazy, Suspense, useState } from "react";
import { DownloadIcon, FilePlusIcon, FolderOpenIcon, UploadIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useDocumentStore } from "@/stores/document-store";
import { MARKDOWN_ACCEPT } from "@/features/editor/utils/read-markdown-file";
import { downloadMarkdownSource } from "@/features/editor/utils/download-markdown-source";

import { useMarkdownImport } from "@/features/editor/hooks/use-markdown-import";
import { ImportError } from "./import-error";

const MarkdownSourceEditor = lazy(async () => {
  const module = await import("./markdown-source-editor");
  return { default: module.MarkdownSourceEditor };
});

export function EditorPane({ inert = false }: { inert?: boolean }) {
  const hasDocument = useDocumentStore((state) => state.hasDocument);
  const fileName = useDocumentStore((state) => state.fileName);
  const markdown = useDocumentStore((state) => state.markdown);
  const setMarkdown = useDocumentStore((state) => state.setMarkdown);

  const [isDragging, setIsDragging] = useState(false);
  const {
    fileInputRef,
    statusMessage,
    errorMessage,
    dismissError,
    importFile,
    handleNewDocument,
    handleChooseFile,
    handleFileChange,
  } = useMarkdownImport();

  function handleDragOver(event: React.DragEvent<HTMLElement>) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setIsDragging(true);
  }

  function handleDragLeave(event: React.DragEvent<HTMLElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setIsDragging(false);
  }

  function handleDrop(event: React.DragEvent<HTMLElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files[0];
    void importFile(file);
  }

  return (
    <section
      id="editor-pane"
      aria-labelledby="editor-heading"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      inert={inert || undefined}
      aria-hidden={inert || undefined}
      className={cn(
        "flex h-full min-h-0 w-full min-w-0 shrink-0 flex-col border-border bg-background",
        isDragging && "bg-accent/40 ring-2 ring-brand-500 ring-inset",
      )}
    >
      <div
        className={cn(
          "hidden min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-1 lg:flex",
          !hasDocument && "max-lg:min-h-0 max-lg:border-0 max-lg:bg-transparent max-lg:p-0",
        )}
      >
        <h2
          id="editor-heading"
          className="truncate text-xs font-medium text-muted-foreground max-lg:sr-only"
        >
          {hasDocument ? (fileName ?? "Untitled") : "Markdown"}
        </h2>
        {hasDocument ? (
          <div className="flex shrink-0 items-center gap-2 max-lg:w-[calc(50%-0.25rem)]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-lg:min-w-0 max-lg:flex-1"
              onClick={handleChooseFile}
            >
              <FolderOpenIcon data-icon="inline-start" />
              Open
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-lg:min-w-0 max-lg:flex-1"
              onClick={handleNewDocument}
            >
              <FilePlusIcon data-icon="inline-start" />
              New
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-lg:min-w-0 max-lg:flex-1"
              onClick={() => downloadMarkdownSource(markdown, fileName)}
            >
              <DownloadIcon data-icon="inline-start" />
              Download .md
            </Button>
          </div>
        ) : null}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={MARKDOWN_ACCEPT}
        className="hidden"
        onChange={handleFileChange}
      />

      {errorMessage ? <ImportError message={errorMessage} onDismiss={dismissError} /> : null}

      <div className="flex min-h-0 flex-1 flex-col p-2 lg:p-4">
        {hasDocument ? (
          <Suspense
            fallback={
              <div
                aria-hidden="true"
                className="min-h-0 flex-1 rounded-lg bg-card ring-1 ring-foreground/10"
              />
            }
          >
            <MarkdownSourceEditor
              id="markdown-source"
              value={markdown}
              onChange={setMarkdown}
              className="w-full overflow-hidden rounded-lg bg-card ring-1 ring-foreground/10 focus-within:ring-3 focus-within:ring-ring/50"
            />
          </Suspense>
        ) : (
          <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed border-border bg-card p-4 text-center lg:gap-4 lg:p-6">
            <UploadIcon aria-hidden="true" className="size-8 text-muted-foreground lg:size-10" />
            <div className="flex max-w-sm flex-col gap-1.5 lg:gap-2">
              <p className="text-sm font-medium text-foreground">
                Open a Markdown file to get started
              </p>
              <p className="text-xs text-muted-foreground lg:text-sm">
                Drag and drop a <code className="text-xs">.md</code> file here, choose one from your
                computer, or start a new document.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button type="button" variant="default" onClick={handleChooseFile}>
                <FolderOpenIcon data-icon="inline-start" />
                Choose file
              </Button>
              <Button type="button" variant="outline" onClick={handleNewDocument}>
                <FilePlusIcon data-icon="inline-start" />
                New Markdown
              </Button>
            </div>
          </div>
        )}
      </div>

      <div aria-live="polite" className="sr-only">
        {statusMessage}
      </div>
    </section>
  );
}
