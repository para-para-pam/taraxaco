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
    const currentWrite = (writing ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => write(value));
    writing = currentWrite;
    try {
      await currentWrite;
      onError(null);
    } catch (error) {
      onError(error);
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
