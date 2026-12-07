import { appConfig } from "@/config/app-config";
import { useCallback, useState, useSyncExternalStore } from "react";
import { getPaperDimensionsPx } from "@/lib/document/paper";
import type { PageOrientation, PaperSize } from "@/types/document";

export type PreviewZoomMode = "fit" | 50 | 75 | 100 | 125 | 150;

export const PREVIEW_ZOOM_OPTIONS: Array<{
  value: PreviewZoomMode;
  label: string;
}> = [
  { value: "fit", label: "Fit width" },
  { value: 50, label: "50%" },
  { value: 75, label: "75%" },
  { value: 100, label: "100%" },
  { value: 125, label: "125%" },
  { value: 150, label: "150%" },
];

export function computePreviewScale(
  mode: PreviewZoomMode,
  containerWidthPx: number,
  paperWidthPx: number,
  horizontalPaddingPx = 32,
): number {
  if (paperWidthPx <= 0) {
    return 1;
  }
  if (mode === "fit") {
    const available = Math.max(containerWidthPx - horizontalPaddingPx, 1);
    return Math.min(available / paperWidthPx, 1);
  }
  return mode / 100;
}

export function usePreviewZoom(
  paperSize: PaperSize,
  orientation: PageOrientation,
  scrollContainer: HTMLElement | null,
) {
  const [zoomMode, setZoomMode] = useState<PreviewZoomMode>(appConfig.preview.initialZoomMode);
  const { widthPx: paperWidthPx } = getPaperDimensionsPx(paperSize, orientation);

  const subscribe = useCallback(
    (onResize: () => void) => {
      if (!scrollContainer) return () => {};
      let frame: number | undefined;
      const observer = new ResizeObserver(() => {
        // Zoom changes layout and scrollbars. Publish outside observer delivery
        // so those changes cannot trigger another resize in the same frame.
        if (frame !== undefined) return;
        frame = requestAnimationFrame(() => {
          frame = undefined;
          onResize();
        });
      });
      observer.observe(scrollContainer);
      return () => {
        observer.disconnect();
        if (frame !== undefined) cancelAnimationFrame(frame);
      };
    },
    [scrollContainer],
  );
  const getWidth = useCallback(() => scrollContainer?.clientWidth ?? 0, [scrollContainer]);
  const containerWidth = useSyncExternalStore(subscribe, getWidth);

  const scale = computePreviewScale(zoomMode, containerWidth, paperWidthPx);

  return {
    zoomMode,
    setZoomMode,
    scale,
    paperWidthPx,
  };
}
