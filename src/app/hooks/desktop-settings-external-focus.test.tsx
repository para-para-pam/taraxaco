import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, it, vi } from "vitest";
import { DesktopSettingsHarness } from "@/testing/desktop-settings-harness";

const gate = await vi.hoisted(async () => {
  const { createDeferred } = await import("@/testing/deferred");
  return createDeferred<void>();
});
vi.mock("@/features/preview/components/desktop-settings-panel", async (original) => {
  await gate.promise;
  return original();
});
// Delay delivery with the gate, independently of Vite compiling the real forms.
beforeAll(async () => {
  await vi.importActual("@/features/preview/components/desktop-settings-panel");
});

it("does not steal focus from editing outside a keyboard-opened loading inspector", async () => {
  const user = userEvent.setup();
  render(<DesktopSettingsHarness />);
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
