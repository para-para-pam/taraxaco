import { appConfig } from "@/config/app-config";
import { useSyncExternalStore } from "react";

export type Theme = "dark" | "light";

function getSnapshot(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function getServerSnapshot(): Theme {
  return "light";
}

function subscribe(onStoreChange: () => void): () => void {
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

/** Omit the theme to toggle the currently applied theme. */
function setAppTheme(theme?: Theme): void {
  const next = theme ?? (getSnapshot() === "dark" ? "light" : "dark");
  document.documentElement.classList.toggle("dark", next === "dark");
  try {
    localStorage.setItem(appConfig.storage.theme, next);
  } catch {
    // Keep theme switching available when storage is blocked or full.
  }
}

/** Subscribe to the theme initialized before paint in index.html. */
export function useAppTheme(): readonly [Theme, (theme?: Theme) => void] {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return [theme, setAppTheme];
}
