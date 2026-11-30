import type { RefObject } from "react";
import { Button } from "@/components/ui/button";

export function LoadingSettingsPanel({
  panelRef,
  loadError,
  focusOnOpen,
  onFocusHandled,
  onClose,
}: {
  panelRef: RefObject<HTMLElement | null>;
  loadError: boolean;
  focusOnOpen: boolean;
  onFocusHandled: () => void;
  onClose: () => void;
}) {
  return (
    <aside
      ref={panelRef}
      id="desktop-document-settings"
      aria-label="Document settings"
      className="h-full w-72 max-w-[50%] shrink-0 border-l border-border p-4"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <p role={loadError ? "alert" : "status"}>
        {loadError
          ? "Could not load settings. Reload the page to try again."
          : "Loading document settings…"}
      </p>
      <Button
        variant="secondary"
        size="sm"
        autoFocus={focusOnOpen}
        onFocus={focusOnOpen ? onFocusHandled : undefined}
        onClick={onClose}
      >
        Close document settings
      </Button>
    </aside>
  );
}
