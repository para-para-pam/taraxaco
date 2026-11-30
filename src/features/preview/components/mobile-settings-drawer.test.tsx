import { appConfig } from "@/config/app-config";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDocumentStore } from "@/stores/document-store";
import { MobileSettingsDrawer } from "./mobile-settings-drawer";

describe("mobile document settings", () => {
  beforeEach(() => {
    useDocumentStore.setState({
      margins: { ...appConfig.document.defaults.margins },
      styles: { ...appConfig.document.defaults.styles },
    });
  });

  it("edits Page and Styles in one drawer and restores focus when closed", async () => {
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
  });
});
