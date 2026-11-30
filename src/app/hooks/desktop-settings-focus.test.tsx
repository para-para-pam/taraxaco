import { act, render, screen, waitFor } from "@testing-library/react";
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

function SettingsHarness({ wide = true }: { wide?: boolean }) {
  const { settingsPanel, toggleSettings } = useDesktopSettings(wide);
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

it("consumes the loading focus handoff before a mobile-to-desktop round trip", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<SettingsHarness />);
  await user.click(screen.getByRole("button", { name: "Settings" }));
  await user.tab();
  expect(screen.getByRole("button", { name: "Close document settings" })).toHaveFocus();
  await act(async () => {
    gate.resolve();
    await gate.promise;
  });
  const page = await screen.findByRole("tab", { name: "Page" });
  await waitFor(() => expect(page).toHaveFocus());
  const editor = screen.getByRole("textbox", { name: "Editor" });
  await user.click(editor);
  await user.type(editor, "Keep editing");
  await act(async () => {
    rerender(<SettingsHarness wide={false} />);
  });
  expect(editor).toHaveFocus();
  await act(async () => {
    rerender(<SettingsHarness wide />);
  });
  expect(editor).toHaveFocus();
  expect(editor).toHaveValue("Keep editing");
  expect(screen.getByRole("tab", { name: "Page" })).toHaveAttribute("aria-selected", "true");
  await user.click(screen.getByRole("tab", { name: "Page" }));
  await user.keyboard("{Escape}");
  expect(screen.getByRole("button", { name: "Settings" })).toHaveFocus();
});
