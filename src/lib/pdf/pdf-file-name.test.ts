import { describe, expect, it } from "vitest";
import { getPdfFileBaseName } from "./pdf-file-name";

describe("getPdfFileBaseName", () => {
  it("strips a Markdown extension", () => {
    expect(getPdfFileBaseName("notes.md")).toBe("notes");
    expect(getPdfFileBaseName("Report.markdown")).toBe("Report");
    expect(getPdfFileBaseName("readme.MD")).toBe("readme");
  });

  it("returns document when the name is missing", () => {
    expect(getPdfFileBaseName(null)).toBe("document");
    expect(getPdfFileBaseName(undefined)).toBe("document");
    expect(getPdfFileBaseName("   ")).toBe("document");
  });

  it("keeps names that are not Markdown files", () => {
    expect(getPdfFileBaseName("proposal")).toBe("proposal");
  });
});
