import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { MobileSettingsDrawer } from "./mobile-settings-drawer";

vi.mock("./mobile-settings-content", () => {
  throw new Error("Settings chunk unavailable");
});

it("announces a failed settings download without trapping focus or leaving the trigger expanded", async () => {
  const user = userEvent.setup();
  render(<MobileSettingsDrawer zoomMode="fit" onZoomChange={vi.fn()} />);
  const trigger = screen.getByRole("button", { name: "Document settings" });
  await user.click(trigger);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load settings");
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
