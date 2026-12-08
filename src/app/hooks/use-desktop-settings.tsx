import { DesktopSettingsContent } from "@/app/components/desktop-settings-content";
import { useCallback, useRef, useState } from "react";
import type {
  DesktopSettingsPanel,
  DesktopSettingsSection,
} from "@/features/preview/components/desktop-settings-panel";

function loadDesktopSettingsPanel() {
  return import("@/features/preview/components/desktop-settings-panel");
}

export function useDesktopSettings(isWide: boolean) {
  const [settingsSection, setSettingsSection] = useState<DesktopSettingsSection | null>(null);
  const [focusSettingsOnOpen, setFocusSettingsOnOpen] = useState(false);
  const settingsTrigger = useRef<HTMLElement | null>(null);
  const { Panel, loadError, loadingPanel, loadPanel } =
    useDesktopSettingsLoader(setFocusSettingsOnOpen);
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
      loadPanel(trigger, fromKeyboard);
    }
  }
  return {
    settingsPanel:
      isWide && settingsSection ? (
        <DesktopSettingsContent
          settingsSection={settingsSection}
          Panel={Panel}
          setSettingsSection={setSettingsSection}
          closeSettings={closeSettings}
          focusSettingsOnOpen={focusSettingsOnOpen}
          handleFocusHandled={handleFocusHandled}
          loadingPanel={loadingPanel}
          loadError={loadError}
        />
      ) : null,
    toggleSettings,
  };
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

function useDesktopSettingsLoader(setFocusSettingsOnOpen: (focus: boolean) => void) {
  const [Panel, setPanel] = useState<typeof DesktopSettingsPanel | null>(null);
  const [loadError, setLoadError] = useState(false);
  const loadingPanel = useRef<HTMLElement | null>(null);
  function loadPanel(trigger: HTMLElement, fromKeyboard: boolean) {
    setLoadError(false);
    void loadDesktopSettingsPanel().then(
      (module) => {
        setFocusSettingsOnOpen(shouldFocusLoadedPanel(loadingPanel.current, trigger, fromKeyboard));
        setPanel(() => module.DesktopSettingsPanel);
      },
      () => setLoadError(true),
    );
  }
  return { Panel, loadError, loadingPanel, loadPanel };
}
