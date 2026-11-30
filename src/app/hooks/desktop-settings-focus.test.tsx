import { act, render, screen, waitFor } from "@testing-library/react";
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

it("consumes the loading focus handoff before a mobile-to-desktop round trip", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<DesktopSettingsHarness />);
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
    rerender(<DesktopSettingsHarness wide={false} />);
  });
  expect(editor).toHaveFocus();
  await act(async () => {
    rerender(<DesktopSettingsHarness wide />);
  });
  expect(editor).toHaveFocus();
  expect(editor).toHaveValue("Keep editing");
  expect(screen.getByRole("tab", { name: "Page" })).toHaveAttribute("aria-selected", "true");
  await user.click(screen.getByRole("tab", { name: "Page" }));
  await user.keyboard("{Escape}");
  expect(screen.getByRole("button", { name: "Settings" })).toHaveFocus();
});
