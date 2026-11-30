import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { appConfig } from "@/config/app-config";
import { AppHeader } from "./app-header";

it("opens Contact in About from the desktop header and restores keyboard focus", async () => {
  const user = userEvent.setup();
  render(<AppHeader isWide onDocumentOpened={() => {}} />);
  expect(screen.queryByRole("link", { name: "Contact" })).not.toBeInTheDocument();
  const about = screen.getByRole("button", { name: "About" });
  about.focus();
  await user.keyboard("{Enter}");
  const dialog = await screen.findByRole("dialog", { name: "About Taraxaco" });
  expect(within(dialog).getByRole("link", { name: "Contact" })).toHaveAttribute(
    "href",
    `mailto:${appConfig.env.contactEmail}`,
  );
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(about).toHaveFocus();
});
