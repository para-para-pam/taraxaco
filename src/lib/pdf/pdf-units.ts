export const PDF_FONT = {
  serif: "LiberationSerif",
  sans: "Roboto",
  mono: "LiberationMono",
} as const;

const MM_PER_INCH = 25.4;
const PT_PER_INCH = 72;
const CSS_PX_PER_INCH = 96;

export function pxToPt(px: number): number {
  return (px * PT_PER_INCH) / CSS_PX_PER_INCH;
}

export function mmToPt(mm: number): number {
  return (mm * PT_PER_INCH) / MM_PER_INCH;
}
