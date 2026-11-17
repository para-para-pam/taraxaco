import { PaletteIcon } from "lucide-react";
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
  DEFAULT_STYLES,
  useDocumentStore,
  type DocumentFont,
} from "@/lib/document-store";

function parseSize(value: string): number | null {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 8 || parsed > 96) {
    return null;
  }
  return parsed;
}

function normalizeHex(value: string): string | null {
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return null;
}

export function StyleSettingsDialog() {
  const styles = useDocumentStore((state) => state.styles);
  const setStyles = useDocumentStore((state) => state.setStyles);
  const resetStyles = useDocumentStore((state) => state.resetStyles);
  const stylesAreDefault =
    styles.background === DEFAULT_STYLES.background &&
    styles.foreground === DEFAULT_STYLES.foreground &&
    styles.font === DEFAULT_STYLES.font &&
    styles.heading1Size === DEFAULT_STYLES.heading1Size &&
    styles.heading2Size === DEFAULT_STYLES.heading2Size &&
    styles.heading3Size === DEFAULT_STYLES.heading3Size &&
    styles.paragraphSize === DEFAULT_STYLES.paragraphSize;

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
        <PaletteIcon data-icon="inline-start" />
        Styles
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Styles</DialogTitle>
          <DialogDescription>
            Colors, font, and type sizes for the document sheet. These stay
            independent of the app theme.
          </DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="style-background">Background</FieldLabel>
            <div className="flex items-center gap-2">
              <input
                id="style-background-swatch"
                type="color"
                value={styles.background}
                aria-label="Background color"
                className="border-input size-8 max-lg:size-11 shrink-0 cursor-pointer rounded-lg border bg-transparent p-0.5"
                onChange={(event) =>
                  setStyles({ background: event.target.value })
                }
              />
              <Input
                id="style-background"
                value={styles.background}
                onChange={(event) => {
                  const hex = normalizeHex(event.target.value);
                  if (hex) {
                    setStyles({ background: hex });
                  } else {
                    setStyles({ background: event.target.value });
                  }
                }}
                onBlur={(event) => {
                  const hex = normalizeHex(event.target.value);
                  if (hex) {
                    setStyles({ background: hex });
                  } else {
                    setStyles({ background: "#ffffff" });
                  }
                }}
              />
            </div>
          </Field>

          <Field>
            <FieldLabel htmlFor="style-foreground">Foreground</FieldLabel>
            <div className="flex items-center gap-2">
              <input
                id="style-foreground-swatch"
                type="color"
                value={styles.foreground}
                aria-label="Foreground color"
                className="border-input size-8 max-lg:size-11 shrink-0 cursor-pointer rounded-lg border bg-transparent p-0.5"
                onChange={(event) =>
                  setStyles({ foreground: event.target.value })
                }
              />
              <Input
                id="style-foreground"
                value={styles.foreground}
                onChange={(event) => {
                  const hex = normalizeHex(event.target.value);
                  if (hex) {
                    setStyles({ foreground: hex });
                  } else {
                    setStyles({ foreground: event.target.value });
                  }
                }}
                onBlur={(event) => {
                  const hex = normalizeHex(event.target.value);
                  if (hex) {
                    setStyles({ foreground: hex });
                  } else {
                    setStyles({ foreground: "#000000" });
                  }
                }}
              />
            </div>
          </Field>

          <Field>
            <FieldLabel>Font</FieldLabel>
            <Select
              value={styles.font}
              onValueChange={(value) => {
                if (value === "serif" || value === "sans" || value === "mono") {
                  setStyles({ font: value });
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(value: DocumentFont | null) => {
                    if (value === "sans") return "Sans";
                    if (value === "mono") return "Mono";
                    return "Serif";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="serif">Serif</SelectItem>
                  <SelectItem value="sans">Sans</SelectItem>
                  <SelectItem value="mono">Mono</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ["heading1Size", "Heading 1 (px)"],
                ["heading2Size", "Heading 2 (px)"],
                ["heading3Size", "Heading 3 (px)"],
                ["paragraphSize", "Paragraph (px)"],
              ] as const
            ).map(([key, label]) => (
              <Field key={key}>
                <FieldLabel htmlFor={`style-${key}`}>{label}</FieldLabel>
                <Input
                  id={`style-${key}`}
                  type="number"
                  min={8}
                  max={96}
                  step={1}
                  value={styles[key]}
                  onChange={(event) => {
                    const next = parseSize(event.target.value);
                    if (next !== null) {
                      setStyles({ [key]: next });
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
          disabled={stylesAreDefault}
          onClick={resetStyles}
        >
          Reset to defaults
        </Button>
      </DialogContent>
    </Dialog>
  );
}
