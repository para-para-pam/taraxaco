import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDocumentStore } from "@/stores/document-store";
import { MobileDocumentMenu } from "./mobile-document-menu";

describe("mobile Markdown import", () => {
  beforeEach(() => {
    localStorage.clear();
    useDocumentStore.setState({
      hasDocument: false,
      markdown: "",
      fileName: null,
    });
  });

  it("opens a local file and announces success", testOpensALocalFileAndAnnouncesSuccess);

  it(
    "announces unsupported files without replacing the document",
    testAnnouncesUnsupportedFilesWithoutReplacingTheDocument,
  );

  it("shows a failed read visibly", testShowsAFailedReadVisibly);
});

it("offers Bitcoin support from About & support", async () => {
  const user = userEvent.setup();
  render(<MobileDocumentMenu onDocumentOpened={() => {}} />);
  await user.click(screen.getByRole("button", { name: "Menu" }));
  await user.click(await screen.findByRole("menuitem", { name: "About & support" }));
  await user.click(await screen.findByRole("button", { name: "Support" }));
  expect(await screen.findByRole("dialog", { name: "Support with Bitcoin" })).toBeVisible();
});

async function testOpensALocalFileAndAnnouncesSuccess() {
  const user = userEvent.setup();
  const onDocumentOpened = vi.fn();
  render(<MobileDocumentMenu onDocumentOpened={onDocumentOpened} />);
  const file = new File(["# Notes"], "notes.md", { type: "text/markdown" });
  Object.defineProperty(file, "text", { value: async () => "# Notes" });
  await user.upload(screen.getByLabelText("Open Markdown file"), file);
  await waitFor(() => expect(useDocumentStore.getState().markdown).toBe("# Notes"));
  expect(useDocumentStore.getState().fileName).toBe("notes.md");
  expect(onDocumentOpened).toHaveBeenCalledOnce();
  expect(screen.getByRole("status")).toHaveTextContent("Opened notes.md.");
}

async function testAnnouncesUnsupportedFilesWithoutReplacingTheDocument() {
  const user = userEvent.setup({ applyAccept: false });
  const onDocumentOpened = vi.fn();
  useDocumentStore.setState({
    hasDocument: true,
    markdown: "# Keep",
    fileName: "keep.md",
  });
  render(<MobileDocumentMenu onDocumentOpened={onDocumentOpened} />);
  await user.upload(screen.getByLabelText("Open Markdown file"), new File(["bad"], "bad.exe"));
  const error = await screen.findByRole("alert");
  expect(error).toHaveTextContent("Choose a Markdown file");
  expect(error).not.toHaveClass("sr-only");
  expect(useDocumentStore.getState().markdown).toBe("# Keep");
  expect(onDocumentOpened).not.toHaveBeenCalled();
}

async function testShowsAFailedReadVisibly() {
  const user = userEvent.setup();
  render(<MobileDocumentMenu onDocumentOpened={() => {}} />);
  const file = new File(["body"], "notes.md", { type: "text/markdown" });
  Object.defineProperty(file, "text", {
    value: async () => {
      throw new Error("Read failed");
    },
  });
  await user.upload(screen.getByLabelText("Open Markdown file"), file);
  const error = await screen.findByRole("alert");
  expect(error).toHaveTextContent("could not be read");
  expect(error).not.toHaveClass("sr-only");
}
