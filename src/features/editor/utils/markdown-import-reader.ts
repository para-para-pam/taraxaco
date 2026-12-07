import { readMarkdownFile } from "./read-markdown-file";

type ImportResult = Awaited<ReturnType<typeof readMarkdownFile>> | undefined;

interface ImportRead {
  file: File;
  isCurrent: () => boolean;
  resolve: (result: ImportResult) => void;
  reject: (error: unknown) => void;
}

// Shared by every import control: one active read and only the latest pending file.
let reading = false;
let pending: ImportRead | undefined;

export function readLatestMarkdownImport(
  file: File,
  isCurrent: () => boolean,
): Promise<ImportResult> {
  return new Promise((resolve, reject) => {
    const request = { file, isCurrent, resolve, reject };
    if (reading) {
      pending?.resolve(undefined);
      pending = request;
    } else {
      void startRead(request);
    }
  });
}

async function startRead(request: ImportRead): Promise<void> {
  reading = true;
  try {
    request.resolve(request.isCurrent() ? await readMarkdownFile(request.file) : undefined);
  } catch (error) {
    request.reject(error);
  } finally {
    reading = false;
    const next = pending;
    pending = undefined;
    if (next) void startRead(next);
  }
}
