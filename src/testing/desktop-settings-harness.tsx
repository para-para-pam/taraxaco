import { useDesktopSettings } from "@/app/hooks/use-desktop-settings";

export function DesktopSettingsHarness({
  wide = true,
  withEditor = true,
}: {
  wide?: boolean;
  withEditor?: boolean;
}) {
  const { settingsPanel, toggleSettings } = useDesktopSettings(wide);
  return (
    <>
      <button onClick={(event) => toggleSettings(event.currentTarget, event.detail === 0)}>
        Settings
      </button>
      {settingsPanel}
      {withEditor && <input aria-label="Editor" />}
    </>
  );
}
