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

it("can dismiss a pending keyboard-opened inspector without reopening when loading completes", async () => {
  const user = userEvent.setup();
  render(<DesktopSettingsHarness withEditor={false} />);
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
