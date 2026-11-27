export const MAX_PREVIEW_PIXEL_RATIO = 1.5;

export function getPreviewPixelRatio(devicePixelRatio: number, displayScale = 1): number {
  return Math.min((devicePixelRatio || 1) * displayScale, MAX_PREVIEW_PIXEL_RATIO);
}
