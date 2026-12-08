import { useRef, useState, type ChangeEvent } from "react";
import { useDocumentStore } from "@/stores/document-store";
import { readLatestMarkdownImport } from "@/features/editor/utils/markdown-import-reader";

let latestImportRequest = 0;

function nextImportRequest() {
  return ++latestImportRequest;
}

export function useMarkdownImport(onDocumentOpened?: () => void) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const newDocument = useDocumentStore((state) => state.newDocument);
  const importFile = useImportFile(setStatusMessage, setErrorMessage, onDocumentOpened);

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

function useImportFile(
  setStatusMessage: (message: string) => void,
  setErrorMessage: (message: string | null) => void,
  onDocumentOpened?: () => void,
) {
  const openDocument = useDocumentStore((state) => state.openDocument);

  async function importFile(file: File | undefined) {
    if (!file) return;
    setErrorMessage(null);
    const request = nextImportRequest();
    const startingRevision = useDocumentStore.getState().documentRevision;
    const isCurrent = () =>
      request === latestImportRequest &&
      startingRevision === useDocumentStore.getState().documentRevision;
    const result = await readLatestMarkdownImport(file, isCurrent);
    if (!result || !isCurrent()) {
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

  return importFile;
}
