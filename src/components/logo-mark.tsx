import { cn } from "cn";

interface LogoMarkProps {
  className?: string;
}

export function LogoMark({ className }: LogoMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("size-8 shrink-0", className)}
    >
      <rect
        x="14"
        y="24"
        width="32"
        height="28"
        rx="2.5"
        className="fill-card stroke-foreground"
        strokeWidth="2"
      />
      <path
        d="M46 24V16"
        className="stroke-foreground"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M46 2.2v4.2M52.5 5.2l-3 3M56.8 10h-4.4M52.8 15.2l-3-2.8M39.5 5.2l3 3M35.2 10h4.4M39.2 15.2l3-2.8"
        className="stroke-brand-500"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="46" cy="10" r="2.1" className="fill-brand-500" />
      <path
        d="M20 34h16M20 40h11M20 46h18"
        className="stroke-foreground"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
