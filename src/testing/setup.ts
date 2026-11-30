import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import "@testing-library/jest-dom/vitest";

let restoreMeasurements: (() => void) | undefined;

beforeEach(() => {
  if (typeof HTMLElement === "undefined") return;
  if (typeof ResizeObserver === "undefined") {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  }
  // JSDOM puts every rectangle at (0, 0). Give the splitter a separate hit area
  // so ordinary test clicks are not mistaken for divider drags.
  const measurements = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");
  const measure = measurements.getMockImplementation();
  measurements.mockImplementation(function (this: HTMLElement) {
    if (this.hasAttribute("data-separator")) {
      return new DOMRect(640, 56, 1, 600);
    }
    return measure?.call(this) ?? new DOMRect();
  });
  restoreMeasurements = () => measurements.mockRestore();
});

afterEach(() => {
  cleanup();
  restoreMeasurements?.();
});
