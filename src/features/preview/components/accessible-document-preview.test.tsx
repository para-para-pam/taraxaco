import { parseDocument } from "@/lib/markdown/parsed-document";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AccessibleDocumentPreview } from "./accessible-document-preview";

describe("accessible document preview", () => {
  it("provides a keyboard entry point before document links", async () => {
    const user = userEvent.setup();
    render(
      <AccessibleDocumentPreview
        document={structuredClone(parseDocument("[Example](https://example.com)"))}
      />,
    );
    await user.tab();
    expect(screen.getByRole("article", { name: "Accessible document preview" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: "Example" })).toHaveFocus();
  });

  it.each([
    "[Example][ref]\n\n> [ref]: https://example.com/first",
    "[Example][ref]\n\n[ref]: https://example.com/first\n\n[ref]: https://example.com/second",
  ])("uses the first definition across nested blocks: %s", (markdown) => {
    render(<AccessibleDocumentPreview document={structuredClone(parseDocument(markdown))} />);
    expect(screen.getByRole("link", { name: "Example" })).toHaveAttribute(
      "href",
      "https://example.com/first",
    );
  });

  it("targets its own headings without colliding with another preview", () => {
    render(
      <>
        <AccessibleDocumentPreview
          document={structuredClone(parseDocument("[Jump](#foo-1-1)\n\n# Foo\n\n# Foo\n\n# Foo-1"))}
        />
        <AccessibleDocumentPreview document={structuredClone(parseDocument("# Foo"))} />
      </>,
    );
    const link = screen.getByRole("link", { name: "Jump" });
    const target = document.getElementById(link.getAttribute("href")!.slice(1));
    expect(target).toHaveTextContent("Foo-1");
    const headings = screen.getAllByRole("heading");
    expect(new Set(headings.map((heading) => heading.id)).size).toBe(headings.length);
  });
});
