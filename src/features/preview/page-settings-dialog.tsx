import { Settings2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_MARGINS,
  DEFAULT_ORIENTATION,
  DEFAULT_PAPER_SIZE,
  useDocumentStore,
  type PageOrientation,
  type PaperSize,
} from "@/lib/document-store";

function parseMargin(value: string): number | null {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
}

export function PageSettingsDialog() {
  const paperSize = useDocumentStore((state) => state.paperSize);
  const orientation = useDocumentStore((state) => state.orientation);
  const margins = useDocumentStore((state) => state.margins);
  const setPaperSize = useDocumentStore((state) => state.setPaperSize);
  const setOrientation = useDocumentStore((state) => state.setOrientation);
  const setMargins = useDocumentStore((state) => state.setMargins);
  const resetPageSettings = useDocumentStore((state) => state.resetPageSettings);
  const pageIsDefault =
    paperSize === DEFAULT_PAPER_SIZE &&
    orientation === DEFAULT_ORIENTATION &&
    margins.top === DEFAULT_MARGINS.top &&
    margins.right === DEFAULT_MARGINS.right &&
    margins.bottom === DEFAULT_MARGINS.bottom &&
    margins.left === DEFAULT_MARGINS.left;

  return (
    <Dialog>
      <DialogTrigger
        className="max-lg:min-w-0 max-lg:flex-1"
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="max-lg:w-full"
          />
        }
      >
        <Settings2Icon data-icon="inline-start" />
        Page
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Page</DialogTitle>
          <DialogDescription>
            Paper size, orientation, and margins for the document preview.
          </DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel>Paper size</FieldLabel>
            <Select
              value={paperSize}
              onValueChange={(value) => {
                if (value === "a4" || value === "letter") {
                  setPaperSize(value);
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(value: PaperSize | null) =>
                    value === "letter" ? "Letter" : "A4"
                  }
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

          <Field>
            <FieldLabel>Orientation</FieldLabel>
            <Select
              value={orientation}
              onValueChange={(value) => {
                if (value === "portrait" || value === "landscape") {
                  setOrientation(value);
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(value: PageOrientation | null) =>
                    value === "landscape" ? "Landscape" : "Portrait"
                  }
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

          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ["top", "Top (mm)"],
                ["right", "Right (mm)"],
                ["bottom", "Bottom (mm)"],
                ["left", "Left (mm)"],
              ] as const
            ).map(([key, label]) => (
              <Field key={key}>
                <FieldLabel htmlFor={`margin-${key}`}>{label}</FieldLabel>
                <Input
                  id={`margin-${key}`}
                  type="number"
                  min={0}
                  step={1}
                  value={margins[key]}
                  onChange={(event) => {
                    const next = parseMargin(event.target.value);
                    if (next !== null) {
                      setMargins({ [key]: next });
                    }
                  }}
                />
              </Field>
            ))}
          </div>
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
      </DialogContent>
    </Dialog>
  );
}
