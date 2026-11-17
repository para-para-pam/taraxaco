import { lazy, Suspense, useRef, useState } from "react";
import { FilePlusIcon, FolderOpenIcon, UploadIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { useDocumentStore } from "@/lib/document-store";
import {
  MARKDOWN_ACCEPT,
  readMarkdownFile,
} from "@/lib/read-markdown-file";

const MarkdownSourceEditor = lazy(async () => {
  const module = await import("./markdown-source-editor");
  return { default: module.MarkdownSourceEditor };
});

export function EditorPane({ inert = false }: { inert?: boolean }) {
  const hasDocument = useDocumentStore((state) => state.hasDocument);
  const fileName = useDocumentStore((state) => state.fileName);
  const markdown = useDocumentStore((state) => state.markdown);
  const openDocument = useDocumentStore((state) => state.openDocument);
  const setMarkdown = useDocumentStore((state) => state.setMarkdown);
  const newDocument = useDocumentStore((state) => state.newDocument);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  async function importFile(file: File | undefined) {
    if (!file) {
      return;
    }

    const result = await readMarkdownFile(file);
    if (!result.ok) {
      setStatusMessage(result.error);
      return;
    }

    openDocument(result.text, result.fileName);
    setStatusMessage(`Opened ${result.fileName}.`);
  }

  function handleNewDocument() {
    newDocument();
    setStatusMessage("Started a new Markdown document.");
  }

  function handleChooseFile() {
    fileInputRef.current?.click();
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    void importFile(file);
    event.target.value = "";
  }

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
        "bg-background flex w-1/2 shrink-0 flex-col border-border lg:h-full lg:min-h-0 lg:w-auto lg:border-r",
        inert && "max-lg:h-0 max-lg:overflow-hidden",
        isDragging && "bg-accent/40 ring-2 ring-inset ring-brand-500",
      )}
    >
      <div
        className={cn(
          "border-border bg-background flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-1",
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
          </div>
        ) : null}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={MARKDOWN_ACCEPT}
        className="sr-only"
        onChange={handleFileChange}
      />

      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col p-4",
          hasDocument && "max-lg:min-h-[calc(100dvh-11rem)]",
        )}
      >
        {hasDocument ? (
          <>
            <label htmlFor="markdown-source" className="sr-only">
              Markdown source
            </label>
            <Suspense
              fallback={
                <div
                  aria-hidden="true"
                  className="bg-card ring-foreground/10 min-h-48 flex-1 rounded-lg ring-1"
                />
              }
            >
              <MarkdownSourceEditor
                id="markdown-source"
                value={markdown}
                onChange={setMarkdown}
                className="bg-card ring-foreground/10 w-full overflow-hidden rounded-lg ring-1 focus-within:ring-3 focus-within:ring-ring/50"
              />
            </Suspense>
          </>
        ) : (
          <div className="border-border bg-card flex w-full flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed p-4 text-center lg:min-h-48 lg:flex-1 lg:gap-4 lg:p-6">
            <UploadIcon
              aria-hidden="true"
              className="size-8 text-muted-foreground lg:size-10"
            />
            <div className="flex max-w-sm flex-col gap-1.5 lg:gap-2">
              <p className="text-sm font-medium text-foreground">
                Open a Markdown file to get started
              </p>
              <p className="text-muted-foreground text-xs lg:text-sm">
                Drag and drop a <code className="text-xs">.md</code> file here,
                choose one from your computer, or start a new document.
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
