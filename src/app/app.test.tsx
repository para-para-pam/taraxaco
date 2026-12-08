import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./app";
import { useDocumentStore } from "@/stores/document-store";

vi.mock("@/features/editor/components/editor-pane", () => ({
  EditorPane: ({ inert }: { inert: boolean }) => <section aria-label="Editor" inert={inert} />,
}));
vi.mock("@/features/preview/components/preview-pane", () => ({
  PreviewPane: ({ inert }: { inert: boolean }) => <section aria-label="Preview" inert={inert} />,
}));

afterEach(() => vi.unstubAllGlobals());

describe("workspace tabs", () => {
  it(
    "starts a new document from the mobile menu and returns to Markdown",
    testStartsANewDocumentFromTheMobileMenuAndReturnsToMarkdown,
  );

  it(
    "switches panes only from pane swipes while ignoring vertical and short gestures",
    testSwitchesPanesOnlyFromPaneSwipesWhileIgnoringVerticalAndShortGestures,
  );

  it(
    "switches panes with clicks and keyboard navigation",
    testSwitchesPanesWithClicksAndKeyboardNavigation,
  );
});

describe("Bitcoin support", () => {
  it("opens a local QR code, copies the receiving address, and restores focus on dismissal", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    render(<App />);
    const trigger = screen.getByRole("button", { name: "Support" });
    await user.click(trigger);
    expect(screen.getByRole("img", { name: "Bitcoin donation QR code" })).toHaveAttribute(
      "src",
      expect.stringMatching(/^data:image\/png;base64,/),
    );
    expect(screen.getByRole("link", { name: "Open Bitcoin wallet" })).toHaveAttribute(
      "href",
      "bitcoin:bc1q3lvr3rm5y5wf5n26pam0ywpzxzx50r2snspqju",
    );
    await user.click(screen.getByRole("button", { name: "Copy address" }));
    expect(writeText).toHaveBeenCalledWith("bc1q3lvr3rm5y5wf5n26pam0ywpzxzx50r2snspqju");
    expect(screen.getByRole("status")).toHaveTextContent("Address copied");
    await user.keyboard("{Escape}");
    expect(trigger).toHaveFocus();
  });

  it("keeps the address available when clipboard access fails", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("Denied"));
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Support" }));
    await user.click(screen.getByRole("button", { name: "Copy address" }));
    expect(screen.getByRole("status")).toHaveTextContent("Select and copy the address manually");
    expect(screen.getByText("bc1q3lvr3rm5y5wf5n26pam0ywpzxzx50r2snspqju")).toBeVisible();
  });
});

async function testStartsANewDocumentFromTheMobileMenuAndReturnsToMarkdown() {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  useDocumentStore.setState({
    hasDocument: true,
    markdown: "# Existing",
    fileName: "notes.md",
  });
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("tab", { name: "Preview" }));
  await user.click(screen.getByRole("button", { name: /^Menu$/ }));
  await user.click(await screen.findByRole("menuitem", { name: "New document" }));
  expect(useDocumentStore.getState().markdown).toBe("");
  expect(useDocumentStore.getState().hasDocument).toBe(true);
  expect(screen.getByRole("tab", { name: "Markdown" })).toHaveAttribute("aria-selected", "true");
}

function testSwitchesPanesOnlyFromPaneSwipesWhileIgnoringVerticalAndShortGestures() {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  const { container } = render(<App />);
  const page = container.firstElementChild!;
  const previewTab = screen.getByRole("tab", { name: "Preview" });
  const editorTab = screen.getByRole("tab", { name: "Markdown" });

  function swipe(target: Element, x: number, y = 105) {
    fireEvent.touchStart(target, {
      changedTouches: [{ clientX: 150, clientY: 100 }],
    });
    fireEvent.touchEnd(target, {
      changedTouches: [{ clientX: x, clientY: y }],
    });
  }

  swipe(page, 50);
  expect(editorTab).toHaveAttribute("aria-selected", "true");
  swipe(screen.getByRole("contentinfo"), 50);
  expect(editorTab).toHaveAttribute("aria-selected", "true");

  swipe(screen.getByRole("banner"), 50);
  expect(editorTab).toHaveAttribute("aria-selected", "true");
  const editor = screen.getByRole("region", { name: "Editor" });
  swipe(editor, 100, 300);
  expect(editorTab).toHaveAttribute("aria-selected", "true");
  swipe(editor, 130);
  expect(editorTab).toHaveAttribute("aria-selected", "true");

  swipe(editor, 50);
  expect(previewTab).toHaveAttribute("aria-selected", "true");
  swipe(screen.getByRole("region", { name: "Preview" }), 250);
  expect(editorTab).toHaveAttribute("aria-selected", "true");
}

async function testSwitchesPanesWithClicksAndKeyboardNavigation() {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  const user = userEvent.setup();
  render(<App />);
  const markdown = screen.getByRole("tab", { name: "Markdown" });
  const document = screen.getByRole("tab", { name: "Preview" });
  expect(markdown).toHaveAttribute("aria-selected", "true");

  await user.click(document);
  expect(document).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("region", { name: "Editor" })).toHaveAttribute("inert");
  expect(screen.getByRole("region", { name: "Preview" })).not.toHaveAttribute("inert");

  await user.keyboard("{ArrowLeft}");
  expect(markdown).toHaveFocus();
  expect(markdown).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("region", { name: "Editor" })).not.toHaveAttribute("inert");

  await user.keyboard("{End}");
  expect(document).toHaveFocus();
  expect(document).toHaveAttribute("aria-selected", "true");
  await user.keyboard("{Home}");
  expect(markdown).toHaveFocus();
  expect(markdown).toHaveAttribute("aria-selected", "true");
}
