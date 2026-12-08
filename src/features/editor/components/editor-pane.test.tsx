import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDocumentStore } from "@/stores/document-store";

vi.mock("./markdown-source-editor", () => ({
  MarkdownSourceEditor: function MockMarkdownSourceEditor({
    id,
    value,
    onChange,
  }: {
    id: string;
    value: string;
    onChange: (value: string) => void;
  }) {
    return (
      <textarea
        id={id}
        value={value}
        aria-label="Markdown source"
        onChange={(event) => onChange(event.target.value)}
      />
    );
  },
}));

import { EditorPane } from "./editor-pane";

describe("EditorPane", () => {
  it(
    "shows an unsupported drop error without replacing the document",
    testShowsAnUnsupportedDropErrorWithoutReplacingTheDocument,
  );

  beforeEach(() => {
    localStorage.clear();
    useDocumentStore.setState({
      hasDocument: false,
      fileName: null,
      markdown: "",
    });
  });

  it("shows the empty state when no document is open", testShowsTheEmptyStateWhenNoDocumentIsOpen);

  it(
    "shows the source editor for an open document and updates the store",
    testShowsTheSourceEditorForAnOpenDocumentAndUpdatesTheStore,
  );

  it(
    "opens a new empty document from the empty state",
    testOpensANewEmptyDocumentFromTheEmptyState,
  );
});

async function testShowsAnUnsupportedDropErrorWithoutReplacingTheDocument() {
  useDocumentStore.setState({ hasDocument: true, markdown: "# Keep", fileName: "keep.md" });
  const { container } = render(<EditorPane />);
  fireEvent.drop(container.querySelector("section")!, {
    dataTransfer: { files: [new File(["bad"], "bad.exe")] },
  });
  const error = await screen.findByRole("alert");
  expect(error).toHaveTextContent("Choose a Markdown file");
  expect(error).not.toHaveClass("sr-only");
  expect(useDocumentStore.getState().markdown).toBe("# Keep");
}

function testShowsTheEmptyStateWhenNoDocumentIsOpen() {
  render(<EditorPane />);

  expect(screen.getByText("Start with Markdown")).toBeInTheDocument();
  expect(screen.queryByLabelText("Markdown source")).not.toBeInTheDocument();
}

async function testShowsTheSourceEditorForAnOpenDocumentAndUpdatesTheStore() {
  const user = userEvent.setup();
  useDocumentStore.setState({
    hasDocument: true,
    fileName: "notes.md",
    markdown: "# Notes",
  });

  render(<EditorPane />);

  const editor = await screen.findByLabelText("Markdown source");
  expect(editor).toHaveAttribute("id", "markdown-source");
  expect(editor).toHaveValue("# Notes");

  await user.clear(editor);
  await user.type(editor, "Updated body");

  await waitFor(() => {
    expect(useDocumentStore.getState().markdown).toBe("Updated body");
  });
}

async function testOpensANewEmptyDocumentFromTheEmptyState() {
  const user = userEvent.setup();
  render(<EditorPane />);

  await user.click(screen.getByRole("button", { name: "New Markdown", hidden: false }));

  expect(useDocumentStore.getState().hasDocument).toBe(true);
  expect(await screen.findByLabelText("Markdown source")).toBeInTheDocument();
}
