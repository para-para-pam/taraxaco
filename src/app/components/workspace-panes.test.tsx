import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WorkspacePanes } from "./workspace-panes";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

function StatefulPane() {
  const [value, setValue] = useState("");
  return (
    <input
      aria-label="Pane state"
      value={value}
      onChange={(event) => setValue(event.target.value)}
    />
  );
}

describe("workspace pane layout", () => {
  it("keeps pane contents mounted when switching between desktop resizing and mobile swiping", () => {
    const editor = <StatefulPane />;
    const preview = <div>Preview content</div>;
    const { rerender } = render(
      <WorkspacePanes isWide activePane="editor" editor={editor} preview={preview} />,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Pane state" }), {
      target: { value: "Preserve this state" },
    });

    rerender(
      <WorkspacePanes isWide={false} activePane="preview" editor={editor} preview={preview} />,
    );
    expect(screen.getByRole("textbox", { name: "Pane state" })).toHaveValue("Preserve this state");
    expect(
      screen.getByRole("separator", { name: "Resize Markdown and preview panes" }),
    ).toHaveAttribute("aria-disabled", "true");

    rerender(<WorkspacePanes isWide activePane="editor" editor={editor} preview={preview} />);
    expect(screen.getByRole("textbox", { name: "Pane state" })).toHaveValue("Preserve this state");
    expect(
      screen.getByRole("separator", { name: "Resize Markdown and preview panes" }),
    ).not.toHaveAttribute("aria-disabled", "true");
  });
});
