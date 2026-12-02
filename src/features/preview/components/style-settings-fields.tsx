import { appConfig } from "@/config/app-config";
import { useState } from "react";
import { Button } from "@/components/ui/button";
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
import { useDocumentStore } from "@/stores/document-store";
import type { DocumentFont } from "@/types/document";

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

export function StyleSettingsFields() {
  const [sizeDrafts, setSizeDrafts] = useState<
    Partial<Record<"heading1Size" | "heading2Size" | "heading3Size" | "paragraphSize", string>>
  >({});
  const styles = useDocumentStore((state) => state.styles);
  const setStyles = useDocumentStore((state) => state.setStyles);
  const resetStyles = useDocumentStore((state) => state.resetStyles);
  const stylesAreDefault =
    styles.background === appConfig.document.defaults.styles.background &&
    styles.foreground === appConfig.document.defaults.styles.foreground &&
    styles.font === appConfig.document.defaults.styles.font &&
    styles.heading1Size === appConfig.document.defaults.styles.heading1Size &&
    styles.heading2Size === appConfig.document.defaults.styles.heading2Size &&
    styles.heading3Size === appConfig.document.defaults.styles.heading3Size &&
    styles.paragraphSize === appConfig.document.defaults.styles.paragraphSize;

  return (
    <>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="style-background">Background</FieldLabel>
          <div className="flex items-center gap-2">
            <input
              id="style-background-swatch"
              type="color"
              value={styles.background}
              aria-label="Background color"
              className="size-8 shrink-0 cursor-pointer rounded-lg border border-input bg-transparent p-0.5 outline-none focus-visible:ring-3 focus-visible:ring-ring max-lg:size-11"
              onChange={(event) => setStyles({ background: event.target.value })}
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
              className="size-8 shrink-0 cursor-pointer rounded-lg border border-input bg-transparent p-0.5 outline-none focus-visible:ring-3 focus-visible:ring-ring max-lg:size-11"
              onChange={(event) => setStyles({ foreground: event.target.value })}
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
          <FieldLabel id="document-font-label">Font</FieldLabel>
          <Select
            value={styles.font}
            onValueChange={(value) => {
              if (value === "serif" || value === "sans" || value === "mono") {
                setStyles({ font: value });
              }
            }}
          >
            <SelectTrigger
              id="document-font"
              aria-labelledby="document-font-label"
              className="w-full"
            >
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
                value={sizeDrafts[key] ?? String(styles[key])}
                onChange={(event) => {
                  const value = event.target.value;
                  setSizeDrafts((current) => ({ ...current, [key]: value }));
                  const next = parseSize(value);
                  if (next !== null) {
                    setStyles({ [key]: next });
                  }
                }}
                onBlur={(event) => {
                  const value = event.target.value.trim();
                  const parsed = value === "" ? null : Number(value);
                  if (parsed !== null && Number.isFinite(parsed)) {
                    setStyles({ [key]: Math.min(96, Math.max(8, parsed)) });
                  }
                  setSizeDrafts((current) => {
                    const next = { ...current };
                    delete next[key];
                    return next;
                  });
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
    </>
  );
}
