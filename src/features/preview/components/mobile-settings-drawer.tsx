import { useId, useRef, useState } from "react";
import { Settings2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PreviewZoomMode } from "@/features/preview/hooks/use-preview-zoom";
import type { MobileSettingsContent } from "./mobile-settings-content";

function loadMobileSettingsContent() {
  return import("./mobile-settings-content");
}

export function MobileSettingsDrawer({
  zoomMode,
  onZoomChange,
}: {
  zoomMode: PreviewZoomMode;
  onZoomChange: (value: PreviewZoomMode) => void;
}) {
  const [Content, setContent] = useState<typeof MobileSettingsContent | null>(null);
  const [open, setOpen] = useState(false);
  const [focusOnOpen, setFocusOnOpen] = useState(false);
  const [error, setError] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  async function openSettings(fromKeyboard: boolean) {
    setFocusOnOpen(fromKeyboard);
    setError(false);
    setOpen(true);
    if (Content) return;
    try {
      const module = await loadMobileSettingsContent();
      setContent(() => module.MobileSettingsContent);
    } catch {
      setError(true);
      setOpen(false);
    }
  }

  return (
    <>
      <Button
        ref={triggerRef}
        variant="ghost"
        size="icon"
        aria-label="Document settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open && Content ? id : undefined}
        aria-busy={open && !Content}
        onClick={(event) => void openSettings(event.detail === 0)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
        }}
      >
        <Settings2Icon />
      </Button>
      <SettingsLoadStatus loading={open && !Content} error={error} />
      {Content ? (
        <Content
          open={open}
          onOpenChange={setOpen}
          focusOnOpen={focusOnOpen}
          triggerRef={triggerRef}
          id={id}
          zoomMode={zoomMode}
          onZoomChange={onZoomChange}
        />
      ) : null}
    </>
  );
}

function SettingsLoadStatus({ loading, error }: { loading: boolean; error: boolean }) {
  return (
    <>
      {loading ? (
        <span role="status" className="sr-only">
          Loading document settings…
        </span>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          Could not load settings. Reload the page to try again.
        </p>
      ) : null}
    </>
  );
}
