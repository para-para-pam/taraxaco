import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDocumentStore } from "@/lib/document-store";
import { MobileDocumentMenu } from "./mobile-document-menu";

describe("mobile Markdown import", () => {
  beforeEach(() => {
    localStorage.clear();
    useDocumentStore.setState({ hasDocument: false, markdown: "", fileName: null });
  });

  it("opens a local file and announces success", async () => {
    const user = userEvent.setup();
    const onDocumentOpened = vi.fn();
    render(
      <MobileDocumentMenu
        onDocumentOpened={onDocumentOpened}
        currentYear="2026"
        contactEmail=""
        githubUrl="https://github.com"
      />,
    );
    const file = new File(["# Notes"], "notes.md", { type: "text/markdown" });
    Object.defineProperty(file, "text", { value: async () => "# Notes" });
    await user.upload(screen.getByLabelText("Open Markdown file"), file);
    await waitFor(() => expect(useDocumentStore.getState().markdown).toBe("# Notes"));
    expect(useDocumentStore.getState().fileName).toBe("notes.md");
    expect(onDocumentOpened).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("Opened notes.md.");
  });

  it("announces unsupported files without replacing the document", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const onDocumentOpened = vi.fn();
    useDocumentStore.setState({ hasDocument: true, markdown: "# Keep", fileName: "keep.md" });
    render(
      <MobileDocumentMenu
        onDocumentOpened={onDocumentOpened}
        currentYear="2026"
        contactEmail=""
        githubUrl="https://github.com"
      />,
    );
    await user.upload(screen.getByLabelText("Open Markdown file"), new File(["bad"], "bad.exe"));
    expect(await screen.findByRole("status")).toHaveTextContent("Choose a Markdown file");
    expect(useDocumentStore.getState().markdown).toBe("# Keep");
    expect(onDocumentOpened).not.toHaveBeenCalled();
  });
});
