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

function SettingsHarness() {
  const { settingsPanel, toggleSettings } = useDesktopSettings(true);
  return (
    <>
      <button onClick={(event) => toggleSettings(event.currentTarget, event.detail === 0)}>
        Settings
      </button>
      {settingsPanel}
    </>
  );
}

it("can dismiss a pending keyboard-opened inspector without reopening when loading completes", async () => {
  const user = userEvent.setup();
  render(<SettingsHarness />);
  const trigger = screen.getByRole("button", { name: "Settings" });
  trigger.focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("status")).toHaveTextContent("Loading document settings");
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Close document settings" })).toHaveFocus(),
  );
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  await act(async () => {
    gate.resolve();
    await gate.promise;
  });
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("tab", { name: "Page" })).toBeInTheDocument();
});
