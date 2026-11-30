import { useRef, useState } from "react";
import {
  DesktopSettingsPanel,
  type DesktopSettingsSection,
} from "@/features/preview/components/desktop-settings-panel";

export function useDesktopSettings(isWide: boolean) {
  const [settingsSection, setSettingsSection] = useState<DesktopSettingsSection | null>(null);
  const [focusSettingsOnOpen, setFocusSettingsOnOpen] = useState(false);
  const settingsTrigger = useRef<HTMLElement | null>(null);

  function closeSettings() {
    setSettingsSection(null);
    settingsTrigger.current?.focus();
  }

  function toggleSettings(trigger: HTMLElement, fromKeyboard: boolean) {
    settingsTrigger.current = trigger;
    setFocusSettingsOnOpen(fromKeyboard);
    setSettingsSection((current) => (current ? null : "page"));
  }
  const settingsPanel =
    isWide && settingsSection ? (
      <DesktopSettingsPanel
        section={settingsSection}
        onSectionChange={setSettingsSection}
        onClose={closeSettings}
        focusOnOpen={focusSettingsOnOpen}
      />
    ) : null;

  return { settingsPanel, toggleSettings };
}
