import { useRef, useState, type ChangeEvent } from "react";
import { useDocumentStore } from "@/stores/document-store";
import { readMarkdownFile } from "@/features/editor/utils/read-markdown-file";

let latestImportRequest = 0;

function nextImportRequest() {
  return ++latestImportRequest;
}

export function useMarkdownImport(onDocumentOpened?: () => void) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const openDocument = useDocumentStore((state) => state.openDocument);
  const newDocument = useDocumentStore((state) => state.newDocument);

  async function importFile(file: File | undefined) {
    if (!file) return;
    setErrorMessage(null);
    const request = nextImportRequest();
    const startingRevision = useDocumentStore.getState().documentRevision;
    const result = await readMarkdownFile(file);
    if (
      request !== latestImportRequest ||
      startingRevision !== useDocumentStore.getState().documentRevision
    ) {
      return;
    }
    if (!result.ok) {
      setStatusMessage("");
      setErrorMessage(result.error);
      return;
    }
    openDocument(result.text, result.fileName);
    setStatusMessage(`Opened ${result.fileName}.`);
    onDocumentOpened?.();
  }

  function handleNewDocument() {
    setErrorMessage(null);
    newDocument();
    setStatusMessage("Started a new Markdown document.");
    onDocumentOpened?.();
  }

  function handleChooseFile() {
    fileInputRef.current?.click();
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    void importFile(event.target.files?.[0]);
    event.target.value = "";
  }

  return {
    fileInputRef,
    statusMessage,
    errorMessage,
    dismissError: () => setErrorMessage(null),
    importFile,
    handleNewDocument,
    handleChooseFile,
    handleFileChange,
  };
}
