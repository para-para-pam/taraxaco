import { useEffect, useRef } from "react";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageSettingsFields } from "./page-settings-fields";
import { StyleSettingsFields } from "./style-settings-fields";

export type DesktopSettingsSection = "page" | "styles";

export function DesktopSettingsPanel({
  section,
  onSectionChange,
  onClose,
  focusOnOpen,
  onFocusHandled,
}: DesktopSettingsPanelProps) {
  return (
    <aside
      id="desktop-document-settings"
      aria-labelledby="desktop-settings-heading"
      className="flex h-full min-h-0 w-72 max-w-[50%] min-w-0 shrink-0 flex-col border-l border-border bg-background"
      onKeyDown={(event) => {
        // Base UI consumes Escape in an open select before it reaches this region.
        if (event.key === "Escape" && !event.defaultPrevented) {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <DesktopSettingsHeader onClose={onClose} />
      <DesktopSettingsTabs
        section={section}
        onSectionChange={onSectionChange}
        focusOnOpen={focusOnOpen}
        onFocusHandled={onFocusHandled}
      />
    </aside>
  );
}

function DesktopSettingsHeader({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex min-h-12 shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-1">
      <h2 id="desktop-settings-heading" className="min-w-0 truncate text-sm font-medium">
        Document settings
      </h2>
      <Button variant="secondary" size="sm" aria-label="Close document settings" onClick={onClose}>
        <XIcon data-icon="inline-start" />
        Close
      </Button>
    </div>
  );
}

function useSettingsTabFocus(
  section: DesktopSettingsSection,
  focusOnOpen: boolean,
  onFocusHandled: () => void,
) {
  const pageTab = useRef<HTMLButtonElement>(null);
  const stylesTab = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (focusOnOpen) {
      (section === "page" ? pageTab : stylesTab).current?.focus();
      // Consume the request so responsive remounts do not repeat the handoff.
      onFocusHandled();
    }
  }, [section, focusOnOpen, onFocusHandled]);
  return { pageTab, stylesTab };
}

type DesktopSettingsPanelProps = {
  section: DesktopSettingsSection;
  onSectionChange: (section: DesktopSettingsSection) => void;
  onClose: () => void;
  focusOnOpen: boolean;
  onFocusHandled: () => void;
};

function DesktopSettingsTabs({
  section,
  onSectionChange,
  focusOnOpen,
  onFocusHandled,
}: Omit<DesktopSettingsPanelProps, "onClose">) {
  const { pageTab, stylesTab } = useSettingsTabFocus(section, focusOnOpen, onFocusHandled);
  return (
    <Tabs
      value={section}
      onValueChange={(value) => {
        if (value === "page" || value === "styles") onSectionChange(value);
      }}
      className="min-h-0 flex-1"
    >
      <div className="shrink-0 px-4 pt-3">
        <TabsList className="w-full" activateOnFocus aria-label="Document settings sections">
          <TabsTrigger ref={pageTab} value="page">
            Page
          </TabsTrigger>
          <TabsTrigger ref={stylesTab} value="styles">
            Styles
          </TabsTrigger>
        </TabsList>
        <p className="mt-3 text-xs text-muted-foreground">Preview updates automatically</p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
        <TabsContent value="page" className="flex flex-col gap-4 pt-2">
          <PageSettingsFields />
        </TabsContent>
        <TabsContent value="styles" className="flex flex-col gap-4 pt-2">
          <StyleSettingsFields />
        </TabsContent>
      </div>
    </Tabs>
  );
}
