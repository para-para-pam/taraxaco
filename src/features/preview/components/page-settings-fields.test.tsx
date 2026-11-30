import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it } from "vitest";
import { appConfig } from "@/config/app-config";
import { useDocumentStore } from "@/stores/document-store";
import { PageSettingsFields } from "./page-settings-fields";

beforeEach(() => {
  useDocumentStore.setState({
    paperSize: "a4",
    orientation: "portrait",
    margins: { ...appConfig.document.defaults.margins },
    startH2OnNewPage: false,
  });
  localStorage.clear();
});
afterEach(() => localStorage.clear());

it("offers H2 page breaks off by default and saves the selection", async () => {
  const user = userEvent.setup();
  render(<PageSettingsFields />);
  const toggle = screen.getByRole("switch", { name: "Start each H2 section on a new page" });
  expect(toggle).not.toBeChecked();
  await user.click(toggle);
  expect(toggle).toBeChecked();
  expect(useDocumentStore.getState().startH2OnNewPage).toBe(true);
  expect(JSON.parse(localStorage.getItem(appConfig.storage.preferences)!)).toMatchObject({
    startH2OnNewPage: true,
  });
  await user.click(toggle);
  expect(toggle).not.toBeChecked();
  expect(useDocumentStore.getState().startH2OnNewPage).toBe(false);
});

it("includes H2 pagination in Page reset and its disabled state", async () => {
  const user = userEvent.setup();
  render(<PageSettingsFields />);
  const reset = screen.getByRole("button", { name: "Reset to defaults" });
  expect(reset).toBeDisabled();
  await user.click(screen.getByRole("switch", { name: "Start each H2 section on a new page" }));
  expect(reset).toBeEnabled();
  await user.click(reset);
  expect(screen.getByRole("switch")).not.toBeChecked();
  expect(useDocumentStore.getState().startH2OnNewPage).toBe(false);
  expect(reset).toBeDisabled();
});
