import { appConfig } from "@/config/app-config";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/pdf/create-pdf-blob", () => ({
  createPdfBlob: vi.fn(async () => new Blob(["%PDF-1.4"], { type: "application/pdf" })),
}));

import { downloadDocumentPdf } from "./download-document-pdf";
import { createPdfBlob } from "@/lib/pdf/create-pdf-blob";

describe("downloadDocumentPdf", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects empty markdown", async () => {
    await expect(
      downloadDocumentPdf({
        markdown: "   ",
        paperSize: "a4",
        orientation: "portrait",
        margins: appConfig.document.defaults.margins,
        styles: appConfig.document.defaults.styles,
        fileName: "notes.md",
      }),
    ).rejects.toThrow(/empty/i);
    expect(createPdfBlob).not.toHaveBeenCalled();
  });

  it("downloads a PDF blob named from the source file", async () => {
    const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:pdf");
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe("notes.pdf");
      expect(this.href).toContain("blob:pdf");
    });

    await downloadDocumentPdf({
      markdown: "# Hello",
      paperSize: "a4",
      orientation: "portrait",
      margins: appConfig.document.defaults.margins,
      styles: appConfig.document.defaults.styles,
      fileName: "notes.md",
    });

    expect(createPdfBlob).toHaveBeenCalledTimes(1);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0]?.[0];
    expect(blob).toBeInstanceOf(Blob);
    expect((blob as Blob).type).toBe("application/pdf");
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:pdf");
  });
});
