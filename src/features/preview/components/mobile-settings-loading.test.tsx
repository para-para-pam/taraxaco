import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

const gate = vi.hoisted(() => {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
});
vi.mock("./mobile-settings-content", async () => {
  await gate.promise;
  return {
    MobileSettingsContent: ({ open }: { open: boolean }) =>
      open ? <div role="dialog" aria-label="Document settings" /> : null,
  };
});
import { MobileSettingsDrawer } from "./mobile-settings-drawer";

it("lets Escape cancel pending settings without reopening when the module arrives", async () => {
  const user = userEvent.setup();
  render(<MobileSettingsDrawer zoomMode="fit" onZoomChange={vi.fn()} />);
  const trigger = screen.getByRole("button", { name: "Document settings" });
  await user.click(trigger);
  expect(screen.getByRole("status")).toHaveTextContent("Loading document settings");
  expect(trigger).toHaveAttribute("aria-busy", "true");
  await user.keyboard("{Escape}");
  await act(async () => {
    gate.resolve();
    await gate.promise;
  });
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  await user.click(trigger);
  expect(await screen.findByRole("dialog", { name: "Document settings" })).toBeInTheDocument();
});
