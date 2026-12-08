import type { DocumentPreferences } from "@/lib/document/document-preferences";
import { appConfig } from "@/config/app-config";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDocumentStore } from "@/stores/document-store";
import type { PageMargins, PageOrientation, PaperSize } from "@/types/document";
import { getPaperDimensionsMm, normalizePageMargins } from "@/lib/document/paper";

function parseMargin(value: string, maximum: number): number | null {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > maximum) {
    return null;
  }
  return parsed;
}

export function PageSettingsFields() {
  const pageIsDefault = useDocumentStore(hasDefaultPageSettings);
  const resetPageSettings = useDocumentStore((state) => state.resetPageSettings);

  return (
    <>
      <FieldGroup>
        <PaperSizeField />
        <OrientationField />
        <SectionBreakField />
        <MarginFields />
      </FieldGroup>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={pageIsDefault}
        onClick={resetPageSettings}
      >
        Reset to defaults
      </Button>
    </>
  );
}

function PaperSizeField() {
  const paperSize = useDocumentStore((state) => state.paperSize);
  const setPaperSize = useDocumentStore((state) => state.setPaperSize);
  return (
    <Field>
      <FieldLabel id="paper-size-label">Paper size</FieldLabel>
      <Select
        value={paperSize}
        onValueChange={(value) => {
          if (value === "a4" || value === "letter") {
            setPaperSize(value);
          }
        }}
      >
        <SelectTrigger id="paper-size" aria-labelledby="paper-size-label" className="w-full">
          <SelectValue>
            {(value: PaperSize | null) => (value === "letter" ? "Letter" : "A4")}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="a4">A4</SelectItem>
            <SelectItem value="letter">Letter</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}

function OrientationField() {
  const orientation = useDocumentStore((state) => state.orientation);
  const setOrientation = useDocumentStore((state) => state.setOrientation);
  return (
    <Field>
      <FieldLabel id="page-orientation-label">Orientation</FieldLabel>
      <Select
        value={orientation}
        onValueChange={(value) => {
          if (value === "portrait" || value === "landscape") {
            setOrientation(value);
          }
        }}
      >
        <SelectTrigger
          id="page-orientation"
          aria-labelledby="page-orientation-label"
          className="w-full"
        >
          <SelectValue>
            {(value: PageOrientation | null) => (value === "landscape" ? "Landscape" : "Portrait")}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="portrait">Portrait</SelectItem>
            <SelectItem value="landscape">Landscape</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}

function SectionBreakField() {
  const startH2OnNewPage = useDocumentStore((state) => state.startH2OnNewPage);
  const setStartH2OnNewPage = useDocumentStore((state) => state.setStartH2OnNewPage);
  return (
    <Field orientation="horizontal">
      <FieldLabel htmlFor="start-h2-on-new-page">Start each H2 section on a new page</FieldLabel>
      <Switch
        id="start-h2-on-new-page"
        checked={startH2OnNewPage}
        onCheckedChange={setStartH2OnNewPage}
      />
    </Field>
  );
}

function MarginFields() {
  const paperSize = useDocumentStore((state) => state.paperSize);
  const orientation = useDocumentStore((state) => state.orientation);
  const margins = useDocumentStore((state) => state.margins);
  const setMargins = useDocumentStore((state) => state.setMargins);
  const safeMargins = normalizePageMargins(paperSize, orientation, margins);
  const maxMargin = (side: keyof PageMargins) =>
    maximumMargin(paperSize, orientation, safeMargins, side);
  return (
    <div className="grid grid-cols-2 gap-3">
      {MARGIN_FIELDS.map(([key, label]) => (
        <Field key={key}>
          <FieldLabel htmlFor={`margin-${key}`}>{label}</FieldLabel>
          <Input
            id={`margin-${key}`}
            type="number"
            min={0}
            step={1}
            value={safeMargins[key]}
            max={maxMargin(key)}
            onChange={(event) =>
              updateMargin(
                event.target.value,
                key,
                maxMargin(key),
                paperSize,
                orientation,
                safeMargins,
                setMargins,
              )
            }
          />
        </Field>
      ))}
    </div>
  );
}

function hasDefaultPageSettings({
  paperSize,
  orientation,
  startH2OnNewPage,
  margins,
}: DocumentPreferences): boolean {
  const safeMargins = normalizePageMargins(paperSize, orientation, margins);
  return (
    paperSize === appConfig.document.defaults.paperSize &&
    orientation === appConfig.document.defaults.orientation &&
    startH2OnNewPage === appConfig.document.defaults.startH2OnNewPage &&
    safeMargins.top === appConfig.document.defaults.margins.top &&
    safeMargins.right === appConfig.document.defaults.margins.right &&
    safeMargins.bottom === appConfig.document.defaults.margins.bottom &&
    safeMargins.left === appConfig.document.defaults.margins.left
  );
}

function maximumMargin(
  paperSize: PaperSize,
  orientation: PageOrientation,
  safeMargins: PageMargins,
  side: keyof PageMargins,
) {
  const paperDimensions = getPaperDimensionsMm(paperSize, orientation);

  const isHorizontal = side === "left" || side === "right";
  const dimension = isHorizontal ? paperDimensions.widthMm : paperDimensions.heightMm;
  const oppositeSide =
    side === "left" ? "right" : side === "right" ? "left" : side === "top" ? "bottom" : "top";
  return Math.max(0, dimension - safeMargins[oppositeSide] - 1);
}

function updateMargin(
  value: string,
  key: keyof PageMargins,
  maximum: number,
  paperSize: PaperSize,
  orientation: PageOrientation,
  safeMargins: PageMargins,
  setMargins: (margins: PageMargins) => void,
) {
  const next = parseMargin(value, maximum);
  if (next !== null) {
    setMargins(
      normalizePageMargins(paperSize, orientation, {
        ...safeMargins,
        [key]: next,
      }),
    );
  }
}

const MARGIN_FIELDS = [
  ["top", "Top (mm)"],
  ["right", "Right (mm)"],
  ["bottom", "Bottom (mm)"],
  ["left", "Left (mm)"],
] as const;
