import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { appConfig } from "@/config/app-config";

vi.mock("./pdf-document-preview", () => {
  throw new Error("Preview chunk unavailable");
});
import { DeferredPdfPreview } from "./deferred-pdf-preview";

afterEach(() => vi.restoreAllMocks());

const previewProps = () => ({
  markdown: "# Local document",
  paperSize: "a4" as const,
  orientation: "portrait" as const,
  margins: { ...appConfig.document.defaults.margins },
  styles: { ...appConfig.document.defaults.styles },
  renderKey: {},
  scrollElement: null,
  displayScale: 1,
  emptyMessage: "Empty document",
  onPdfBlob: vi.fn(),
  onUpdatingChange: vi.fn(),
  onContentHeightChange: vi.fn(),
});

it("reports a failed preview chunk without crashing the workspace or enabling export", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const props = previewProps();
  render(<DeferredPdfPreview {...props} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the preview");
  expect(props.onPdfBlob).toHaveBeenLastCalledWith(null, props.renderKey);
  expect(props.onUpdatingChange).toHaveBeenLastCalledWith(false);
});

it("clears export readiness and page height for empty input without loading the preview", () => {
  const props = { ...previewProps(), markdown: " \n " };
  render(<DeferredPdfPreview {...props} />);
  expect(screen.getByRole("status")).toHaveTextContent("Empty document");
  expect(props.onPdfBlob).toHaveBeenLastCalledWith(null, props.renderKey);
  expect(props.onUpdatingChange).toHaveBeenLastCalledWith(false);
  expect(props.onContentHeightChange).toHaveBeenLastCalledWith(0);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
