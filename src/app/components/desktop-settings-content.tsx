import { LoadingSettingsPanel } from "./loading-settings-panel";
import type {
  DesktopSettingsPanel,
  DesktopSettingsSection,
} from "@/features/preview/components/desktop-settings-panel";

type SettingsPanelState = {
  settingsSection: DesktopSettingsSection;
  Panel: typeof DesktopSettingsPanel | null;
  setSettingsSection: (section: DesktopSettingsSection) => void;
  closeSettings: () => void;
  focusSettingsOnOpen: boolean;
  handleFocusHandled: () => void;
  loadingPanel: import("react").RefObject<HTMLElement | null>;
  loadError: boolean;
};
export function DesktopSettingsContent({
  settingsSection,
  Panel,
  setSettingsSection,
  closeSettings,
  focusSettingsOnOpen,
  handleFocusHandled,
  loadingPanel,
  loadError,
}: SettingsPanelState) {
  return Panel ? (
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
  );
}
