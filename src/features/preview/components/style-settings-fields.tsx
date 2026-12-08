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
  const styles = useDocumentStore((state) => state.styles);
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
        <StyleColorField name="background" label="Background" fallback="#ffffff" />
        <StyleColorField name="foreground" label="Foreground" fallback="#000000" />

        <StyleFontField />

        <StyleSizeFields />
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

function StyleColorField({ name, label, fallback }: StyleColorFieldProps) {
  const styles = useDocumentStore((state) => state.styles);
  const setStyles = useDocumentStore((state) => state.setStyles);
  return (
    <Field>
      <FieldLabel htmlFor={`style-${name}`}>{label}</FieldLabel>
      <div className="flex items-center gap-2">
        <input
          id={`style-${name}-swatch`}
          type="color"
          value={styles[name]}
          aria-label={`${label} color`}
          className="size-8 shrink-0 cursor-pointer rounded-lg border border-input bg-transparent p-0.5 outline-none focus-visible:ring-3 focus-visible:ring-ring max-lg:size-11"
          onChange={(event) => setStyles({ [name]: event.target.value })}
        />
        <Input
          id={`style-${name}`}
          value={styles[name]}
          onChange={(event) => {
            const hex = normalizeHex(event.target.value);
            if (hex) {
              setStyles({ [name]: hex });
            } else {
              setStyles({ [name]: event.target.value });
            }
          }}
          onBlur={(event) => {
            const hex = normalizeHex(event.target.value);
            if (hex) {
              setStyles({ [name]: hex });
            } else {
              setStyles({ [name]: fallback });
            }
          }}
        />
      </div>
    </Field>
  );
}

function StyleFontField() {
  const styles = useDocumentStore((state) => state.styles);
  const setStyles = useDocumentStore((state) => state.setStyles);
  return (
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
        <SelectTrigger id="document-font" aria-labelledby="document-font-label" className="w-full">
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
  );
}

function StyleSizeFields() {
  return (
    <div className="grid grid-cols-2 gap-3">
      {(
        [
          ["heading1Size", "Heading 1 (px)"],
          ["heading2Size", "Heading 2 (px)"],
          ["heading3Size", "Heading 3 (px)"],
          ["paragraphSize", "Paragraph (px)"],
        ] as const
      ).map(([key, label]) => (
        <StyleSizeField key={key} name={key} label={label} />
      ))}
    </div>
  );
}

type StyleColorFieldProps = {
  name: "background" | "foreground";
  label: string;
  fallback: string;
};

type StyleSizeName = "heading1Size" | "heading2Size" | "heading3Size" | "paragraphSize";
function StyleSizeField({ name, label }: { name: StyleSizeName; label: string }) {
  const [sizeDrafts, setSizeDrafts] = useState<
    Partial<Record<"heading1Size" | "heading2Size" | "heading3Size" | "paragraphSize", string>>
  >({});
  const styles = useDocumentStore((state) => state.styles);
  const setStyles = useDocumentStore((state) => state.setStyles);

  return (
    <Field>
      <FieldLabel htmlFor={`style-${name}`}>{label}</FieldLabel>
      <Input
        id={`style-${name}`}
        type="number"
        min={8}
        max={96}
        step={1}
        value={sizeDrafts[name] ?? String(styles[name])}
        onChange={(event) => {
          const value = event.target.value;
          setSizeDrafts((current) => ({ ...current, [name]: value }));
          const next = parseSize(value);
          if (next !== null) {
            setStyles({ [name]: next });
          }
        }}
        onBlur={(event) => {
          const value = event.target.value.trim();
          const parsed = value === "" ? null : Number(value);
          if (parsed !== null && Number.isFinite(parsed)) {
            setStyles({ [name]: Math.min(96, Math.max(8, parsed)) });
          }
          setSizeDrafts((current) => {
            const next = { ...current };
            delete next[name];
            return next;
          });
        }}
      />
    </Field>
  );
}
