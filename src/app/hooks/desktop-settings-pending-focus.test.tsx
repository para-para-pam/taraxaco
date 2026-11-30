import { StrictMode } from "react";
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
// Control import delivery without depending on Vite's compilation time.
beforeAll(async () => {
  await vi.importActual("@/features/preview/components/desktop-settings-panel");
});
function SettingsHarness({ wide }: { wide: boolean }) {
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

it("consumes placeholder autofocus across pending layout changes but still hands focus to loaded controls", async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <StrictMode>
      <SettingsHarness wide />
    </StrictMode>,
  );
  const trigger = screen.getByRole("button", { name: "Settings" });
  trigger.focus();
  await user.keyboard("{Enter}");
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Close document settings" })).toHaveFocus(),
  );
  const editor = screen.getByRole("textbox", { name: "Editor" });
  await user.click(editor);
  await user.type(editor, "Keep editing");
  for (let count = 0; count < 2; count++) {
    await act(async () => {
      rerender(
        <StrictMode>
          <SettingsHarness wide={false} />
        </StrictMode>,
      );
    });
    expect(editor).toHaveFocus();
    await act(async () => {
      rerender(
        <StrictMode>
          <SettingsHarness wide />
        </StrictMode>,
      );
    });
    expect(screen.getByRole("status")).toHaveTextContent("Loading document settings");
    expect(editor).toHaveFocus();
  }
  // Focusing the placeholder later must still allow the actual-focus handoff.
  await user.tab({ shift: true });
  expect(screen.getByRole("button", { name: "Close document settings" })).toHaveFocus();
  await act(async () => {
    gate.resolve();
    await gate.promise;
  });
  const page = await screen.findByRole("tab", { name: "Page" });
  await waitFor(() => expect(page).toHaveFocus());
  await user.click(editor);
  await act(async () => {
    rerender(
      <StrictMode>
        <SettingsHarness wide={false} />
      </StrictMode>,
    );
  });
  await act(async () => {
    rerender(
      <StrictMode>
        <SettingsHarness wide />
      </StrictMode>,
    );
  });
  expect(editor).toHaveFocus();
  expect(editor).toHaveValue("Keep editing");
  await user.click(screen.getByRole("button", { name: "Close document settings" }));
  expect(trigger).toHaveFocus();
  await user.keyboard("{Enter}");
  await waitFor(() => expect(screen.getByRole("tab", { name: "Page" })).toHaveFocus());
});
