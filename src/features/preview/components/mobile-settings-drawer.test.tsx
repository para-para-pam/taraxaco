import { appConfig } from "@/config/app-config";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useDocumentStore } from "@/stores/document-store";
import { MobileSettingsDrawer } from "./mobile-settings-drawer";

describe("mobile document settings", () => {
  // Pending and failed imports have separate tests. These assertions exercise
  // the real controls and focus behavior once the drawer module is available.
  beforeAll(async () => {
    await import("./mobile-settings-content");
  });

  beforeEach(() => {
    useDocumentStore.setState({
      margins: { ...appConfig.document.defaults.margins },
      styles: { ...appConfig.document.defaults.styles },
    });
  });

  it(
    "opens from the keyboard, focuses the drawer, and restores the trigger on Escape",
    testOpensFromTheKeyboardFocusesTheDrawerAndRestoresTheTriggerOnEscape,
  );

  it(
    "edits Page and Styles in one drawer and restores focus when closed",
    testEditsPageAndStylesInOneDrawerAndRestoresFocusWhenClosed,
  );
});

async function testOpensFromTheKeyboardFocusesTheDrawerAndRestoresTheTriggerOnEscape() {
  const user = userEvent.setup();
  render(<MobileSettingsDrawer zoomMode="fit" onZoomChange={vi.fn()} />);
  const trigger = screen.getByRole("button", { name: "Document settings" });
  trigger.focus();
  await user.keyboard("{Enter}");
  const drawer = await screen.findByRole("dialog", { name: "Document settings" });
  await waitFor(() => expect(within(drawer).getByRole("button", { name: "Done" })).toHaveFocus());
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await waitFor(() => expect(trigger).toHaveFocus());
}

async function testEditsPageAndStylesInOneDrawerAndRestoresFocusWhenClosed() {
  const user = userEvent.setup();
  const onZoomChange = vi.fn();
  render(<MobileSettingsDrawer zoomMode="fit" onZoomChange={onZoomChange} />);
  const trigger = screen.getByRole("button", { name: "Document settings" });
  await user.click(trigger);
  const drawer = await screen.findByRole("dialog", { name: "Document settings" });
  await user.click(within(drawer).getByRole("combobox", { name: "Preview zoom" }));
  await user.click(await screen.findByRole("option", { name: "75%" }));
  expect(onZoomChange).toHaveBeenCalledWith(75);
  const margin = within(drawer).getByLabelText("Top (mm)");
  await user.clear(margin);
  await user.type(margin, "12");
  expect(useDocumentStore.getState().margins.top).toBe(12);

  await user.click(within(drawer).getByRole("tab", { name: "Styles" }));
  const size = within(drawer).getByLabelText("Paragraph (px)");
  fireEvent.change(size, { target: { value: "18" } });
  expect(useDocumentStore.getState().styles.paragraphSize).toBe(18);
  await user.click(within(drawer).getByRole("button", { name: "Done" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await waitFor(() => expect(trigger).toHaveFocus());
}
