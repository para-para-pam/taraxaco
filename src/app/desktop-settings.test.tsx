import { appConfig } from "@/config/app-config";
import { useEffect } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDocumentStore } from "@/stores/document-store";
import App from "./app";

// Keep the editor and app real; replace the expensive PDF rendering boundary.
vi.mock("@/features/preview/components/pdf-document-preview", () => ({
  PdfDocumentPreview: ({ onPdfBlob }: { onPdfBlob: (blob: Blob) => void }) => {
    useEffect(() => onPdfBlob(new Blob(["%PDF-1.4"], { type: "application/pdf" })), [onPdfBlob]);
    return null;
  },
}));
vi.mock("@/features/editor/components/markdown-source-editor", () => ({
  MarkdownSourceEditor: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (value: string) => void;
  }) => (
    <textarea
      aria-label="Markdown source"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}));

let wide = true;
const mediaChanges = new EventTarget();
vi.stubGlobal("matchMedia", () => ({
  get matches() {
    return wide;
  },
  addEventListener: mediaChanges.addEventListener.bind(mediaChanges),
  removeEventListener: mediaChanges.removeEventListener.bind(mediaChanges),
}));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  },
);

describe("desktop settings inspector", () => {
  beforeEach(() => {
    wide = true;
    localStorage.clear();
    useDocumentStore.setState({
      hasDocument: true,
      fileName: "notes.md",
      markdown: "# Notes",
      paperSize: "a4",
      orientation: "portrait",
      margins: { ...appConfig.document.defaults.margins },
      styles: { ...appConfig.document.defaults.styles },
    });
  });

  it(
    "opens without a modal, applies changes, and allows editing outside the inspector",
    testOpensWithoutAModalAppliesChangesAndAllowsEditingOutsideTheInspector,
  );

  it(
    "supports keyboard entry, nested select dismissal, and focus restoration",
    testSupportsKeyboardEntryNestedSelectDismissalAndFocusRestoration,
  );

  it(
    "consumes keyboard focus on opening and preserves editor focus across layout changes",
    testConsumesKeyboardFocusOnOpeningAndPreservesEditorFocusAcrossLayoutChanges,
  );

  it(
    "keeps desktop selection across mobile without mounting duplicate forms",
    testKeepsDesktopSelectionAcrossMobileWithoutMountingDuplicateForms,
  );
});

async function testOpensWithoutAModalAppliesChangesAndAllowsEditingOutsideTheInspector() {
  const user = userEvent.setup();
  render(<App />);
  expect(screen.getByRole("link", { name: /GitHub/ })).toHaveAttribute(
    "href",
    appConfig.env.githubUrl,
  );
  expect(screen.getByText(`v${appConfig.app.version}`)).toBeInTheDocument();
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  const preview = screen.getByRole("region", { name: "Document" });
  await user.click(within(preview).getByRole("button", { name: "Settings" }));
  await screen.findByRole("tab", { name: "Page" });
  const panel = screen.getByRole("complementary", { name: "Document settings" });
  expect(preview).toContainElement(panel);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.change(within(panel).getByLabelText("Top (mm)"), { target: { value: "12" } });
  expect(useDocumentStore.getState().margins.top).toBe(12);
  await user.click(within(panel).getByRole("button", { name: "Reset to defaults" }));
  expect(useDocumentStore.getState().margins.top).toBe(20);

  const editor = await screen.findByRole("textbox", { name: "Markdown source" });
  await user.clear(editor);
  await user.type(editor, "Changed while settings are open");
  expect(useDocumentStore.getState().markdown).toBe("Changed while settings are open");
  expect(panel).toBeInTheDocument();

  const settings = screen.getByRole("button", { name: "Settings" });
  await user.click(within(panel).getByRole("tab", { name: "Styles" }));
  expect(settings).toHaveAttribute("aria-expanded", "true");
  expect(within(panel).getByRole("tab", { name: "Styles" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  fireEvent.change(within(panel).getByLabelText("Paragraph (px)"), { target: { value: "18" } });
  expect(useDocumentStore.getState().styles.paragraphSize).toBe(18);
  await user.click(settings);
  expect(settings).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
}

async function testSupportsKeyboardEntryNestedSelectDismissalAndFocusRestoration() {
  const user = userEvent.setup();
  render(<App />);
  const page = screen.getByRole("button", { name: "Settings" });
  page.focus();
  await user.keyboard("{Enter}");
  await screen.findByRole("tab", { name: "Page" });
  const panel = screen.getByRole("complementary", { name: "Document settings" });
  await waitFor(() => expect(within(panel).getByRole("tab", { name: "Page" })).toHaveFocus());
  await user.click(within(panel).getAllByRole("combobox")[0]);
  expect(await screen.findByRole("listbox")).toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(panel).toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  expect(page).toHaveFocus();

  await user.click(page);
  await user.click(screen.getByRole("button", { name: "Close document settings" }));
  expect(page).toHaveFocus();
}

async function testConsumesKeyboardFocusOnOpeningAndPreservesEditorFocusAcrossLayoutChanges() {
  const user = userEvent.setup();
  render(<App />);
  const settings = screen.getByRole("button", { name: "Settings" });
  settings.focus();
  await user.keyboard("{Enter}");
  const pageTab = await screen.findByRole("tab", { name: "Page" });
  await waitFor(() => expect(pageTab).toHaveFocus());
  const editor = await screen.findByRole("textbox", { name: "Markdown source" });
  await user.click(editor);
  await user.type(editor, " Keep editing");
  await act(async () => {
    wide = false;
    mediaChanges.dispatchEvent(new Event("change"));
  });
  expect(editor).toHaveFocus();
  await act(async () => {
    wide = true;
    mediaChanges.dispatchEvent(new Event("change"));
  });
  expect(editor).toHaveFocus();
  expect(editor).toHaveValue("# Notes Keep editing");
  expect(screen.getByRole("tab", { name: "Page" })).toHaveAttribute("aria-selected", "true");
  await user.click(screen.getByRole("button", { name: "Close document settings" }));
  expect(settings).toHaveFocus();
  await user.keyboard("{Enter}");
  await waitFor(() => expect(screen.getByRole("tab", { name: "Page" })).toHaveFocus());
}

async function testKeepsDesktopSelectionAcrossMobileWithoutMountingDuplicateForms() {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Settings" }));
  await user.click(await screen.findByRole("tab", { name: "Styles" }));
  act(() => {
    wide = false;
    mediaChanges.dispatchEvent(new Event("change"));
  });
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Document settings" }));
  expect(await screen.findByRole("dialog", { name: "Document settings" })).toBeInTheDocument();
  act(() => {
    wide = true;
    mediaChanges.dispatchEvent(new Event("change"));
  });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    within(screen.getByRole("complementary")).getByRole("tab", { name: "Styles" }),
  ).toHaveAttribute("aria-selected", "true");
  expect(screen.getAllByLabelText("Paragraph (px)")).toHaveLength(1);
}
