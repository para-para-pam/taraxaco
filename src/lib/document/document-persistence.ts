export interface SavedDocument {
  hasDocument: boolean;
  fileName: string | null;
  markdown: string;
}

const DATABASE_NAME = "taraxaco-autosave";
const DATABASE_VERSION = 1;
const STORE_NAME = "documents";
const DOCUMENT_KEY = "current";

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable in this browser."));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open document storage."));
    request.onblocked = () => reject(new Error("Document storage upgrade is blocked."));
  });
}

export async function loadSavedDocument(): Promise<SavedDocument | null> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database
        .transaction(STORE_NAME, "readonly")
        .objectStore(STORE_NAME)
        .get(DOCUMENT_KEY);
      request.onsuccess = () => {
        const record = request.result as ({ key: string } & SavedDocument) | undefined;
        resolve(
          record
            ? {
                hasDocument: record.hasDocument,
                fileName: record.fileName,
                markdown: record.markdown,
              }
            : null,
        );
      };
      request.onerror = () =>
        reject(request.error ?? new Error("Could not read the saved document."));
    });
  } finally {
    database.close();
  }
}

export async function saveDocument(value: SavedDocument): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put({ key: DOCUMENT_KEY, ...value });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Could not save the document."));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Document save was interrupted."));
    });
  } finally {
    database.close();
  }
}
