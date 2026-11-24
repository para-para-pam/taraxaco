import { useSyncExternalStore } from "react";

/** Create hooks at module scope so their subscriptions stay stable. */
export function createMediaQueryHook(query: string): () => boolean {
  let media: MediaQueryList | undefined;

  function getMedia(): MediaQueryList | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }
    return (media ??= window.matchMedia(query));
  }

  function subscribe(onStoreChange: () => void): () => void {
    const mediaQuery = getMedia();
    mediaQuery?.addEventListener("change", onStoreChange);
    return () => mediaQuery?.removeEventListener("change", onStoreChange);
  }

  function getSnapshot(): boolean {
    return getMedia()?.matches ?? false;
  }

  function getServerSnapshot(): boolean {
    return false;
  }

  return function useMediaQuery(): boolean {
    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  };
}
