import { useRef, useState } from "react";
import { HeartIcon, MailIcon, MoonIcon, SunIcon } from "lucide-react";
import { cn } from "cn";
import { TaraxacoLogo } from "@/components/taraxaco-logo";
import { Button } from "@/components/ui/button";
import { EditorPane } from "@/features/editor/editor-pane";
import { PreviewPane } from "@/features/preview/preview-pane";
import { createMediaQueryHook } from "@/hooks/create-media-query-hook";
import { useAppTheme } from "@/hooks/use-app-theme";
import { GitHubMarkIcon } from "@/components/icons/GitHubMarkIcon";

const githubUrl = import.meta.env.VITE_GITHUB_URL ?? "https://github.com";
const contactEmail = import.meta.env.VITE_CONTACT_EMAIL ?? "";

type WorkspacePane = "editor" | "preview";

const useWideLayout = createMediaQueryHook("(min-width: 64rem)");
const SWIPE_DISTANCE = 48;
const PANE_TABS = [
  { pane: "editor", label: "Markdown", controls: "editor-pane" },
  { pane: "preview", label: "Document", controls: "preview-pane" },
] as const satisfies readonly {
  pane: WorkspacePane;
  label: string;
  controls: string;
}[];

const headerLinkClassName =
  "text-muted-foreground hover:text-foreground inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-8 sm:px-2";

type AppProps = {
  currentYear: string;
};

export default function App({ currentYear }: AppProps) {
  const isWide = useWideLayout();
  const [theme, setAppTheme] = useAppTheme();

  const [pane, setPane] = useState<WorkspacePane>("editor");
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const tabRefs = useRef<
    Partial<Record<WorkspacePane, HTMLButtonElement | null>>
  >({});

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    if (isWide) {
      return;
    }
    const touch = event.changedTouches[0];
    if (!touch) {
      return;
    }
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || isWide) {
      return;
    }
    const touch = event.changedTouches[0];
    if (!touch) {
      return;
    }
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (
      Math.abs(deltaX) < SWIPE_DISTANCE ||
      Math.abs(deltaX) <= Math.abs(deltaY)
    ) {
      return;
    }
    setPane(deltaX < 0 ? "preview" : "editor");
  }

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const current = PANE_TABS.findIndex((tab) => tab.pane === pane);
    let nextIndex = current;
    if (event.key === "ArrowRight") {
      nextIndex = (current + 1) % PANE_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (current - 1 + PANE_TABS.length) % PANE_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = PANE_TABS.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const next = PANE_TABS[nextIndex];
    if (!next) {
      return;
    }
    setPane(next.pane);
    tabRefs.current[next.pane]?.focus();
  }

  const editorHidden = !isWide && pane !== "editor";
  const previewHidden = !isWide && pane !== "preview";

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground lg:h-dvh lg:overflow-hidden">
      <div className="sticky top-0 z-20 shrink-0 bg-background lg:static">
        <header className="flex h-header shrink-0 flex-nowrap items-center justify-between gap-2 border-b border-border px-3 sm:px-4">
          <a
            href="/"
            aria-label="Taraxaco Markdown to PDF converter"
            title="Taraxaco Markdown to PDF converter"
            className="inline-flex h-11 shrink-0 items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <TaraxacoLogo />
          </a>
          <div className="flex shrink-0 flex-nowrap items-center gap-0.5 sm:gap-2">
            <a
              href={contactEmail ? `mailto:${contactEmail}` : "mailto:"}
              className={headerLinkClassName}
            >
              <MailIcon aria-hidden="true" className="size-4 sm:size-3.5" />
              <span className="max-sm:sr-only">Contact</span>
            </a>
            <a
              href={githubUrl}
              target="_blank"
              rel="noreferrer"
              className={headerLinkClassName}
            >
              <GitHubMarkIcon />
              <span className="max-sm:sr-only">GitHub</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setAppTheme()}
              aria-label={
                theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
            >
              {theme === "dark" ? <SunIcon /> : <MoonIcon />}
            </Button>
          </div>
        </header>

        <div className="flex shrink-0 px-4 pb-2 lg:hidden">
          <div
            className="flex flex-1"
            role="tablist"
            aria-label="Choose a pane"
            onKeyDown={handleTabKeyDown}
          >
            {PANE_TABS.map((tab) => {
              const selected = pane === tab.pane;
              return (
                <button
                  key={tab.pane}
                  ref={(node) => {
                    tabRefs.current[tab.pane] = node;
                  }}
                  id={`${tab.pane}-tab`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={tab.controls}
                  tabIndex={selected ? 0 : -1}
                  className={cn(
                    "inline-flex min-h-11 flex-1 items-center justify-center rounded-lg text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    selected
                      ? "font-medium text-foreground"
                      : "text-muted-foreground",
                  )}
                  onClick={() => setPane(tab.pane)}
                >
                  <span className="relative">
                    {tab.label}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute inset-x-0 -bottom-1.5 h-0.5 rounded-full",
                        selected ? "bg-primary" : "bg-transparent",
                      )}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <main className="flex flex-col lg:min-h-0 lg:flex-1">
        <div
          className="overflow-x-clip lg:min-h-0 lg:flex-1 lg:overflow-hidden"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className={cn(
              "flex w-[200%] motion-safe:transition-transform motion-safe:duration-200 lg:grid lg:h-full lg:w-full lg:translate-x-0 lg:grid-cols-2",
              pane === "preview" ? "max-lg:-translate-x-1/2" : "translate-x-0",
            )}
          >
            <EditorPane inert={editorHidden} />
            <PreviewPane inert={previewHidden} />
          </div>
        </div>
      </main>

      <footer className="flex shrink-0 flex-col gap-3 border-t border-border px-4 py-3 lg:flex-row lg:items-center lg:gap-x-4 lg:py-2">
        <p className="text-xs leading-5 text-muted-foreground lg:shrink-0 lg:pr-6 lg:text-[0.8rem] lg:leading-none">
          © {currentYear} Para Para Pam
        </p>
        <p className="text-xs leading-5 text-muted-foreground lg:min-w-0 lg:flex-1 lg:text-[0.8rem] lg:leading-none">
          Your data stays on this computer. Nothing is sent to a server.
        </p>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full lg:w-auto"
        >
          <HeartIcon data-icon="inline-start" />
          Donate
        </Button>
      </footer>
    </div>
  );
}
