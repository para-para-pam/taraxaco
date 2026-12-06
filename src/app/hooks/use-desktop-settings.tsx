import { LoadingSettingsPanel } from "@/app/components/loading-settings-panel";
import { useCallback, useRef, useState } from "react";
import type {
  DesktopSettingsPanel,
  DesktopSettingsSection,
} from "@/features/preview/components/desktop-settings-panel";

function loadDesktopSettingsPanel() {
  return import("@/features/preview/components/desktop-settings-panel");
}

export function useDesktopSettings(isWide: boolean) {
  const [Panel, setPanel] = useState<typeof DesktopSettingsPanel | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [settingsSection, setSettingsSection] = useState<DesktopSettingsSection | null>(null);
  const [focusSettingsOnOpen, setFocusSettingsOnOpen] = useState(false);
  const settingsTrigger = useRef<HTMLElement | null>(null);
  const loadingPanel = useRef<HTMLElement | null>(null);
  const handleFocusHandled = useCallback(() => setFocusSettingsOnOpen(false), []);

  function closeSettings() {
    setSettingsSection(null);
    settingsTrigger.current?.focus();
  }

  function toggleSettings(trigger: HTMLElement, fromKeyboard: boolean) {
    settingsTrigger.current = trigger;
    setFocusSettingsOnOpen(fromKeyboard);
    setSettingsSection((current) => (current ? null : "page"));
    if (!Panel && !settingsSection) {
      setLoadError(false);
      void loadDesktopSettingsPanel().then(
        (module) => {
          setFocusSettingsOnOpen(
            shouldFocusLoadedPanel(loadingPanel.current, trigger, fromKeyboard),
          );
          setPanel(() => module.DesktopSettingsPanel);
        },
        () => setLoadError(true),
      );
    }
  }
  const settingsPanel =
    isWide && settingsSection ? (
      Panel ? (
        <Panel
          section={settingsSection}
          onSectionChange={setSettingsSection}
          onClose={closeSettings}
          focusOnOpen={focusSettingsOnOpen}
          onFocusHandled={handleFocusHandled}
        />
      ) : (
        <LoadingSettingsPanel
          panelRef={loadingPanel}
          loadError={loadError}
          focusOnOpen={focusSettingsOnOpen}
          onFocusHandled={handleFocusHandled}
          onClose={closeSettings}
        />
      )
    ) : null;

  return { settingsPanel, toggleSettings };
}

function shouldFocusLoadedPanel(
  placeholder: HTMLElement | null,
  trigger: HTMLElement,
  fromKeyboard: boolean,
): boolean {
  // Do not steal focus if the user moved outside the loading panel.
  if (placeholder) return placeholder.contains(document.activeElement);
  return fromKeyboard && document.activeElement === trigger;
}
