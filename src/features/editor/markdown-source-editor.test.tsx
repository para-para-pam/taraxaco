import { useState, type ComponentProps } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("@uiw/react-codemirror", () => ({
  default: function MockCodeMirror({
    id,
    value,
    onChange,
    className,
  }: {
    id?: string;
    value?: string;
    onChange?: (value: string) => void;
    className?: string;
  }) {
    return (
      <textarea
        id={id}
        className={className}
        value={value}
        aria-label="Markdown source"
        onChange={(event) => onChange?.(event.target.value)}
      />
    );
  },
}));

import { MarkdownSourceEditor } from "./markdown-source-editor";

function ControlledEditor(
  props: Omit<ComponentProps<typeof MarkdownSourceEditor>, "value" | "onChange"> & {
    initialValue?: string;
    onChange?: (value: string) => void;
  },
) {
  const { initialValue = "# Title", onChange, ...rest } = props;
  const [value, setValue] = useState(initialValue);

  return (
    <MarkdownSourceEditor
      {...rest}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

describe("MarkdownSourceEditor", () => {
  it("applies the given id and calls onChange with the new value", async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <ControlledEditor
        id="markdown-source"
        onChange={handleChange}
      />,
    );

    const editor = screen.getByLabelText("Markdown source");
    expect(editor).toHaveAttribute("id", "markdown-source");
    expect(editor).toHaveValue("# Title");

    await user.clear(editor);
    await user.type(editor, "## Heading");

    expect(handleChange).toHaveBeenCalled();
    expect(handleChange.mock.calls.at(-1)?.[0]).toBe("## Heading");
  });

  it("forwards className to the editor surface", () => {
    const props: ComponentProps<typeof MarkdownSourceEditor> = {
      id: "markdown-source",
      value: "",
      onChange: () => {},
      className: "editor-surface",
    };

    render(<MarkdownSourceEditor {...props} />);

    expect(screen.getByLabelText("Markdown source")).toHaveClass(
      "editor-surface",
    );
  });
});
