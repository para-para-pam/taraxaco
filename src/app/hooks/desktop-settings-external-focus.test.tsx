import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, it, vi } from "vitest";
import { useDesktopSettings } from "./use-desktop-settings";

const gate = vi.hoisted(() => {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
});
vi.mock("@/features/preview/components/desktop-settings-panel", async (original) => {
  await gate.promise;
  return original();
});
// Delay delivery with the gate, independently of Vite compiling the real forms.
beforeAll(async () => {
  await vi.importActual("@/features/preview/components/desktop-settings-panel");
});

function SettingsHarness() {
  const { settingsPanel, toggleSettings } = useDesktopSettings(true);
  return (
    <>
      <button onClick={(event) => toggleSettings(event.currentTarget, event.detail === 0)}>
        Settings
      </button>
      {settingsPanel}
      <input aria-label="Editor" />
    </>
  );
}

it("does not steal focus from editing outside a keyboard-opened loading inspector", async () => {
  const user = userEvent.setup();
  render(<SettingsHarness />);
  screen.getByRole("button", { name: "Settings" }).focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "Close document settings" })).toHaveFocus();
  const editor = screen.getByRole("textbox", { name: "Editor" });
  await user.click(editor);
  await user.type(editor, "Keep editing");
  await act(async () => {
    gate.resolve();
    await gate.promise;
  });
  await screen.findByRole("tab", { name: "Page" });
  expect(editor).toHaveFocus();
  expect(editor).toHaveValue("Keep editing");
});
