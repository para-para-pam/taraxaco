import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PREVIEW_ZOOM_OPTIONS,
  type PreviewZoomMode,
} from "@/features/preview/hooks/use-preview-zoom";

export function PreviewZoomSelect({
  value,
  onChange,
  id,
}: {
  value: PreviewZoomMode;
  onChange: (value: PreviewZoomMode) => void;
  id?: string;
}) {
  return (
    <Select
      value={String(value)}
      onValueChange={(next) => {
        const option = PREVIEW_ZOOM_OPTIONS.find((entry) => String(entry.value) === next);
        if (option) onChange(option.value);
      }}
    >
      <SelectTrigger id={id} size="sm" aria-label="Preview zoom">
        <SelectValue>
          {() => PREVIEW_ZOOM_OPTIONS.find((entry) => entry.value === value)?.label}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {PREVIEW_ZOOM_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={String(option.value)}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
