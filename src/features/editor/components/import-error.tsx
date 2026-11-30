import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function ImportError({
  message,
  onDismiss,
  className,
}: {
  message: string;
  onDismiss: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex shrink-0 items-center gap-2 border-b border-border bg-background px-4 py-2 text-sm",
        className,
      )}
    >
      <p className="min-w-0 flex-1 text-destructive">{message}</p>
      <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
        Dismiss
      </Button>
    </div>
  );
}
