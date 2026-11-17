import { describe, expect, it } from "vitest";
import { markdownToHtml } from "./markdown-to-html";

describe("markdownToHtml", () => {
  it("renders GFM headings, emphasis, lists, and fenced code", async () => {
    const html = await markdownToHtml(`# Title

A paragraph with **bold**, *italic*, ~~strike~~, and \`code\`.

- item one
- item two

\`\`\`js
const x = 1;
\`\`\`
`);

    expect(html).toContain("<h1>");
    expect(html).toContain("Title");
    expect(html).toContain("<strong>");
    expect(html).toContain("<em>");
    expect(html).toContain("<del>");
    expect(html).toContain("<code>");
    expect(html).toContain("<ul>");
    expect(html).toContain("<li>");
    expect(html).toContain("<pre>");
    expect(html).toContain("const x = 1;");
  });

  it("renders GFM tables and task lists", async () => {
    const html = await markdownToHtml(`| A | B |
| --- | --- |
| 1 | 2 |

- [x] done
- [ ] todo
`);

    expect(html).toContain("<table>");
    expect(html).toContain("<th>");
    expect(html).toContain("<td>");
    expect(html).toMatch(/type=["']checkbox["']/);
    expect(html).toMatch(/checked/);
  });

  it("renders safe links and images", async () => {
    const html = await markdownToHtml(
      `[Docs](https://example.com) and ![Alt](https://example.com/a.png)`,
    );

    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('src="https://example.com/a.png"');
    expect(html).toContain('alt="Alt"');
  });

  it("strips raw HTML and script tags", async () => {
    const html = await markdownToHtml(
      `Hello <script>alert(1)</script> <img src=x onerror=alert(1)> world`,
    );

    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).toContain("Hello");
    expect(html).toContain("world");
  });

  it("removes javascript: URLs and keeps http links", async () => {
    const html = await markdownToHtml(
      `[bad](javascript:alert(1)) [good](https://example.com) [mail](mailto:a@b.c) [anchor](#section)`,
    );

    expect(html).not.toContain("javascript:");
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('href="mailto:a@b.c"');
    expect(html).toContain('href="#section"');
  });

  it("handles empty and malformed markdown without throwing", async () => {
    await expect(markdownToHtml("")).resolves.toBeTypeOf("string");
    await expect(markdownToHtml("###")).resolves.toBeTypeOf("string");
    await expect(markdownToHtml("| broken")).resolves.toBeTypeOf("string");
  });
});
