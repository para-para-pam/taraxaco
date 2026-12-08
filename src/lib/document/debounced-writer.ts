export function createDebouncedWriter<T>(
  write: (value: T) => Promise<void>,
  delayMs: number,
  onError: (error: unknown) => void,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: T | undefined;
  let writing: Promise<void> | undefined;

  const flush = async (): Promise<void> => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    if (pending === undefined) {
      await writing?.catch(() => undefined);
      return;
    }

    const value = pending;
    pending = undefined;
    const currentWrite = appendWrite(writing, write, value);
    writing = currentWrite;
    try {
      await reportWrite(currentWrite, onError);
    } finally {
      if (writing === currentWrite) writing = undefined;
      if (pending !== undefined) await flush();
    }
  };

  return {
    schedule(value: T) {
      pending = value;
      if (timer !== undefined) clearTimeout(timer);
      timer = setTimeout(() => void flush(), delayMs);
    },
    flush,
    cancel() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      pending = undefined;
    },
  };
}

function appendWrite<T>(
  previous: Promise<void> | undefined,
  write: (value: T) => Promise<void>,
  value: T,
) {
  return (previous ?? Promise.resolve()).catch(() => undefined).then(() => write(value));
}

async function reportWrite(write: Promise<void>, onError: (error: unknown) => void) {
  try {
    await write;
    onError(null);
  } catch (error) {
    onError(error);
  }
}
